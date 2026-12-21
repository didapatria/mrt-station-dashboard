import { afterEach, describe, it, expect, vi } from "vitest";
import express from "express";
import request from "supertest";
import jwt from "jsonwebtoken";
import app, { redactToken } from "../index";
import { jwtSecret, signToken, verifyToken } from "../config/jwt";
import { apiGuard } from "../middlewares/api-guard.middleware";
import { createFeedbackSchema } from "../validators/feedback.validator";
import { changePasswordSchema, updateRoleSchema } from "../validators/auth.validator";

afterEach(() => vi.unstubAllEnvs());

describe("JWT secret", () => {
  it("is required in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("JWT_SECRET", "");
    expect(() => jwtSecret()).toThrow("JWT_SECRET is required");
  });

  it("rejects tokens signed with the old public fallback", async () => {
    const forged = jwt.sign({ userId: "x", email: "x@example.com" }, "fallback-secret");
    const res = await request(app).get("/api/auth/profile").set("Authorization", `Bearer ${forged}`);
    expect(res.status).toBe(401);
  });

  it("accepts its own tokens only with HS256", () => {
    const payload = { userId: "u1", email: "u1@example.com" };
    expect(verifyToken(signToken(payload))).toMatchObject(payload);
    expect(() => verifyToken(jwt.sign(payload, jwtSecret(), { algorithm: "HS512" }))).toThrow();
  });
});

describe("Google sign-in", () => {
  it("is refused when no client ID is configured", async () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "");
    const res = await request(app).post("/api/auth/google").send({ credential: "anything" });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Google sign-in is not configured");
  });
});

describe("Input and logs", () => {
  it("rejects a short new password and an unknown role", () => {
    expect(changePasswordSchema.safeParse({ currentPassword: "a", newPassword: "" }).success).toBe(false);
    expect(updateRoleSchema.safeParse({ role: "OWNER" }).success).toBe(false);
  });

  it("keeps the event-stream token out of the access log", () => {
    expect(redactToken("/api/events?a=1&token=abc.def&b=2")).toBe("/api/events?a=1&token=[redacted]&b=2");
  });

  it("rejects feedback outside the form's values", () => {
    const feedback = { rating: 5, category: "bug", message: "Text" };
    expect(createFeedbackSchema.safeParse(feedback).success).toBe(true);
    expect(createFeedbackSchema.safeParse({ ...feedback, rating: 6 }).success).toBe(false);
    expect(createFeedbackSchema.safeParse({ ...feedback, message: "x".repeat(2001) }).success).toBe(false);
  });

  it.each(["0", "-1", "201", "abc"])("rejects limit=%s", async (limit) => {
    const res = await request(app).get("/api/stations").query({ limit });
    expect(res.status).toBe(422);
  });

  it("hides the details of a 500 in production", async () => {
    const failing = express();
    failing.use(apiGuard);
    failing.get("/", (_req, res) => {
      res.status(500).json({ success: false, error: "db password" });
    });
    vi.stubEnv("NODE_ENV", "production");
    const res = await request(failing).get("/");
    expect(res.body).toEqual({ success: false, error: "Internal server error" });
  });
});
