import { Request, Response, NextFunction } from "express";
import { ApiResponse } from "../types";

export const errorHandler = (
  err: Error & { type?: string },
  _req: Request,
  res: Response<ApiResponse>,
  _next: NextFunction,
): void => {
  if (err.type === "entity.too.large") {
    res.status(413).json({ success: false, error: "The request is too large" });
    return;
  }

  console.error("Error:", err.message);

  res.status(500).json({
    success: false,
    error:
      process.env.NODE_ENV === "production"
        ? "Internal server error"
        : err.message,
  });
};
