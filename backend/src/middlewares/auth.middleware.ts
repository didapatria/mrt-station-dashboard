import { Response, NextFunction } from "express";
import { verifyToken } from "../config/jwt";
import { AuthRequest } from "../types";

export const authMiddleware = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      success: false,
      error: "Access denied. No token provided.",
    });
    return;
  }

  const token = authHeader.split(" ")[1];

  try {
    req.user = verifyToken(token);
  } catch {
    res.status(401).json({
      success: false,
      error: "Invalid or expired token.",
    });
    return;
  }

  if (req.user.demo && !["GET", "HEAD"].includes(req.method)) {
    res.status(403).json({ success: false, error: "The demo account can only read." });
    return;
  }
  next();
};
