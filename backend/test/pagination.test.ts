import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { seedCatalog, setup, type TestEnv } from "./helpers.js";

let env: TestEnv;
before(async () => {
  env = await setup();
  await seedCatalog(env.db); // two active products
});
after(() => env.close());

describe("product list pagination", () => {
  test("reports total and page count, and pages through the results", async () => {
    const first = (await env.app.inject("/catalog/products?pageSize=1&page=1")).json();
    assert.equal(first.products.length, 1);
    assert.deepEqual(first.pagination, { page: 1, pageSize: 1, total: 2, pageCount: 2 });

    const second = (await env.app.inject("/catalog/products?pageSize=1&page=2")).json();
    assert.equal(second.products.length, 1);
    assert.notEqual(second.products[0].sku, first.products[0].sku);
  });

  test("a page past the end is empty but still reports the total", async () => {
    const res = (await env.app.inject("/catalog/products?pageSize=1&page=9")).json();
    assert.equal(res.products.length, 0);
    assert.equal(res.pagination.total, 2);
  });

  test("an empty category still has one page", async () => {
    const res = (await env.app.inject("/catalog/products?category=nope")).json();
    assert.deepEqual(res.pagination, { page: 1, pageSize: 12, total: 0, pageCount: 1 });
  });

  test("rejects a nonsense page size", async () => {
    const res = await env.app.inject("/catalog/products?pageSize=0");
    assert.equal(res.statusCode, 400);
  });
});
