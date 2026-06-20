import { Router } from "express";
import { prisma } from "../lib/prisma";
import { getInvestorPlotIds } from "../lib/investor";
import { getLatestTreePhotoMap } from "../lib/treePhotos";
import { serializeMapPlot, serializeTree } from "../lib/serialize";
import { requireAuth, requireRole, type AuthedRequest } from "../middleware/auth";

export const treesRouter = Router();

async function getStewardPlotIds(stewardId: string): Promise<string[]> {
  const assignments = await prisma.stewardAssignment.findMany({
    where: { stewardId, active: true },
    select: { plotId: true },
  });
  return assignments.map((assignment) => assignment.plotId);
}

treesRouter.get("/", requireAuth, requireRole("INVESTOR"), async (req: AuthedRequest, res) => {
  const plotIds = await getInvestorPlotIds(req.user!.id);
  if (plotIds.length === 0) {
    return res.json({ trees: [] });
  }

  const trees = await prisma.tree.findMany({
    where: { plotId: { in: plotIds } },
    include: { plot: { select: { name: true } } },
    orderBy: { tagCode: "asc" },
  });

  return res.json({ trees: trees.map(serializeTree) });
});

treesRouter.get("/map", requireAuth, async (req: AuthedRequest, res) => {
  const plotIds =
    req.user!.role === "INVESTOR"
      ? await getInvestorPlotIds(req.user!.id)
      : req.user!.role === "STEWARD"
        ? await getStewardPlotIds(req.user!.id)
        : [];

  if (plotIds.length === 0) {
    return res.json({ trees: [], plots: [] });
  }

  const [trees, plots] = await Promise.all([
    prisma.tree.findMany({
      where: { plotId: { in: plotIds } },
      include: { plot: { select: { name: true } } },
      orderBy: { tagCode: "asc" },
    }),
    prisma.treePlot.findMany({
      where: { id: { in: plotIds } },
    }),
  ]);

  return res.json({
    trees: trees.map(serializeTree),
    plots: plots.map((plot) => {
      const plotTrees = trees.filter((tree) => tree.plotId === plot.id);
      return {
        ...serializeMapPlot(plot),
        hectares: Number(plot.hectares),
        species: plot.species,
        treeCount: plotTrees.length,
        healthyCount: plotTrees.filter((tree) => tree.status === "HEALTHY").length,
        monitoringCount: plotTrees.filter((tree) => tree.status === "MONITORING").length,
        atRiskCount: plotTrees.filter(
          (tree) => tree.status === "AT_RISK" || tree.status === "DEAD",
        ).length,
      };
    }),
  });
});

treesRouter.get("/:id", requireAuth, async (req: AuthedRequest, res) => {
  const treeId = req.params.id;
  if (typeof treeId !== "string") {
    return res.status(400).json({ error: "Invalid tree id" });
  }

  const plotIds =
    req.user!.role === "INVESTOR"
      ? await getInvestorPlotIds(req.user!.id)
      : req.user!.role === "STEWARD"
        ? await getStewardPlotIds(req.user!.id)
        : req.user!.role === "ADMIN"
          ? undefined
          : [];

  const tree = await prisma.tree.findFirst({
    where: {
      id: treeId,
      ...(plotIds ? { plotId: { in: plotIds } } : {}),
    },
    include: {
      plot: { select: { name: true } },
      metricHistory: {
        orderBy: { recordedAt: "desc" },
        take: 12,
      },
    },
  });

  if (!tree) {
    return res.status(404).json({ error: "Tree not found" });
  }

  const photoMap = await getLatestTreePhotoMap([tree.id]);
  const metrics = tree.metricHistory.map((entry) => ({
    recordedAt: entry.recordedAt.toISOString(),
    heightM: entry.heightM != null ? Number(entry.heightM) : null,
    diameterCm: entry.diameterCm != null ? Number(entry.diameterCm) : null,
    soilMoistureLevel: entry.soilMoistureLevel,
    healthScore: entry.healthScore,
  }));

  return res.json({
    tree: {
      ...serializeTree(tree),
      photoUrl: photoMap.get(tree.id) ?? null,
      lastMeasuredAt: tree.lastMeasuredAt?.toISOString() ?? null,
      canopySizeM: tree.canopySizeM != null ? Number(tree.canopySizeM) : null,
    },
    metrics,
  });
});
