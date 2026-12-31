import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type { DB } from "../config/database.js";
import type { AppContext } from "../interfaces/app-context.interface.js";
import { requireRole, requireUser, STAFF_ROLES } from "../middleware/auth.middleware.js";
import { audit } from "../models/audit.model.js";
import { products } from "../models/catalog.model.js";
import { orderItems, orders, orderStatusEnum, type Order, type OrderStatus } from "../models/order.model.js";
import { friendlyCode } from "../utils/crypto.js";
import { badRequest, conflict, notFound } from "../utils/errors.js";
import { normalisePhone } from "../utils/identity.js";

const MAX_QTY_PER_ITEM = 20;
const MAX_LINES = 50;

const createBody = z
  .object({
    items: z
      .array(z.object({ sku: z.string().trim().min(1).max(60), quantity: z.number().int().min(1).max(MAX_QTY_PER_ITEM) }))
      .min(1, "Your cart is empty")
      .max(MAX_LINES),
    fulfilment: z.enum(["delivery", "pickup"]),
    contactName: z.string().trim().min(2, "Enter your name").max(120),
    contactPhone: z
      .string()
      .trim()
      .transform((v, c) => {
        const phone = normalisePhone(v);
        if (!phone) c.addIssue({ code: "custom", message: "Enter a valid phone number" });
        return phone ?? v;
      }),
    deliveryAddress: z.string().trim().max(300).optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .superRefine((b, ctx) => {
    if (b.fulfilment === "delivery" && !b.deliveryAddress) {
      ctx.addIssue({ code: "custom", path: ["deliveryAddress"], message: "Enter a delivery address" });
    }
  });

const idParams = z.object({ id: z.string().uuid() });
const queueQuery = z.object({ status: z.enum(orderStatusEnum.enumValues).optional() });
const statusBody = z.object({ status: z.enum(orderStatusEnum.enumValues) });

/** Where an order can go next. Cancelling puts the reserved stock back. */
const NEXT_STATUSES: Partial<Record<OrderStatus, OrderStatus[]>> = {
  placed: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["completed", "cancelled"],
};

type OrderLine = { sku: string; name: string; priceKobo: number; quantity: number; productId?: string };

/** Order response, with its lines, for the customer or staff. */
async function toOrderDtos(db: DB, rows: Order[]) {
  const ids = rows.map((r) => r.id);
  const lines = ids.length
    ? await db.select().from(orderItems).where(inArray(orderItems.orderId, ids))
    : [];
  return rows.map((o) => ({
    id: o.id,
    reference: o.reference,
    status: o.status,
    fulfilment: o.fulfilment,
    contactName: o.contactName,
    contactPhone: o.contactPhone,
    deliveryAddress: o.deliveryAddress,
    notes: o.notes,
    subtotalKobo: o.subtotalKobo,
    totalKobo: o.totalKobo,
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
    items: lines
      .filter((l) => l.orderId === o.id)
      .map((l) => ({ sku: l.sku, name: l.name, priceKobo: l.priceKobo, quantity: l.quantity })),
  }));
}

export function createOrderController(ctx: AppContext) {
  return {
    /**
     * POST /orders — places an order and reserves stock in one transaction, so a
     * failed checkout never leaves stock reduced. Prices are read from the catalogue
     * here, never taken from the browser.
     */
    async create(req: FastifyRequest, reply: FastifyReply) {
      const user = requireUser(req);
      const body = createBody.parse(req.body);

      const wanted = new Map<string, number>();
      for (const item of body.items) wanted.set(item.sku, (wanted.get(item.sku) ?? 0) + item.quantity);
      for (const qty of wanted.values()) {
        if (qty > MAX_QTY_PER_ITEM) throw badRequest(`You can order up to ${MAX_QTY_PER_ITEM} of an item at a time.`);
      }

      const order = await ctx.db.transaction(async (tx) => {
        const lines: OrderLine[] = [];
        for (const [sku, quantity] of wanted) {
          // Reserve stock only if there's enough, in the same statement that reads the price.
          const [row] = await tx
            .update(products)
            .set({ stock: sql`${products.stock} - ${quantity}` })
            .where(and(eq(products.sku, sku), eq(products.active, true), gte(products.stock, quantity)))
            .returning({ id: products.id, sku: products.sku, name: products.name, priceKobo: products.priceKobo });
          if (!row) {
            const [p] = await tx
              .select({ name: products.name, stock: products.stock, active: products.active })
              .from(products)
              .where(eq(products.sku, sku))
              .limit(1);
            if (!p || !p.active) throw badRequest("One of the items in your cart is no longer available. Remove it and try again.");
            if (p.stock === 0) throw conflict(`${p.name} just sold out. Remove it from your cart and try again.`);
            throw conflict(`Only ${p.stock} of ${p.name} left. Lower the quantity and try again.`);
          }
          lines.push({ productId: row.id, sku: row.sku, name: row.name, priceKobo: row.priceKobo, quantity });
        }

        const subtotalKobo = lines.reduce((sum, l) => sum + l.priceKobo * l.quantity, 0);
        const [created] = await tx
          .insert(orders)
          .values({
            reference: `WM-${friendlyCode(6)}`,
            userId: user.id,
            fulfilment: body.fulfilment,
            contactName: body.contactName,
            contactPhone: body.contactPhone,
            deliveryAddress: body.fulfilment === "delivery" ? (body.deliveryAddress ?? null) : null,
            notes: body.notes || null,
            subtotalKobo,
            // Delivery fees are not charged yet, so the total is the subtotal.
            totalKobo: subtotalKobo,
          })
          .returning();
        await tx.insert(orderItems).values(
          lines.map((l) => ({ orderId: created.id, productId: l.productId!, sku: l.sku, name: l.name, priceKobo: l.priceKobo, quantity: l.quantity })),
        );
        await audit(tx, { actorId: user.id, action: "order.placed", entityType: "order", entityId: created.id, metadata: { reference: created.reference, items: lines.length } });
        return created;
      });

      const [dto] = await toOrderDtos(ctx.db, [order]);
      return reply.status(201).send({ order: dto });
    },

    /** GET /orders — the signed-in customer's own orders, newest first. */
    async listMine(req: FastifyRequest) {
      const user = requireUser(req);
      const rows = await ctx.db
        .select()
        .from(orders)
        .where(eq(orders.userId, user.id))
        .orderBy(desc(orders.createdAt))
        .limit(50);
      return { orders: await toOrderDtos(ctx.db, rows) };
    },

    /** GET /orders/:id — the customer who placed it, or staff. Anyone else gets 404. */
    async getOne(req: FastifyRequest) {
      const user = requireUser(req);
      const { id } = idParams.parse(req.params);
      const [row] = await ctx.db.select().from(orders).where(eq(orders.id, id)).limit(1);
      if (!row || (row.userId !== user.id && !STAFF_ROLES.includes(user.role))) throw notFound("Order");
      const [dto] = await toOrderDtos(ctx.db, [row]);
      return { order: dto };
    },

    /** GET /admin/orders?status= (staff) — the queue: open orders by default, oldest first. */
    async queue(req: FastifyRequest) {
      requireRole(req, STAFF_ROLES);
      const { status } = queueQuery.parse(req.query);
      const statuses: OrderStatus[] = status ? [status] : ["placed", "preparing", "ready"];
      const rows = await ctx.db
        .select()
        .from(orders)
        .where(inArray(orders.status, statuses))
        .orderBy(orders.createdAt)
        .limit(200);
      return { orders: await toOrderDtos(ctx.db, rows) };
    },

    /** POST /admin/orders/:id/status (staff) — moves an order along; cancelling restores stock. */
    async setStatus(req: FastifyRequest) {
      const staff = requireRole(req, STAFF_ROLES);
      const { id } = idParams.parse(req.params);
      const { status: next } = statusBody.parse(req.body);
      const from = (Object.keys(NEXT_STATUSES) as OrderStatus[]).filter((s) => NEXT_STATUSES[s]?.includes(next));
      if (from.length === 0) throw badRequest(`Orders can't be moved to "${next}" here.`);

      const row = await ctx.db.transaction(async (tx) => {
        // Conditional update, so two staff members can't move the same order at once.
        const [moved] = await tx
          .update(orders)
          .set({ status: next })
          .where(and(eq(orders.id, id), inArray(orders.status, from)))
          .returning();
        if (!moved) {
          const [exists] = await tx.select({ id: orders.id }).from(orders).where(eq(orders.id, id)).limit(1);
          if (!exists) throw notFound("Order");
          throw conflict("This order has moved on since you loaded it. Refresh and try again.");
        }
        if (next === "cancelled") {
          const lines = await tx.select().from(orderItems).where(eq(orderItems.orderId, id));
          for (const line of lines) {
            await tx
              .update(products)
              .set({ stock: sql`${products.stock} + ${line.quantity}` })
              .where(eq(products.id, line.productId));
          }
        }
        await audit(tx, { actorId: staff.id, action: `order.${next}`, entityType: "order", entityId: id });
        return moved;
      });

      const [dto] = await toOrderDtos(ctx.db, [row]);
      return { order: dto };
    },
  };
}
