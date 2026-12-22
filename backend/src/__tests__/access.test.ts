import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import bcrypt from "bcryptjs";
import request from "supertest";

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), create: vi.fn() },
  role: { findUnique: vi.fn() },
  modelHasRole: { findMany: vi.fn(), upsert: vi.fn() },
  modelHasPermission: { findMany: vi.fn() },
}));
vi.mock("@prisma/client", () => ({
  PrismaClient: class {
    constructor() {
      return db;
    }
  },
}));

import app from "../index";
import { signToken } from "../config/jwt";

const bearer = `Bearer ${signToken({ userId: "u1", email: "u1@example.com" })}`;
const signedInAs = (role: string) => db.user.findUnique.mockResolvedValue({ id: "u1", role });
const login = (password: string) => request(app).post("/api/auth/login").send({ email: "u1@example.com", password });

beforeEach(() => {
  db.modelHasRole.findMany.mockResolvedValue([]);
  db.modelHasPermission.findMany.mockResolvedValue([]);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

describe("Sign-up", () => {
  it("always gives the lowest role, whatever the request asks for", async () => {
    db.user.findUnique.mockResolvedValue(null);
    db.user.create.mockImplementation(async ({ data }) => ({ id: "u1", ...data }));
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "New", email: "new@example.com", password: "a-long-password", role: "ADMIN" });
    expect(res.status).toBe(201);
    expect(db.user.create.mock.calls[0][0].data.role).toBe("VIEWER");
  });

  it("refuses a password as short as the published defaults were", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "New", email: "new@example.com", password: "x".repeat(11) });
    expect(res.status).toBe(422);
  });
});

describe("Roles", () => {
  it.each(["VIEWER", "OPERATOR"])("%s cannot promote anybody or see the system status", async (role) => {
    signedInAs(role);
    const promote = await request(app).patch("/api/users/u1/role").set("Authorization", bearer).send({ role: "ADMIN" });
    expect(promote.status).toBe(403);
    const status = await request(app).get("/api/system/status").set("Authorization", bearer);
    expect(status.status).toBe(403);
    expect(status.body).not.toHaveProperty("data");
  });

  it("a viewer cannot report an incident", async () => {
    signedInAs("VIEWER");
    const res = await request(app).post("/api/incidents").set("Authorization", bearer).send({ title: "Test", severity: "LOW" });
    expect(res.status).toBe(403);
  });

  it("an admin sees the system status", async () => {
    signedInAs("ADMIN");
    const res = await request(app).get("/api/system/status").set("Authorization", bearer);
    expect(res.status).toBe(200);
  });
});

describe("Failed sign-in", () => {
  it("says the same for an unknown address, a wrong password and a password that must be replaced", async () => {
    const short = "x".repeat(11);
    const answers = [];
    for (const user of [null, { id: "u1", password: await bcrypt.hash("another-password", 4) }, { id: "u1", password: await bcrypt.hash(short, 4) }]) {
      db.user.findUnique.mockResolvedValue(user);
      const res = await login(short);
      answers.push([res.status, res.body]);
      expect(res.headers).toHaveProperty("ratelimit");
    }
    const generic = [401, { success: false, error: "Invalid email or password" }];
    expect(answers).toEqual([generic, generic, generic]);
  });

  it("hides a fault of the server and logs it", async () => {
    db.user.findUnique.mockRejectedValue(new Error("connect ECONNREFUSED db:5432"));
    const res = await login("a-long-password");
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain("ECONNREFUSED");
    expect(console.error).toHaveBeenCalledWith("Sign-in refused:", "connect ECONNREFUSED db:5432");
  });
});

describe("Hosted demo", () => {
  const demo = `Bearer ${signToken({ userId: "u1", email: "demo@example.com", demo: true })}`;
  afterEach(() => vi.unstubAllEnvs());

  it("is off, like sign-up, until production switches it on", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("REGISTRATION", "");
    vi.stubEnv("DEMO_LOGIN", "");
    expect((await request(app).get("/api/public/access")).body.data).toEqual({ registration: false, demo: false });
    expect((await request(app).post("/api/auth/demo")).status).toBe(404);
    const signUp = await request(app)
      .post("/api/auth/register")
      .send({ name: "New", email: "new@example.com", password: "a-long-password" });
    expect(signUp.status).toBe(403);
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it.each([
    ["post", "/api/feedback"],
    ["patch", "/api/auth/avatar"],
    ["post", "/api/auth/change-password"],
    ["post", "/api/incidents"],
    ["delete", "/api/stations/s1"],
  ] as const)("its token cannot %s %s, whatever the role", async (method, url) => {
    signedInAs("ADMIN");
    const res = await request(app)[method](url).set("Authorization", demo).send({});
    expect(res.status).toBe(403);
    expect(res.body.error).toBe("The demo account can only read.");
  });
});

it("an unknown address below /api is a 404 in JSON, not the page of the app", async () => {
  const res = await request(app).get("/api/nothing-here");
  expect(res.status).toBe(404);
  expect(res.body.success).toBe(false);
});
