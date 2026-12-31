import { and, asc, count, eq, ilike, inArray, type SQL } from "drizzle-orm";
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type { DB } from "../config/database.js";
import type { AppContext } from "../interfaces/app-context.interface.js";
import { requireRole, STAFF_ROLES } from "../middleware/auth.middleware.js";
import { audit } from "../models/audit.model.js";
import { categories, products, productImages, toProductDto, type Product } from "../models/catalog.model.js";
import { badRequest, conflict, isUniqueViolation, notFound, pgErrorCode } from "../utils/errors.js";
import { detectFileType } from "../utils/files.js";

const MAX_IMAGES_PER_PRODUCT = 8;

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
const imageParams = z.object({ sku: z.string().max(60), imageId: z.string().uuid() });
const imageIdParams = z.object({ id: z.string().uuid() });

/** Escape LIKE wildcards so a search for "100%" means the literal text. */
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** Photo ids for each product, in display order. One query for the whole page of products. */
async function imageIdsFor(db: DB, productIds: string[]) {
  const byProduct = new Map<string, string[]>();
  if (productIds.length === 0) return byProduct;
  const rows = await db
    .select({ id: productImages.id, productId: productImages.productId })
    .from(productImages)
    .where(inArray(productImages.productId, productIds))
    .orderBy(asc(productImages.position), asc(productImages.createdAt));
  for (const r of rows) byProduct.set(r.productId, [...(byProduct.get(r.productId) ?? []), r.id]);
  return byProduct;
}

async function toDtos(db: DB, rows: Product[]) {
  const images = await imageIdsFor(db, rows.map((r) => r.id));
  return rows.map((row) => ({ ...toProductDto(row), imageIds: images.get(row.id) ?? [] }));
}

export function createCatalogController(ctx: AppContext) {
  return {
    /** GET /catalog/categories */
    async listCategories() {
      const rows = await ctx.db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.name));
      return { categories: rows.map(({ slug, name, blurb, tone }) => ({ slug, name, blurb, tone })) };
    },

    /** GET /catalog/products?category=&q=&page=&pageSize= — active products only. */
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
      return { products: await toDtos(ctx.db, rows), pagination: pageInfo(query.page, query.pageSize, Number(total)) };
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
      const [dto] = await toDtos(ctx.db, [row]);
      return { product: dto };
    },

    /** GET /catalog/images/:id — a product photo. Public, and safe to cache because ids never change. */
    async getImage(req: FastifyRequest, reply: FastifyReply) {
      const { id } = imageIdParams.parse(req.params);
      const [row] = await ctx.db
        .select({ mime: productImages.mime, data: productImages.data })
        .from(productImages)
        .where(eq(productImages.id, id))
        .limit(1);
      if (!row) throw notFound("Image");
      return reply
        .header("Content-Type", row.mime)
        .header("Cache-Control", "public, max-age=86400, immutable")
        .send(row.data);
    },

    /** GET /admin/products (staff) — every product, including inactive ones, with stock counts. */
    async listAllProducts(req: FastifyRequest) {
      requireRole(req, STAFF_ROLES);
      const query = z
        .object({ page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(25) })
        .parse(req.query);
      const [{ total }] = await ctx.db.select({ total: count() }).from(products);
      const rows = await ctx.db
        .select()
        .from(products)
        .orderBy(asc(products.name))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize);
      const dtos = await toDtos(ctx.db, rows);
      return {
        products: dtos.map((dto, i) => ({ ...dto, stock: rows[i].stock, active: rows[i].active })),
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

    /** POST /admin/products/:sku/images (staff) — one JPG or PNG photo, multipart field "file". */
    async uploadImage(req: FastifyRequest, reply: FastifyReply) {
      const staff = requireRole(req, STAFF_ROLES);
      const { sku } = skuParams.parse(req.params);
      const [product] = await ctx.db.select({ id: products.id }).from(products).where(eq(products.sku, sku)).limit(1);
      if (!product) throw notFound("Product");

      const file = await req.file();
      if (!file) throw badRequest("Attach a photo.");
      const data = await file.toBuffer(); // throws 413 past the upload limit
      const type = detectFileType(data);
      if (!type || (type.mime !== "image/jpeg" && type.mime !== "image/png")) {
        throw badRequest("Upload a JPG or PNG photo.");
      }

      const [{ n }] = await ctx.db.select({ n: count() }).from(productImages).where(eq(productImages.productId, product.id));
      if (Number(n) >= MAX_IMAGES_PER_PRODUCT) throw badRequest(`A product can have up to ${MAX_IMAGES_PER_PRODUCT} photos.`);

      const [row] = await ctx.db
        .insert(productImages)
        .values({ productId: product.id, mime: type.mime, data, position: Number(n) })
        .returning({ id: productImages.id });
      await audit(ctx.db, { actorId: staff.id, action: "product.image_added", entityType: "product", entityId: product.id, metadata: { sku, imageId: row.id } });
      return reply.status(201).send({ image: { id: row.id } });
    },

    /** DELETE /admin/products/:sku/images/:imageId (staff) */
    async deleteImage(req: FastifyRequest, reply: FastifyReply) {
      const staff = requireRole(req, STAFF_ROLES);
      const { sku, imageId } = imageParams.parse(req.params);
      const [product] = await ctx.db.select({ id: products.id }).from(products).where(eq(products.sku, sku)).limit(1);
      if (!product) throw notFound("Product");
      const [deleted] = await ctx.db
        .delete(productImages)
        .where(and(eq(productImages.id, imageId), eq(productImages.productId, product.id)))
        .returning({ id: productImages.id });
      if (!deleted) throw notFound("Image");
      await audit(ctx.db, { actorId: staff.id, action: "product.image_removed", entityType: "product", entityId: product.id, metadata: { sku, imageId } });
      return reply.status(204).send();
    },
  };
}
