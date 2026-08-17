import { stewardApplicationSchema } from "@aquillarai/shared";
import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole, type AuthedRequest } from "../middleware/auth";

export const stewardApplicationsRouter = Router();

stewardApplicationsRouter.post("/", requireAuth, async (req: AuthedRequest, res) => {
  if (req.user!.role === "STEWARD" || req.user!.role === "ADMIN") {
    return res.status(400).json({ error: "You are already a steward or admin." });
  }

  const parsed = stewardApplicationSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten().fieldErrors });
  }

  const existing = await prisma.stewardApplication.findUnique({
    where: { userId: req.user!.id },
  });
  if (existing) {
    return res.status(409).json({ error: "You already have a steward application on file." });
  }

  const application = await prisma.stewardApplication.create({
    data: {
      userId: req.user!.id,
      motivation: parsed.data.motivation,
      experience: parsed.data.experience,
      documentsUrl: parsed.data.documentsUrl ?? null,
    },
  });

  return res.status(201).json({
    application: {
      id: application.id,
      status: application.status,
      createdAt: application.createdAt.toISOString(),
    },
  });
});

stewardApplicationsRouter.get("/me", requireAuth, async (req: AuthedRequest, res) => {
  const application = await prisma.stewardApplication.findUnique({
    where: { userId: req.user!.id },
  });

  if (!application) {
    return res.json({ application: null });
  }

  return res.json({
    application: {
      id: application.id,
      status: application.status,
      motivation: application.motivation,
      experience: application.experience,
      rejectReason: application.rejectReason,
      reviewedAt: application.reviewedAt?.toISOString() ?? null,
      createdAt: application.createdAt.toISOString(),
    },
  });
});
