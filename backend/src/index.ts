import path from "node:path";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./config/swagger";
import { authRouter } from "./routes/auth.routes";
import { stationRouter } from "./routes/station.routes";
import { scheduleRouter } from "./routes/schedule.routes";
import { dashboardRouter } from "./routes/dashboard.routes";
import { exportRouter } from "./routes/export.routes";
import { userRouter } from "./routes/user.routes";
import { activityLogRouter } from "./routes/activity-log.routes";
import { feedbackRouter } from "./routes/feedback.routes";
import { permissionRouter } from "./routes/permission.routes";
import { publicRouter } from "./routes/public.routes";
import { incidentRouter } from "./routes/incident.routes";
import { sseService } from "./services/sse.service";
import { startSimulator } from "./services/simulator.service";
import { jwtSecret, verifyToken } from "./config/jwt";
import { authMiddleware } from "./middlewares/auth.middleware";
import { adminMiddleware } from "./middlewares/admin.middleware";
import { apiGuard } from "./middlewares/api-guard.middleware";
import { errorHandler } from "./middlewares/error.middleware";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const MAX_STREAMS = 200;
const isDev = process.env.NODE_ENV !== "production";

// Number of proxies in front (1 behind Caddy), so the rate limits count per visitor.
if (process.env.TRUST_PROXY) app.set("trust proxy", Number(process.env.TRUST_PROXY));

// Middlewares
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        // Only avatars, fonts, the map and the sign-in button of Google come from other hosts.
        "img-src": ["'self'", "data:", "blob:", "https://api.dicebear.com", "https://*.googleusercontent.com"],
        "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://accounts.google.com/gsi/style"],
        "font-src": ["'self'", "https://fonts.gstatic.com"],
        "connect-src": ["'self'", "https://tiles.openfreemap.org", "https://accounts.google.com/gsi/"],
        "script-src": ["'self'", "https://accounts.google.com/gsi/client"],
        "frame-src": ["https://accounts.google.com/gsi/"],
        "worker-src": ["'self'", "blob:"],
        "frame-ancestors": ["'none'"],
        "upgrade-insecure-requests": null,
      },
    },
    crossOriginEmbedderPolicy: false,
    // The sign-in window of Google answers through its opener.
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
    // Google checks from which site its button is loaded.
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  }),
);
app.use(
  cors({
    origin: process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(",").map((o) => o.trim())
      : "http://localhost:5173",
    credentials: true,
  }),
);
// EventSource cannot send headers, so its token is in the address and must not reach the log.
export const redactToken = (url: string) =>
  url.replace(/([?&]token=)[^&]*/, "$1[redacted]");
morgan.token("url", (req: express.Request) => redactToken(req.originalUrl || req.url));
app.use(morgan(isDev ? "dev" : "combined"));
app.use(express.json());

// Rate limiting: one page needs about 5 requests, and an open dashboard asks for its status every minute.
const API_LIMIT = 600;
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isDev ? 1000 : API_LIMIT,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    error: "Too many requests, please try again later.",
  },
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isDev ? 100 : 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    error: "Too many login attempts, please try again later.",
  },
});
app.use(
  ["login", "register", "google", "change-password"].map((p) => `/api/auth/${p}`),
  authLimiter,
);
app.use("/api", apiLimiter, apiGuard);

// Swagger UI
app.use(
  "/api/docs",
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    customCss: ".swagger-ui .topbar { display: none }",
    customSiteTitle: "MRT Station Dashboard API (demo)",
  }),
);

// Swagger JSON
app.get("/api/docs.json", (_req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.send(swaggerSpec);
});

// Routes
/**
 * @swagger
 * /health:
 *   get:
 *     tags: [System]
 *     summary: Health check
 *     responses:
 *       200:
 *         description: API is running
 */
app.get("/api/health", (_req, res) => {
  res.json({ success: true, message: "MRT Station API is running" });
});

app.get("/api/system/status", authMiddleware, adminMiddleware, (_req, res) => {
  res.json({
    success: true,
    data: {
      uptime: process.uptime(),
      memoryUsage: process.memoryUsage(),
      nodeVersion: process.version,
      platform: process.platform,
      rateLimit: {
        api: { windowMs: 900000, limit: isDev ? 1000 : API_LIMIT },
        auth: { windowMs: 900000, limit: isDev ? 100 : 20 },
      },
      sseClients: sseService.getClientCount(),
    },
  });
});

app.use("/api/public", publicRouter);
app.use("/api/auth", authRouter);
app.use("/api/stations", stationRouter);
app.use("/api/schedules", scheduleRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/export", exportRouter);
app.use("/api/users", userRouter);
app.use("/api/activity-logs", activityLogRouter);
app.use("/api/feedback", feedbackRouter);
app.use("/api/permissions", permissionRouter);
app.use("/api/incidents", incidentRouter);

/**
 * @swagger
 * /events:
 *   get:
 *     tags: [Realtime]
 *     summary: SSE stream — realtime events (requires JWT via ?token query param)
 *     description: |
 *       Server-Sent Events stream. Pass the JWT token as a query parameter since
 *       the browser's native EventSource API does not support custom headers.
 *
 *       **Events emitted:**
 *       - `activity` — station/schedule/user CUD operations
 *       - `station.updated` — station create/update/delete
 *       - `schedule.updated` — schedule create/update
 *       - `ping` — heartbeat every 30s (for stale connection detection)
 *     security: []
 *     parameters:
 *       - name: token
 *         in: query
 *         required: true
 *         schema:
 *           type: string
 *         description: JWT token from /auth/login or /auth/register
 *         example: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
 *     responses:
 *       200:
 *         description: SSE stream opened
 *         content:
 *           text/event-stream:
 *             schema:
 *               type: string
 *               example: "event: ping\ndata: {\"ts\":1716451200000}\n\n"
 *       401:
 *         description: Missing or invalid token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse'
 */
app.get("/api/events", (req, res) => {
  const token = req.query.token as string | undefined;
  if (!token) {
    res.status(401).json({ success: false, error: "Token required" });
    return;
  }
  try {
    verifyToken(token);
  } catch {
    res.status(401).json({ success: false, error: "Invalid or expired token" });
    return;
  }
  if (sseService.getClientCount() >= MAX_STREAMS) {
    res.status(503).json({ success: false, error: "Too many open streams" });
    return;
  }
  sseService.addClient(res);
});

app.use("/api", (_req, res) => {
  res.status(404).json({ success: false, error: "Not found" });
});

// The built frontend, when the image holds it. Without it the root leads to the API docs.
const webRoot = process.env.WEB_ROOT;
if (webRoot) {
  app.use("/assets", express.static(path.join(webRoot, "assets"), { immutable: true, maxAge: "1y", fallthrough: false }));
  app.use(express.static(webRoot, { cacheControl: false, setHeaders: (res) => res.setHeader("Cache-Control", "no-cache") }));
  app.get("/{*page}", (_req, res) => {
    res.sendFile("index.html", { root: path.resolve(webRoot), cacheControl: false, headers: { "Cache-Control": "no-cache" } });
  });
} else {
  app.get("/", (_req, res) => {
    res.redirect("/api/docs");
  });
}

// Error handler
app.use(errorHandler);

if (process.env.NODE_ENV !== "test") {
  jwtSecret();
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Swagger UI: http://localhost:${PORT}/api/docs`);
    startSimulator();
  });
}

export default app;
