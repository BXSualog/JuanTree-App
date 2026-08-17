import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import path from "path";
import { authRouter } from "./routes/auth";
import { investmentsRouter } from "./routes/investments";
import { treesRouter } from "./routes/trees";
import { conversationsRouter } from "./routes/conversations";
import { activityRouter } from "./routes/activity";
import { stewardRouter } from "./routes/steward";
import { stewardApplicationsRouter } from "./routes/stewardApplications";
import { notificationsRouter } from "./routes/notifications";
import { weatherRouter } from "./routes/weather";
import { geocodeRouter } from "./routes/geocode";
import { adminRouter } from "./routes/admin";
import { plantDoctorRouter } from "./routes/plantDoctor";
import { plotsRouter } from "./routes/plots";
import { partnerRouter } from "./routes/partner";
import { prisma } from "./lib/prisma";

function getCorsOrigins(): string[] | true {
  const raw = process.env.CORS_ORIGINS;
  if (!raw) return true;
  return raw.split(",").map((origin) => origin.trim()).filter(Boolean);
}

export function assertJwtSecrets() {
  const accessSecret = process.env.JWT_ACCESS_SECRET;
  const refreshSecret = process.env.JWT_REFRESH_SECRET;
  if (!accessSecret || accessSecret.length < 32) {
    throw new Error("JWT_ACCESS_SECRET must be at least 32 characters");
  }
  if (!refreshSecret || refreshSecret.length < 32) {
    throw new Error("JWT_REFRESH_SECRET must be at least 32 characters");
  }
}

export function createApp() {
  assertJwtSecrets();

  const app = express();
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(cors({ origin: getCorsOrigins() }));
  app.use(express.json({ limit: "3mb" }));
  app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.get("/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: "ok", service: "aquillarai-api", database: "connected" });
    } catch {
      res.status(503).json({ status: "degraded", service: "aquillarai-api", database: "disconnected" });
    }
  });

  app.use("/auth", authLimiter, authRouter);
  app.use("/investments", investmentsRouter);
  app.use("/investments/me/activity", activityRouter);
  app.use("/trees", treesRouter);
  app.use("/plots", plotsRouter);
  app.use("/conversations", conversationsRouter);
  app.use("/steward", stewardRouter);
  app.use("/steward-applications", stewardApplicationsRouter);
  app.use("/notifications", notificationsRouter);
  app.use("/weather", weatherRouter);
  app.use("/geocode", geocodeRouter);
  app.use("/admin", adminRouter);
  app.use("/plant-doctor", plantDoctorRouter);
  app.use("/partner", partnerRouter);

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
