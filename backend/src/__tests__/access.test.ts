import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import bcrypt from "bcryptjs";
import request from "supertest";

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), create: vi.fn() },
  role: { findUnique: vi.fn() },
  modelHasRole: { findMany: vi.fn(), upsert: vi.fn() },
  modelHasPermission: { findMany: vi.fn() },
}));
const verifyIdToken = vi.hoisted(() => vi.fn());
vi.mock("google-auth-library", () => ({
  OAuth2Client: class {
    verifyIdToken = verifyIdToken;
  },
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
    expect((await request(app).get("/api/public/access")).body.data).toEqual({ registration: false, demo: false, googleClientId: null });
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

describe("Google sign-in while sign-up is closed", () => {
  const google = (payload: object) => {
    verifyIdToken.mockResolvedValue({ getPayload: () => payload });
    return request(app).post("/api/auth/google").send({ credential: "token" });
  };
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("REGISTRATION", "");
    vi.stubEnv("GOOGLE_CLIENT_ID", "client-1");
    vi.stubEnv("JWT_SECRET", "a-secret-only-for-this-test");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("lets an existing account in, with its own role, and checks the audience", async () => {
    db.user.findUnique.mockResolvedValue({ id: "u1", email: "u1@example.com", name: "One", role: "ADMIN" });
    const res = await google({ email: "u1@example.com", email_verified: true, sub: "g1" });
    expect(res.status).toBe(200);
    expect(res.body.data.user.role).toBe("ADMIN");
    expect(res.body.data.token).toBeTruthy();
    expect(verifyIdToken).toHaveBeenCalledWith({ idToken: "token", audience: "client-1" });
    expect(db.user.findUnique.mock.calls[0][0].where).toEqual({ email: "u1@example.com" });
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("makes no account for an unknown address", async () => {
    db.user.findUnique.mockResolvedValue(null);
    const res = await google({ email: "new@example.com", email_verified: true, sub: "g2" });
    expect(res.status).toBe(403);
    expect(res.body.error).toContain("sign-up is closed");
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("refuses an address that Google has not verified", async () => {
    const res = await google({ email: "u1@example.com", email_verified: false, sub: "g3" });
    expect(res.status).toBe(401);
    expect(db.user.findUnique).not.toHaveBeenCalled();
  });

  it("tells the sign-in page the client ID", async () => {
    expect((await request(app).get("/api/public/access")).body.data.googleClientId).toBe("client-1");
  });
});

it("an unknown address below /api is a 404 in JSON, not the page of the app", async () => {
  const res = await request(app).get("/api/nothing-here");
  expect(res.status).toBe(404);
  expect(res.body.success).toBe(false);
});
