import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { multipart, PNG, seedCatalog, setup, signInAs, type TestEnv } from "./helpers.js";

let env: TestEnv;
let buyer: Awaited<ReturnType<typeof signInAs>>;
let other: Awaited<ReturnType<typeof signInAs>>;
let staff: Awaited<ReturnType<typeof signInAs>>;

before(async () => {
  env = await setup();
  await seedCatalog(env.db); // vitamin-c: 5 in stock at 2,800 naira; bp-monitor: out of stock
  buyer = await signInAs(env, "buyer@test.local", "patient");
  other = await signInAs(env, "other@test.local", "patient");
  staff = await signInAs(env, "pharm@test.local", "pharmacist");
});
after(() => env.close());

const stockOf = async (sku: string) =>
  (await env.app.inject({ method: "GET", url: "/admin/products?pageSize=100", headers: staff.auth })).json().products.find((p: { sku: string }) => p.sku === sku)?.stock;
const place = (payload: Record<string, unknown>, auth = buyer.auth) =>
  env.app.inject({ method: "POST", url: "/orders", headers: auth, payload: { contactName: "Ada Obi", contactPhone: "08129265836", fulfilment: "pickup", ...payload } });

describe("checkout", () => {
  test("places an order at catalogue prices and reserves stock", async () => {
    const res = await place({ items: [{ sku: "vitamin-c", quantity: 2 }] });
    assert.equal(res.statusCode, 201);
    const order = res.json().order;
    assert.equal(order.status, "placed");
    assert.equal(order.totalKobo, 2 * 280000);
    assert.equal(order.items[0].name, "Vitamin C 1000mg");
    assert.match(order.reference, /^WM-/);
    assert.equal(await stockOf("vitamin-c"), 3);
  });

  test("refuses an item with no stock", async () => {
    const res = await place({ items: [{ sku: "bp-monitor", quantity: 1 }] });
    assert.equal(res.statusCode, 409);
  });

  test("a failed checkout leaves stock untouched", async () => {
    const before = await stockOf("vitamin-c");
    const res = await place({ items: [{ sku: "vitamin-c", quantity: 1 }, { sku: "vitamin-c", quantity: 10 }] });
    assert.equal(res.statusCode, 409);
    assert.match(res.json().error.message, /Only \d+ of Vitamin C/);
    assert.equal(await stockOf("vitamin-c"), before);
  });

  test("delivery needs an address", async () => {
    const res = await place({ fulfilment: "delivery", items: [{ sku: "vitamin-c", quantity: 1 }] });
    assert.equal(res.statusCode, 400);
  });

  test("customers only see their own orders", async () => {
    const mine = await place({ items: [{ sku: "vitamin-c", quantity: 1 }] });
    const id = mine.json().order.id;
    assert.equal((await env.app.inject({ method: "GET", url: `/orders/${id}`, headers: buyer.auth })).statusCode, 200);
    assert.equal((await env.app.inject({ method: "GET", url: `/orders/${id}`, headers: other.auth })).statusCode, 404);
    assert.equal((await env.app.inject({ method: "GET", url: `/orders/${id}`, headers: staff.auth })).statusCode, 200);
  });

  test("staff move an order along and cancelling puts stock back", async () => {
    const id = (await place({ items: [{ sku: "vitamin-c", quantity: 1 }] })).json().order.id;
    const before = await stockOf("vitamin-c");
    const move = (status: string) =>
      env.app.inject({ method: "POST", url: `/admin/orders/${id}/status`, headers: staff.auth, payload: { status } });
    assert.equal((await move("preparing")).statusCode, 200);
    assert.equal((await move("ready")).statusCode, 200);
    assert.equal((await move("completed")).statusCode, 200);
    assert.equal((await move("cancelled")).statusCode, 409); // completed orders are final

    const second = (await place({ items: [{ sku: "vitamin-c", quantity: 1 }] })).json().order.id;
    const cancel = await env.app.inject({ method: "POST", url: `/admin/orders/${second}/status`, headers: staff.auth, payload: { status: "cancelled" } });
    assert.equal(cancel.statusCode, 200);
    assert.equal(await stockOf("vitamin-c"), before); // the cancelled order's reservation is returned
  });

  test("patients can't move orders", async () => {
    const id = (await place({ items: [{ sku: "vitamin-c", quantity: 1 }] })).json().order.id;
    const res = await env.app.inject({ method: "POST", url: `/admin/orders/${id}/status`, headers: buyer.auth, payload: { status: "preparing" } });
    assert.equal(res.statusCode, 403);
  });
});

describe("product photos", () => {
  let imageId: string;

  test("staff upload a photo and it's served with its type", async () => {
    const form = multipart({}, { name: "front.png", type: "image/png", data: PNG });
    const up = await env.app.inject({ method: "POST", url: "/admin/products/vitamin-c/images", headers: { ...staff.auth, ...form.headers }, payload: form.payload });
    assert.equal(up.statusCode, 201);
    imageId = up.json().image.id;

    const img = await env.app.inject(`/catalog/images/${imageId}`);
    assert.equal(img.statusCode, 200);
    assert.equal(img.headers["content-type"], "image/png");
    assert.equal(img.rawPayload.length, PNG.length);

    const product = (await env.app.inject("/catalog/products/vitamin-c")).json().product;
    assert.deepEqual(product.imageIds, [imageId]);
  });

  test("patients can't upload", async () => {
    const form = multipart({}, { name: "x.png", type: "image/png", data: PNG });
    const res = await env.app.inject({ method: "POST", url: "/admin/products/vitamin-c/images", headers: { ...buyer.auth, ...form.headers }, payload: form.payload });
    assert.equal(res.statusCode, 403);
  });

  test("only JPEG and PNG are accepted", async () => {
    const form = multipart({}, { name: "x.pdf", type: "application/pdf", data: Buffer.from("%PDF-1.4 hello") });
    const res = await env.app.inject({ method: "POST", url: "/admin/products/vitamin-c/images", headers: { ...staff.auth, ...form.headers }, payload: form.payload });
    assert.equal(res.statusCode, 400);
  });

  test("staff can remove a photo", async () => {
    const res = await env.app.inject({ method: "DELETE", url: `/admin/products/vitamin-c/images/${imageId}`, headers: staff.auth });
    assert.equal(res.statusCode, 204);
    assert.equal((await env.app.inject(`/catalog/images/${imageId}`)).statusCode, 404);
  });
});
