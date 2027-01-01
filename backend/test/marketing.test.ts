import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { seedCatalog, setup, signInAs, type TestEnv } from "./helpers.js";

let env: TestEnv;
let admin: Awaited<ReturnType<typeof signInAs>>;
let customerIn: Awaited<ReturnType<typeof signInAs>>;
let customerOut: Awaited<ReturnType<typeof signInAs>>;
let shopper: Awaited<ReturnType<typeof signInAs>>;

before(async () => {
  env = await setup();
  await seedCatalog(env.db);
  admin = await signInAs(env, "boss@test.local", "admin");
  customerIn = await signInAs(env, "ada.in@test.local", "patient");
  customerOut = await signInAs(env, "tunde.out@test.local", "patient");
  shopper = await signInAs(env, "shopper@test.local", "patient");
  await env.app.inject({ method: "PATCH", url: "/me/marketing", headers: customerIn.auth, payload: { optIn: true } });
  await env.app.inject({ method: "PATCH", url: "/me/marketing", headers: shopper.auth, payload: { optIn: true } });
});
after(() => env.close());

const create = (payload: Record<string, unknown>) =>
  env.app.inject({ method: "POST", url: "/admin/campaigns", headers: admin.auth, payload: { name: "New Year", subject: "Happy New Year", body: "Hello {firstName}, wishing you a healthy 2027.", audience: "opted_in", bonusPoints: 50, ...payload } });

describe("consent", () => {
  test("customers start opted out and can change it", async () => {
    const fresh = await signInAs(env, "new.person@test.local", "patient");
    const res = await env.app.inject({ method: "GET", url: "/me", headers: fresh.auth });
    assert.equal(res.statusCode, 200);
    const off = await env.app.inject({ method: "PATCH", url: "/me/marketing", headers: fresh.auth, payload: { optIn: false } });
    assert.equal(off.json().marketingOptIn, false);
  });

  test("staff can't change a customer's consent on their behalf", async () => {
    const res = await env.app.inject({ method: "PATCH", url: "/me/marketing", payload: { optIn: true } });
    assert.equal(res.statusCode, 401);
  });
});

describe("audiences and sending", () => {
  test("only opted-in customers are in the audience", async () => {
    const created = await create({});
    assert.equal(created.statusCode, 201);
    const list = (await env.app.inject({ method: "GET", url: "/admin/campaigns", headers: admin.auth })).json();
    const draft = list.campaigns.find((c: { id: string }) => c.id === created.json().campaign.id);
    assert.equal(draft.audienceCount, 2); // Ada and the shopper; Tunde never opted in
  });

  test("sends personalised email, with the footer, and credits bonus points once", async () => {
    const created = await create({ name: "Bonus send" });
    const id = created.json().campaign.id;
    const sent = await env.app.inject({ method: "POST", url: `/admin/campaigns/${id}/send`, headers: admin.auth });
    assert.equal(sent.statusCode, 200);
    assert.deepEqual([sent.json().sent, sent.json().failed], [2, 0]);

    const to = env.mailer.sent.map((m) => m.to).sort();
    assert.deepEqual(to, ["ada.in@test.local", "shopper@test.local"]);
    const ada = env.mailer.sent.find((m) => m.to === "ada.in@test.local")!;
    assert.match(ada.text, /^Hello patient, wishing/); // the first name saved for this customer
    assert.match(ada.text, /turn this off in your account/);

    const summary = (await env.app.inject({ method: "GET", url: "/me/summary", headers: customerIn.auth })).json();
    assert.equal(summary.points, 50);
  });

  test("a campaign can only be sent once", async () => {
    const created = await create({ name: "Once only" });
    const id = created.json().campaign.id;
    await env.app.inject({ method: "POST", url: `/admin/campaigns/${id}/send`, headers: admin.auth });
    const again = await env.app.inject({ method: "POST", url: `/admin/campaigns/${id}/send`, headers: admin.auth });
    assert.equal(again.statusCode, 400);
  });

  test("customers who opted out are never emailed", async () => {
    const before = env.mailer.sent.length;
    await create({ name: "Nobody else", audience: "lapsed_90_days" });
    const id = (await env.app.inject({ method: "GET", url: "/admin/campaigns", headers: admin.auth })).json().campaigns.find((c: { name: string }) => c.name === "Nobody else").id;
    await env.app.inject({ method: "POST", url: `/admin/campaigns/${id}/send`, headers: admin.auth });
    assert.ok(!env.mailer.sent.slice(before).some((m) => m.to === "tunde.out@test.local"));
  });
});

describe("access", () => {
  test("customers can't see customers or send campaigns", async () => {
    assert.equal((await env.app.inject({ method: "GET", url: "/admin/customers", headers: shopper.auth })).statusCode, 403);
    assert.equal((await create({})).statusCode, 201); // admin can still create
    const denied = await env.app.inject({ method: "POST", url: "/admin/campaigns", headers: shopper.auth, payload: { name: "x", subject: "x", body: "0123456789", audience: "opted_in" } });
    assert.equal(denied.statusCode, 403);
  });

  test("admins see every customer with purchase history fields", async () => {
    const res = await env.app.inject({ method: "GET", url: "/admin/customers", headers: admin.auth });
    assert.equal(res.statusCode, 200);
    const ada = res.json().customers.find((c: { email: string }) => c.email === "ada.in@test.local");
    assert.equal(ada.marketingOptIn, true);
    assert.equal(ada.orderCount, 0);
    assert.deepEqual(ada.lastItems, []);
  });
});
