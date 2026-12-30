import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { eq } from "drizzle-orm";
import { users } from "../src/models/index.js";
import { createUser } from "../src/models/user.model.js";
import { hashPassword, verifyPassword } from "../src/utils/crypto.js";
import { setup, type TestEnv } from "./helpers.js";

let env: TestEnv;
before(async () => {
  env = await setup();
  await createUser(env.db, { contact: { kind: "email", value: "admin@test.local" }, role: "admin", firstName: "Ada" });
  await createUser(env.db, { contact: { kind: "email", value: "patient@test.local" }, role: "patient" });
  await env.db.update(users).set({ passwordHash: hashPassword("correct horse battery") }).where(eq(users.email, "admin@test.local"));
});
after(() => env.close());

const login = (email: string, password: string) =>
  env.app.inject({ method: "POST", url: "/auth/password/login", payload: { email, password } });

describe("password helpers", () => {
  test("verifies the right password only", () => {
    const stored = hashPassword("a-long-password");
    assert.equal(verifyPassword("a-long-password", stored), true);
    assert.equal(verifyPassword("a-long-passwore", stored), false);
    assert.equal(verifyPassword("x", "not-a-hash"), false);
  });
});

describe("staff password sign-in", () => {
  test("admin with the right password gets a session", async () => {
    const res = await login("Admin@Test.local", "correct horse battery");
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.ok(body.token);
    assert.equal(body.user.role, "admin");
    const me = await env.app.inject({ method: "GET", url: "/me", headers: { authorization: `Bearer ${body.token}` } });
    assert.equal(me.statusCode, 200);
  });

  test("wrong password is refused with a generic message", async () => {
    const res = await login("admin@test.local", "wrong password here");
    assert.equal(res.statusCode, 401);
    assert.equal(res.json().error.message, "That email and password don't match.");
  });

  test("patients and unknown emails can't use passwords", async () => {
    assert.equal((await login("patient@test.local", "anything at all")).statusCode, 401);
    assert.equal((await login("nobody@test.local", "anything at all")).statusCode, 401);
  });

  test("locks out after repeated failures", async () => {
    for (let i = 0; i < 5; i++) await login("locked@test.local", "nope nope nope");
    const res = await login("locked@test.local", "nope nope nope");
    assert.equal(res.statusCode, 429);
  });
});
