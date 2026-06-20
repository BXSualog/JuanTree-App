import { Router } from "express";
import { prisma } from "../lib/prisma";
import { getInvestorPlotIds } from "../lib/investor";
import { formatRelativeTime } from "../lib/serialize";
import { requireAuth, requireRole, type AuthedRequest } from "../middleware/auth";

export const activityRouter = Router();

activityRouter.get("/", requireAuth, requireRole("INVESTOR"), async (req: AuthedRequest, res) => {
  const plotIds = await getInvestorPlotIds(req.user!.id);
  if (plotIds.length === 0) {
    return res.json({ activity: [] });
  }

  const visits = await prisma.fieldVisit.findMany({
    where: { plotId: { in: plotIds } },
    include: {
      steward: { select: { fullName: true } },
      plot: { select: { name: true } },
      tree: { select: { tagCode: true } },
    },
    orderBy: { visitedAt: "desc" },
    take: 10,
  });

  return res.json({
    activity: visits.map((visit) => {
      const treeLabel = visit.tree?.tagCode ?? "plot trees";
      const title = visit.tree
        ? `${visit.steward.fullName} measured ${treeLabel}`
        : `${visit.steward.fullName} visited ${visit.plot.name}`;

      return {
        id: visit.id,
        icon: visit.tree ? "trending-up-outline" : "person-add-outline",
        title,
        time: formatRelativeTime(visit.visitedAt),
        detail: visit.notes ?? `Checked trees in ${visit.plot.name}`,
      };
    }),
  });
});
