import jwt from "jsonwebtoken";
import { JwtPayload } from "../types";

/** Outside development and tests the secret must be set: a known fallback lets anybody sign an admin token. */
export function jwtSecret(): string {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (["development", "test"].includes(process.env.NODE_ENV ?? "")) {
    return "dev-only-secret";
  }
  throw new Error("JWT_SECRET is required");
}

export function signToken(payload: JwtPayload): string {
  const expiresIn = process.env.JWT_EXPIRES_IN || "7d";
  return jwt.sign(payload, jwtSecret(), { expiresIn } as jwt.SignOptions);
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, jwtSecret(), { algorithms: ["HS256"] }) as JwtPayload;
}
