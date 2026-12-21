import { Request, Response, NextFunction } from "express";

const MAX_LIMIT = 200;

// Controllers answer 500 with the raw error message; in production clients only get a general one.
export const apiGuard = (req: Request, res: Response, next: NextFunction): void => {
  const json = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode < 500 || process.env.NODE_ENV !== "production") return json(body);
    console.error(req.method, req.path, body?.error);
    return json({ success: false, error: "Internal server error" });
  };

  const { limit } = req.query;
  if (limit !== undefined && !(Number.isInteger(Number(limit)) && Number(limit) >= 1 && Number(limit) <= MAX_LIMIT)) {
    res.status(422).json({ success: false, error: `limit must be between 1 and ${MAX_LIMIT}` });
    return;
  }
  next();
};
