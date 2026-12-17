import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import { connectDB, disconnectDB } from "../config/db.js";
import { seedDemoData } from "../services/seed.js";
import { DEMO_EMAIL } from "../services/seed.service.js";

const app = createApp();

beforeAll(async () => {
  await connectDB();
  await seedDemoData();
});
afterAll(disconnectDB);

describe("auth flow", () => {
  const user = { name: "Asha Rao", email: "Asha@Example.com", password: "secret123" };

  it("signs up, sets an httpOnly cookie, and never returns the password hash", async () => {
    const res = await request(app).post("/api/auth/signup").send(user);
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: "Asha Rao", email: "asha@example.com", isDemo: false });
    expect(res.body.user.passwordHash).toBeUndefined();
    const cookie = String(res.headers["set-cookie"]);
    expect(cookie).toMatch(/rjm_token=/);
    expect(cookie).toMatch(/HttpOnly/i);
  });

  it("rejects a duplicate email with 409", async () => {
    const res = await request(app).post("/api/auth/signup").send(user);
    expect(res.status).toBe(409);
  });

  it("rejects weak input with field-level validation errors", async () => {
    const res = await request(app).post("/api/auth/signup").send({ name: "A", email: "nope", password: "short" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    const paths = res.body.error.details.map((d: { path: string }) => d.path);
    expect(paths).toEqual(expect.arrayContaining(["name", "email", "password"]));
  });

  it("uses the same message for wrong password and unknown email", async () => {
    const wrongPw = await request(app).post("/api/auth/login").send({ email: user.email, password: "wrong-pass1" });
    const noUser = await request(app).post("/api/auth/login").send({ email: "ghost@example.com", password: "whatever1" });
    expect(wrongPw.status).toBe(401);
    expect(noUser.status).toBe(401);
    expect(wrongPw.body.error.message).toBe(noUser.body.error.message);
  });

  it("logs in, reads /me with the cookie, saves theme, and logs out", async () => {
    const agent = request.agent(app);
    const login = await agent.post("/api/auth/login").send({ email: user.email, password: user.password });
    expect(login.status).toBe(200);

    const me = await agent.get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe("asha@example.com");

    const pref = await agent.patch("/api/users/me/preferences").send({ theme: "dark" });
    expect(pref.body.user.theme).toBe("dark");

    await agent.post("/api/auth/logout").expect(204);
    // supertest's agent drops the cleared cookie, so /me is unauthorized again
    expect((await agent.get("/api/auth/me")).status).toBe(401);
  });

  it("rejects a tampered token", async () => {
    const res = await request(app).get("/api/auth/me").set("Cookie", "rjm_token=not.a.real.token");
    expect(res.status).toBe(401);
  });

  it("logs into the seeded demo account in one click", async () => {
    const agent = request.agent(app);
    const res = await agent.post("/api/auth/demo");
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: DEMO_EMAIL, isDemo: true });
    expect((await agent.get("/api/auth/me")).status).toBe(200);
  });
});
