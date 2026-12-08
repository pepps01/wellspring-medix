import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { multipart, PNG, rxFields, seedCatalog, seedSlot, setup, signIn, signInAs, type TestEnv } from "./helpers.js";

let env: TestEnv;
before(async () => {
  env = await setup();
  await seedCatalog(env.db);
});
after(() => env.close());

describe("health & errors", () => {
  test("GET /health", async () => {
    const res = await env.app.inject("/health");
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { status: "ok" });
  });

  test("unknown route returns JSON 404", async () => {
    const res = await env.app.inject("/nope");
    assert.equal(res.statusCode, 404);
    assert.equal(res.json().error.code, "not_found");
  });
});

describe("auth (OTP)", () => {
  test("sign-in creates an account and the token works on /me", async () => {
    const { token, user } = await signIn(env, "New.Patient@Example.com", { firstName: "Ada" });
    assert.match(user.referralCode, /^WM-[A-Z2-9]{6}$/);
    const me = await env.app.inject({ url: "/me", headers: { authorization: `Bearer ${token}` } });
    assert.equal(me.statusCode, 200);
    assert.equal(me.json().user.email, "new.patient@example.com");
    assert.equal(me.json().user.firstName, "Ada");
  });

  test("normalises Nigerian phone numbers", async () => {
    const res = await env.app.inject({ method: "POST", url: "/auth/otp/request", payload: { phone: "0803 555 0101" } });
    assert.equal(res.statusCode, 202);
    assert.ok(env.notifier.codes.has("+2348035550101"));
  });

  test("wrong code is rejected, and a code can only be used once", async () => {
    const email = "once@example.com";
    await env.app.inject({ method: "POST", url: "/auth/otp/request", payload: { email } });
    const code = env.notifier.codes.get(email)!;
    const wrong = code === "000000" ? "111111" : "000000";

    const bad = await env.app.inject({ method: "POST", url: "/auth/otp/verify", payload: { email, code: wrong } });
    assert.equal(bad.statusCode, 400);

    const ok = await env.app.inject({ method: "POST", url: "/auth/otp/verify", payload: { email, code } });
    assert.equal(ok.statusCode, 200);
    const reuse = await env.app.inject({ method: "POST", url: "/auth/otp/verify", payload: { email, code } });
    assert.equal(reuse.statusCode, 400);
  });

  test("locks a code after 5 wrong attempts", async () => {
    const email = "brute@example.com";
    await env.app.inject({ method: "POST", url: "/auth/otp/request", payload: { email } });
    const code = env.notifier.codes.get(email)!;
    const wrong = code === "999999" ? "888888" : "999999";
    for (let i = 0; i < 5; i++) {
      await env.app.inject({ method: "POST", url: "/auth/otp/verify", payload: { email, code: wrong } });
    }
    const res = await env.app.inject({ method: "POST", url: "/auth/otp/verify", payload: { email, code } });
    assert.equal(res.statusCode, 400, "correct code must not work after lockout");
  });

  test("rate-limits code requests per identifier", async () => {
    const email = "spam@example.com";
    for (let i = 0; i < 5; i++) {
      const r = await env.app.inject({ method: "POST", url: "/auth/otp/request", payload: { email } });
      assert.equal(r.statusCode, 202);
    }
    const res = await env.app.inject({ method: "POST", url: "/auth/otp/request", payload: { email } });
    assert.equal(res.statusCode, 429);
  });

  test("sign-out revokes the token", async () => {
    const { auth } = await signIn(env, "leaver@example.com");
    const out = await env.app.inject({ method: "DELETE", url: "/auth/session", headers: auth });
    assert.equal(out.statusCode, 204);
    const me = await env.app.inject({ url: "/me", headers: auth });
    assert.equal(me.statusCode, 401);
  });

  test("protected routes need a token", async () => {
    const res = await env.app.inject("/me/summary");
    assert.equal(res.statusCode, 401);
  });
});

describe("catalogue", () => {
  test("lists active products, filters by category and search", async () => {
    const all = (await env.app.inject("/catalog/products")).json().products;
    assert.deepEqual(all.map((p: { sku: string }) => p.sku).sort(), ["bp-monitor", "vitamin-c"]);

    const vit = (await env.app.inject("/catalog/products?category=vitamins")).json().products;
    assert.equal(vit.length, 1);
    assert.equal(vit[0].priceKobo, 280000);

    const search = (await env.app.inject("/catalog/products?q=MONITOR")).json().products;
    assert.equal(search[0].sku, "bp-monitor");
    assert.equal(search[0].inStock, false);

    // LIKE wildcards are literal, and inactive products never leak.
    const wildcard = (await env.app.inject("/catalog/products?q=100%25")).json().products;
    assert.equal(wildcard.length, 0);
  });

  test("patients can't edit products; pharmacists can", async () => {
    const patient = await signIn(env, "shopper@example.com");
    const denied = await env.app.inject({ method: "PATCH", url: "/admin/products/vitamin-c", headers: patient.auth, payload: { stock: 1 } });
    assert.equal(denied.statusCode, 403);

    const staff = await signInAs(env, "stock@wellspring.test", "pharmacist");
    const ok = await env.app.inject({ method: "PATCH", url: "/admin/products/vitamin-c", headers: staff.auth, payload: { priceKobo: 300000 } });
    assert.equal(ok.statusCode, 200);
    assert.equal(ok.json().product.priceKobo, 300000);
  });
});

describe("prescriptions", () => {
  test("upload → review → dispense → deliver, with points on dispense", async () => {
    const patient = await signIn(env, "rx.patient@example.com");
    const form = multipart(rxFields, { name: "rx.png", type: "image/png", data: PNG });
    const up = await env.app.inject({ method: "POST", url: "/prescriptions", headers: { ...patient.auth, ...form.headers }, payload: form.payload });
    assert.equal(up.statusCode, 201, up.body);
    const rx = up.json().prescription;
    assert.equal(rx.status, "requested");
    assert.equal(rx.trackerStep, 0);
    assert.equal(rx.contactPhone, "+2348031234567");
    assert.match(rx.reference, /^RX-/);

    const pharmacist = await signInAs(env, "rx.pharmacist@wellspring.test", "pharmacist");
    const queue = (await env.app.inject({ url: "/admin/prescriptions", headers: pharmacist.auth })).json().prescriptions;
    assert.ok(queue.some((p: { id: string }) => p.id === rx.id));

    // Staff can view the file; the bytes come back unchanged.
    const file = await env.app.inject({ url: `/prescriptions/${rx.id}/file`, headers: pharmacist.auth });
    assert.equal(file.statusCode, 200);
    assert.equal(file.headers["content-type"], "image/png");
    assert.ok(file.rawPayload.equals(PNG));

    const approve = await env.app.inject({ method: "POST", url: `/admin/prescriptions/${rx.id}/review`, headers: pharmacist.auth, payload: { decision: "approve" } });
    assert.equal(approve.json().prescription.status, "approved");

    // A second review of the same prescription is a conflict, not a silent overwrite.
    const again = await env.app.inject({ method: "POST", url: `/admin/prescriptions/${rx.id}/review`, headers: pharmacist.auth, payload: { decision: "reject", note: "late" } });
    assert.equal(again.statusCode, 409);

    const skip = await env.app.inject({ method: "POST", url: `/admin/prescriptions/${rx.id}/status`, headers: pharmacist.auth, payload: { status: "delivered" } });
    assert.equal(skip.statusCode, 409, "can't jump approved → delivered");

    for (const status of ["dispensed", "delivered"]) {
      const r = await env.app.inject({ method: "POST", url: `/admin/prescriptions/${rx.id}/status`, headers: pharmacist.auth, payload: { status } });
      assert.equal(r.statusCode, 200, r.body);
    }

    const rewards = (await env.app.inject({ url: "/rewards", headers: patient.auth })).json();
    assert.equal(rewards.balance, 50);
    const mine = (await env.app.inject({ url: `/prescriptions/${rx.id}`, headers: patient.auth })).json().prescription;
    assert.equal(mine.trackerStep, 3);
  });

  test("rejects files that aren't really images or PDFs", async () => {
    const patient = await signIn(env, "sneaky@example.com");
    const fake = multipart(rxFields, { name: "rx.png", type: "image/png", data: Buffer.from("MZ this is an exe") });
    const res = await env.app.inject({ method: "POST", url: "/prescriptions", headers: { ...patient.auth, ...fake.headers }, payload: fake.payload });
    assert.equal(res.statusCode, 400);
  });

  test("requires consent and a valid phone", async () => {
    const patient = await signIn(env, "noconsent@example.com");
    const form = multipart({ ...rxFields, consent: "false", contactPhone: "abc" }, { name: "rx.png", type: "image/png", data: PNG });
    const res = await env.app.inject({ method: "POST", url: "/prescriptions", headers: { ...patient.auth, ...form.headers }, payload: form.payload });
    assert.equal(res.statusCode, 400);
    const paths = res.json().error.details.map((d: { path: string }) => d.path);
    assert.ok(paths.includes("consent") && paths.includes("contactPhone"));
  });

  test("rejects files over 10 MB", async () => {
    const patient = await signIn(env, "bigfile@example.com");
    const big = Buffer.concat([PNG, Buffer.alloc(10 * 1024 * 1024)]);
    const form = multipart(rxFields, { name: "rx.png", type: "image/png", data: big });
    const res = await env.app.inject({ method: "POST", url: "/prescriptions", headers: { ...patient.auth, ...form.headers }, payload: form.payload });
    assert.equal(res.statusCode, 413);
  });

  test("patients can't see each other's prescriptions or the review queue", async () => {
    const owner = await signIn(env, "owner@example.com");
    const form = multipart(rxFields, { name: "rx.png", type: "image/png", data: PNG });
    const { prescription } = (
      await env.app.inject({ method: "POST", url: "/prescriptions", headers: { ...owner.auth, ...form.headers }, payload: form.payload })
    ).json();

    const other = await signIn(env, "nosy@example.com");
    assert.equal((await env.app.inject({ url: `/prescriptions/${prescription.id}`, headers: other.auth })).statusCode, 404);
    assert.equal((await env.app.inject({ url: `/prescriptions/${prescription.id}/file`, headers: other.auth })).statusCode, 404);
    assert.equal((await env.app.inject({ url: "/admin/prescriptions", headers: other.auth })).statusCode, 403);
  });
});

describe("consults", () => {
  test("lists open slots and prevents double-booking", async () => {
    const pharmacist = await signInAs(env, "consult.pharmacist@wellspring.test", "pharmacist");
    const slot = await seedSlot(env.db, pharmacist.user.id, 24);
    await seedSlot(env.db, pharmacist.user.id, -1); // past: never listed

    const listed = (await env.app.inject("/consults/slots?type=pharmacist")).json().slots;
    assert.deepEqual(listed.map((s: { id: string }) => s.id), [slot.id]);

    const a = await signIn(env, "first@example.com");
    const b = await signIn(env, "second@example.com");
    const [r1, r2] = await Promise.all([
      env.app.inject({ method: "POST", url: "/consults/bookings", headers: a.auth, payload: { slotId: slot.id } }),
      env.app.inject({ method: "POST", url: "/consults/bookings", headers: b.auth, payload: { slotId: slot.id } }),
    ]);
    assert.deepEqual([r1.statusCode, r2.statusCode].sort(), [201, 409]);
    assert.equal((await env.app.inject("/consults/slots?type=pharmacist")).json().slots.length, 0);

    // Cancelling frees the slot again.
    const winner = r1.statusCode === 201 ? a : b;
    const bookingId = (r1.statusCode === 201 ? r1 : r2).json().booking.id;
    const summary = (await env.app.inject({ url: "/me/summary", headers: winner.auth })).json();
    assert.equal(summary.nextConsult.bookingId, bookingId);
    const cancel = await env.app.inject({ method: "POST", url: `/consults/bookings/${bookingId}/cancel`, headers: winner.auth });
    assert.equal(cancel.statusCode, 200);
    assert.equal((await env.app.inject("/consults/slots?type=pharmacist")).json().slots.length, 1);
  });
});

describe("rewards", () => {
  test("referral welcome points, and redeeming more than the balance is refused", async () => {
    const referrer = await signIn(env, "referrer@example.com");
    const friend = await signIn(env, "friend@example.com", { referralCode: referrer.user.referralCode });

    const before = (await env.app.inject({ url: "/rewards", headers: friend.auth })).json();
    assert.equal(before.balance, 100);
    assert.equal(before.tiers.every((t: { unlocked: boolean }) => !t.unlocked), true);

    const res = await env.app.inject({ method: "POST", url: "/rewards/redeem", headers: friend.auth, payload: { tierPoints: 500 } });
    assert.equal(res.statusCode, 409);
  });
});
