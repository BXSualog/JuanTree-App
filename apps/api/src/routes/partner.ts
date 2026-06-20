import { Router } from "express";
import { prisma } from "../lib/prisma";
import { hashToken } from "../lib/tokens";

export const partnerRouter = Router();

async function authenticatePartner(req: { headers: { authorization?: string; "x-partner-token"?: string } }) {
  const rawToken =
    req.headers["x-partner-token"] ??
    (req.headers.authorization?.startsWith("Bearer ") ? req.headers.authorization.slice(7) : undefined);
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const token = await prisma.partnerAccessToken.findFirst({
    where: {
      tokenHash,
      active: true,
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
  });
  return token;
}

partnerRouter.get("/plots/:id/traceability-pack", async (req, res) => {
  const token = await authenticatePartner(req);
  if (!token) {
    return res.status(401).json({ error: "Invalid partner access token" });
  }

  const plotId = req.params.id;
  if (typeof plotId !== "string") {
    return res.status(400).json({ error: "Invalid plot id" });
  }

  const allowedPlotIds = token.plotIds as string[];
  if (!Array.isArray(allowedPlotIds) || !allowedPlotIds.includes(plotId)) {
    return res.status(403).json({ error: "Plot not authorized for this partner token" });
  }

  const plot = await prisma.treePlot.findUnique({
    where: { id: plotId },
    include: {
      trees: {
        select: {
          id: true,
          tagCode: true,
          species: true,
          status: true,
          plantedAt: true,
          lastMeasuredAt: true,
        },
      },
      investments: {
        include: { investor: { select: { fullName: true, email: true } } },
      },
    },
  });
  if (!plot) {
    return res.status(404).json({ error: "Plot not found" });
  }

  const treeIds = plot.trees.map((tree) => tree.id);
  const [events, inoculations, scans] = await Promise.all([
    prisma.treeEvent.findMany({
      where: { plotId },
      orderBy: { occurredAt: "desc" },
      take: 500,
    }),
    prisma.inoculationEvent.findMany({
      where: { plotId },
      orderBy: { performedAt: "desc" },
    }),
    prisma.plantDoctorScan.findMany({
      where: { treeId: { in: treeIds } },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
  ]);

  return res.json({
    generatedAt: new Date().toISOString(),
    plot: {
      id: plot.id,
      name: plot.name,
      hectares: Number(plot.hectares),
      species: plot.species,
      status: plot.status,
      centerLat: Number(plot.centerLat),
      centerLng: Number(plot.centerLng),
    },
    investors: plot.investments.map((inv) => ({
      fullName: inv.investor.fullName,
      email: inv.investor.email,
      hectaresOwned: Number(inv.hectaresOwned),
    })),
    trees: plot.trees,
    traceability: {
      events: events.map((event) => ({
        id: event.id,
        treeId: event.treeId,
        type: event.eventType,
        payload: event.payloadJson,
        occurredAt: event.occurredAt.toISOString(),
      })),
      inoculations: inoculations.map((event) => ({
        id: event.id,
        treeId: event.treeId,
        performedAt: event.performedAt.toISOString(),
        compoundBatch: event.compoundBatch,
        method: event.method,
        resinPhase: event.resinPhase,
        notes: event.notes,
      })),
      scans: scans.map((scan) => ({
        id: scan.id,
        treeId: scan.treeId,
        speciesCommon: scan.speciesCommon,
        healthScore: scan.healthScore,
        healthStatus: scan.healthStatus,
        labelStatus: scan.labelStatus,
        createdAt: scan.createdAt.toISOString(),
      })),
    },
  });
});

partnerRouter.post("/tokens", async (_req, res) => {
  return res.status(501).json({
    error: "Partner token provisioning is managed by administrators via POST /admin/partner-tokens.",
  });
});
