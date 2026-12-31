import { and, asc, count, eq, ilike, type SQL } from "drizzle-orm";
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type { AppContext } from "../interfaces/app-context.interface.js";
import { requireRole, STAFF_ROLES } from "../middleware/auth.middleware.js";
import { audit } from "../models/audit.model.js";
import { categories, products, toProductDto } from "../models/catalog.model.js";
import { badRequest, conflict, isUniqueViolation, notFound, pgErrorCode } from "../utils/errors.js";
import { link } from "node:fs";

const listQuery = z.object({
  category: z.string().trim().max(60).optional(),
  q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(12),
});

/** Page metadata for list responses. Pages are 1-based. */
const pageInfo = (page: number, pageSize: number, total: number) => ({
  page,
  pageSize,
  total,
  pageCount: Math.max(1, Math.ceil(total / pageSize)),
});

const productInput = z.object({
  sku: z.string().trim().regex(/^[a-z0-9-]{3,60}$/, "Lowercase letters, numbers and dashes only"),
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(1).max(60),
  priceKobo: z.number().int().min(0).max(100_000_000),
  detail: z.string().trim().max(200).default(""),
  pharmacistCheck: z.boolean().default(false),
  stock: z.number().int().min(0).default(0),
  active: z.boolean().default(true),
});

const skuParams = z.object({ sku: z.string().max(60) });

/** Escape LIKE wildcards so a search for "100%" means the literal text. */
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export function createCatalogController(ctx: AppContext) {
  return {
    /** GET /catalog/categories */
    async listCategories() {
      const rows = await ctx.db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.name));
      return { categories: rows.map(({ slug, name, blurb, tone }) => ({ slug, name, blurb, tone })) };
    },

    /** GET /catalog/products?category=&q= — active products only. */
    async listProducts(req: FastifyRequest) {
      const query = listQuery.parse(req.query);
      const filters: SQL[] = [eq(products.active, true)];
      if (query.category) filters.push(eq(products.categorySlug, query.category));
      if (query.q) filters.push(ilike(products.name, `%${escapeLike(query.q)}%`));
      const where = and(...filters);
      const [{ total }] = await ctx.db.select({ total: count() }).from(products).where(where);
      const rows = await ctx.db
        .select()
        .from(products)
        .where(where)
        .orderBy(asc(products.name))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize);
      return { products: rows.map(toProductDto), pagination: pageInfo(query.page, query.pageSize, Number(total)) };
    },

    /** GET /catalog/products/:sku */
    async getProduct(req: FastifyRequest) {
      const { sku } = skuParams.parse(req.params);
      const [row] = await ctx.db
        .select()
        .from(products)
        .where(and(eq(products.sku, sku), eq(products.active, true)))
        .limit(1);
      if (!row) throw notFound("Product");
      return { product: toProductDto(row) };
    },

    /** GET /admin/products (staff) — every product, including inactive ones, with stock counts. */
    async listAllProducts(req: FastifyRequest) {
      requireRole(req, STAFF_ROLES);
      const query = z.object({ page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(25) }).parse(req.query);
      const [{ total }] = await ctx.db.select({ total: count() }).from(products);
      const rows = await ctx.db
        .select()
        .from(products)
        .orderBy(asc(products.name))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize);
      return {
        products: rows.map((row) => ({ ...toProductDto(row), stock: row.stock, active: row.active })),
        pagination: pageInfo(query.page, query.pageSize, Number(total)),
      };
    },

    /** POST /admin/products (staff) */
    async createProduct(req: FastifyRequest, reply: FastifyReply) {
      const staff = requireRole(req, STAFF_ROLES);
      const input = productInput.parse(req.body);
      try {
        const [row] = await ctx.db
          .insert(products)
          .values({ ...input, categorySlug: input.category })
          .returning();
        await audit(ctx.db, { actorId: staff.id, action: "product.created", entityType: "product", entityId: row.id, metadata: { sku: row.sku } });
        return reply.status(201).send({ product: toProductDto(row) });
      } catch (err) {
        if (isUniqueViolation(err)) throw conflict("A product with that SKU already exists.");
        if (pgErrorCode(err) === "23503") throw badRequest("Unknown category.");
        throw err;
      }
    },

    /** PATCH /admin/products/:sku (staff) */
    async updateProduct(req: FastifyRequest) {
      const staff = requireRole(req, STAFF_ROLES);
      const { sku } = skuParams.parse(req.params);
      const patch = productInput.omit({ sku: true }).partial().parse(req.body);
      if (Object.keys(patch).length === 0) throw badRequest("Nothing to update.");
      const { category, ...rest } = patch;
      try {
        const [row] = await ctx.db
          .update(products)
          .set({ ...rest, ...(category ? { categorySlug: category } : {}) })
          .where(eq(products.sku, sku))
          .returning();
        if (!row) throw notFound("Product");
        await audit(ctx.db, { actorId: staff.id, action: "product.updated", entityType: "product", entityId: row.id, metadata: { fields: Object.keys(patch) } });
        return { product: toProductDto(row) };
      } catch (err) {
        if (pgErrorCode(err) === "23503") throw badRequest("Unknown category.");
        throw err;
      }
    },
  };
}


