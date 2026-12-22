import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import bcrypt from "bcryptjs";
import request from "supertest";

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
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
    ["patch", "/api/auth/profile"],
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

  describe("name and picture", () => {
    const payload = {
      email: "u1@example.com",
      email_verified: true,
      sub: "g1",
      name: "User One",
      picture: "https://lh3.googleusercontent.com/a/photo=s96-c",
    };
    const copy = `data:image/png;base64,${Buffer.from("photo").toString("base64")}`;
    const upload = "data:image/png;base64,dXBsb2Fk";
    const fetchMock = vi.fn();
    const signIn = async (stored: object, claims: object = {}) => {
      db.user.findUnique.mockResolvedValue({ id: "u1", email: "u1@example.com", role: "ADMIN", name: "u1", avatarUrl: null, avatarFromGoogle: false, nameIsOwn: false, ...stored });
      const res = await google({ ...payload, ...claims });
      expect(res.status).toBe(200);
      return res.body.data.user;
    };
    beforeEach(() => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      fetchMock.mockImplementation(async () => new Response("photo", { headers: { "content-type": "image/png" } }));
      vi.stubGlobal("fetch", fetchMock);
    });
    afterEach(() => vi.unstubAllGlobals());

    it("the first sign-in fills both", async () => {
      expect(await signIn({})).toMatchObject({ name: "User One", avatarUrl: copy, role: "ADMIN" });
      expect(db.user.update).toHaveBeenCalledWith({
        where: { id: "u1" },
        data: { name: "User One", avatarUrl: copy, avatarFromGoogle: true },
      });
    });

    it("fills an empty name", async () => {
      expect((await signIn({ name: "" })).name).toBe("User One");
    });

    it("keeps a name that was changed", async () => {
      expect((await signIn({ name: "My Own Name" })).name).toBe("My Own Name");
      expect(db.user.update.mock.calls[0][0].data).not.toHaveProperty("name");
    });

    it("keeps an own name even when it equals the default", async () => {
      expect((await signIn({ name: "u1", nameIsOwn: true })).name).toBe("u1");
      expect(db.user.update.mock.calls[0][0].data).not.toHaveProperty("name");
    });

    it("keeps an uploaded picture", async () => {
      expect((await signIn({ avatarUrl: upload })).avatarUrl).toBe(upload);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(db.user.update.mock.calls[0][0].data).toEqual({ name: "User One" });
    });

    it("replaces an older copy of the Google picture", async () => {
      expect((await signIn({ avatarUrl: upload, avatarFromGoogle: true })).avatarUrl).toBe(copy);
    });

    it.each([
      ["another host", { picture: "https://example.com/photo.png" }, 0, "image/png"],
      ["something that is no picture", {}, 1, "text/html"],
    ])("signs in without a picture from %s", async (_name, claims, calls, type) => {
      fetchMock.mockImplementation(async () => new Response("photo", { headers: { "content-type": type } }));
      expect((await signIn({ name: "My Own Name" }, claims)).avatarUrl).toBeNull();
      expect(fetchMock).toHaveBeenCalledTimes(calls);
      expect(db.user.update).not.toHaveBeenCalled();
    });

    it("a picture uploaded later counts as the user's own", async () => {
      signedInAs("ADMIN");
      await request(app).patch("/api/auth/avatar").set("Authorization", `Bearer ${signToken({ userId: "u1", email: "u1@example.com" })}`).send({ avatarUrl: upload });
      expect(db.user.update.mock.calls[0][0].data).toEqual({ avatarUrl: upload, avatarFromGoogle: false });
    });
  });

  it("tells the sign-in page the client ID", async () => {
    expect((await request(app).get("/api/public/access")).body.data.googleClientId).toBe("client-1");
  });
});

describe("Own profile", () => {
  const patch = (url: string, body: object) => request(app).patch(url).set("Authorization", bearer).send(body);
  beforeEach(() => signedInAs("VIEWER"));

  it("changes the name, trimmed, and marks it as the user's own", async () => {
    db.user.update.mockResolvedValue({ id: "u1", name: "New Name" });
    const res = await patch("/api/auth/profile", { name: "  New Name ", role: "ADMIN" });
    expect(res.status).toBe(200);
    expect(db.user.update.mock.calls[0][0]).toMatchObject({ where: { id: "u1" } });
    expect(db.user.update.mock.calls[0][0].data).toEqual({ name: "New Name", nameIsOwn: true });
  });

  it.each(["", "   ", "A", "x".repeat(101), undefined])("refuses the name %j", async (name) => {
    expect((await patch("/api/auth/profile", { name })).status).toBe(422);
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("says so when a picture is above the limit of the server", async () => {
    const res = await patch("/api/auth/avatar", { avatarUrl: `data:image/png;base64,${"A".repeat(110_000)}` });
    expect(res.status).toBe(413);
    expect(res.body.error).toBe("The request is too large");
    expect(db.user.update).not.toHaveBeenCalled();
  });
});

it("an unknown address below /api is a 404 in JSON, not the page of the app", async () => {
  const res = await request(app).get("/api/nothing-here");
  expect(res.status).toBe(404);
  expect(res.body.success).toBe(false);
});
