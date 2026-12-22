import { Response, NextFunction } from "express";
import { PrismaClient, UserRole } from "@prisma/client";
import { AuthRequest } from "../types";

const prisma = new PrismaClient();

const requireRole = (refusal: string, ...roles: UserRole[]) => async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ success: false, error: "Not authenticated" });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user.userId },
    select: { role: true },
  });

  if (!user || !roles.includes(user.role)) {
    res.status(403).json({
      success: false,
      error: refusal,
    });
    return;
  }

  next();
};

export const adminMiddleware = requireRole("Access denied. Admin privileges required.", "ADMIN");
export const operatorMiddleware = requireRole("Access denied. This account can only read.", "ADMIN", "OPERATOR");
