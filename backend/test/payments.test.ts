import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { isValidWebhookSignature } from "../src/utils/paystack.js";
import { seedCatalog, setup, signInAs, type TestEnv } from "./helpers.js";

let env: TestEnv;
let buyer: Awaited<ReturnType<typeof signInAs>>;

before(async () => {
  env = await setup(); // no PAYSTACK_SECRET_KEY in tests, so online payment is off
  await seedCatalog(env.db);
  buyer = await signInAs(env, "pay@test.local", "patient");
});
after(() => env.close());

describe("webhook signatures", () => {
  const secret = "sk_test_example_secret_value";
  const body = Buffer.from('{"event":"charge.success","data":{"reference":"WM-ABC123-XYZ1"}}');
  const good = createHmac("sha512", secret).update(body).digest("hex");

  test("accepts a body signed with the secret key", () => {
    assert.equal(isValidWebhookSignature(secret, body, good), true);
  });

  test("rejects a changed body, a wrong key, or a missing signature", () => {
    assert.equal(isValidWebhookSignature(secret, Buffer.from('{"event":"charge.success"}'), good), false);
    assert.equal(isValidWebhookSignature("sk_test_other_secret_value", body, good), false);
    assert.equal(isValidWebhookSignature(secret, body, undefined), false);
  });
});

describe("online payment when Paystack isn't configured", () => {
  test("checkout refuses paystack and says why", async () => {
    const res = await env.app.inject({
      method: "POST",
      url: "/orders",
      headers: buyer.auth,
      payload: {
        items: [{ sku: "vitamin-c", quantity: 1 }],
        fulfilment: "pickup",
        paymentMethod: "paystack",
        contactName: "Ada Obi",
        contactPhone: "08129265836",
      },
    });
    assert.equal(res.statusCode, 400);
    assert.match(res.json().error.message, /pickup or delivery/);
  });

  test("the webhook is not available", async () => {
    const res = await env.app.inject({ method: "POST", url: "/webhooks/paystack", payload: { event: "charge.success" } });
    assert.equal(res.statusCode, 404);
  });
});

describe("JSON bodies", () => {
  test("malformed JSON is a 400, not a crash", async () => {
    const res = await env.app.inject({
      method: "POST",
      url: "/auth/otp/request",
      headers: { "content-type": "application/json" },
      payload: "{not json",
    });
    assert.equal(res.statusCode, 400);
  });
});
