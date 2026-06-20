import { Router } from "express";
import { prisma } from "../lib/prisma";
import { getInvestorPlotIds } from "../lib/investor";
import { formatRelativeTime } from "../lib/serialize";
import { requireAuth, requireRole, type AuthedRequest } from "../middleware/auth";

export const plotsRouter = Router();

plotsRouter.get(
  "/:id/reports",
  requireAuth,
  requireRole("INVESTOR"),
  async (req: AuthedRequest, res) => {
    const plotId = req.params.id;
    if (typeof plotId !== "string") {
      return res.status(400).json({ error: "Invalid plot id" });
    }

    const plotIds = await getInvestorPlotIds(req.user!.id);
    if (!plotIds.includes(plotId)) {
      return res.status(403).json({ error: "You do not have access to this plot." });
    }

    const plot = await prisma.treePlot.findUnique({
      where: { id: plotId },
      select: { id: true, name: true, species: true },
    });
    if (!plot) {
      return res.status(404).json({ error: "Plot not found" });
    }

  const plotTreeIds = (
    await prisma.tree.findMany({ where: { plotId }, select: { id: true } })
  ).map((tree) => tree.id);

  const [visits, scans, inoculations] = await Promise.all([
    prisma.fieldVisit.findMany({
      where: { plotId },
      include: {
        steward: { select: { fullName: true } },
        tree: { select: { tagCode: true } },
        photos: { select: { storageUrl: true }, take: 1 },
      },
      orderBy: { visitedAt: "desc" },
      take: 20,
    }),
    plotTreeIds.length
      ? prisma.plantDoctorScan.findMany({
          where: { treeId: { in: plotTreeIds } },
          orderBy: { createdAt: "desc" },
          take: 20,
        })
      : Promise.resolve([]),
    prisma.inoculationEvent.findMany({
        where: { plotId },
        include: {
          steward: { select: { fullName: true } },
          tree: { select: { tagCode: true } },
        },
        orderBy: { performedAt: "desc" },
        take: 20,
      }),
  ]);

  const reports = [
    ...visits.map((visit) => ({
        id: visit.id,
        type: "FIELD_VISIT" as const,
        title: visit.tree
          ? `${visit.steward.fullName} measured ${visit.tree.tagCode}`
          : `${visit.steward.fullName} visited ${plot.name}`,
        detail: visit.notes ?? "Field visit logged",
        time: formatRelativeTime(visit.visitedAt),
        occurredAt: visit.visitedAt.toISOString(),
        photoUrl: visit.photos[0]?.storageUrl ?? null,
      })),
      ...scans.map((scan) => ({
        id: scan.id,
        type: "SCAN" as const,
        title: `Dr Juan scan — ${scan.speciesCommon}`,
        detail: `Health score ${scan.healthScore}/100 (${scan.healthStatus})`,
        time: formatRelativeTime(scan.createdAt),
        occurredAt: scan.createdAt.toISOString(),
        photoUrl: scan.foliagePhotoUrl,
      })),
      ...inoculations.map((event) => ({
        id: event.id,
        type: "INOCULATION" as const,
        title: `${event.steward.fullName} inoculated ${event.tree.tagCode}`,
        detail: event.notes ?? event.method ?? "Inoculation recorded",
        time: formatRelativeTime(event.performedAt),
        occurredAt: event.performedAt.toISOString(),
        photoUrl: Array.isArray(event.photoUrls) ? (event.photoUrls as string[])[0] ?? null : null,
      })),
    ].sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime());

    return res.json({ plot, reports });
  },
);
