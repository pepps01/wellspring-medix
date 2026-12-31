import { index, integer, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { createdAt, updatedAt } from "./common.js";
import { products } from "./catalog.model.js";
import { fulfilmentEnum } from "./prescription.model.js";
import { users } from "./user.model.js";

export const orderStatusEnum = pgEnum("order_status", ["placed", "preparing", "ready", "completed", "cancelled"]);
export type OrderStatus = (typeof orderStatusEnum.enumValues)[number];

export const paymentMethodEnum = pgEnum("payment_method", ["on_fulfilment", "paystack"]);
export const paymentStatusEnum = pgEnum("payment_status", ["unpaid", "paid"]);

/** A checkout. Paid on pickup or delivery, so there is no payment record yet. */
export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reference: text("reference").notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    status: orderStatusEnum("status").notNull().default("placed"),
    paymentMethod: paymentMethodEnum("payment_method").notNull().default("on_fulfilment"),
    paymentStatus: paymentStatusEnum("payment_status").notNull().default("unpaid"),
    /** Paystack transaction reference, set when the customer starts paying online. */
    paystackReference: text("paystack_reference").unique(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    fulfilment: fulfilmentEnum("fulfilment").notNull(),
    contactName: text("contact_name").notNull(),
    contactPhone: text("contact_phone").notNull(),
    deliveryAddress: text("delivery_address"),
    notes: text("notes"),
    /** Kobo. Prices are copied from the catalogue at checkout so later edits don't change past orders. */
    subtotalKobo: integer("subtotal_kobo").notNull(),
    totalKobo: integer("total_kobo").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("orders_user_idx").on(t.userId), index("orders_status_idx").on(t.status)],
);
export type Order = typeof orders.$inferSelect;

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    sku: text("sku").notNull(),
    name: text("name").notNull(),
    priceKobo: integer("price_kobo").notNull(),
    quantity: integer("quantity").notNull(),
  },
  (t) => [index("order_items_order_idx").on(t.orderId)],
);
