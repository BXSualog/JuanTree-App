import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole, type AuthedRequest } from "../middleware/auth";

export const investmentsRouter = Router();

investmentsRouter.get(
  "/me",
  requireAuth,
  requireRole("INVESTOR"),
  async (req: AuthedRequest, res) => {
    const investments = await prisma.investment.findMany({
      where: { investorId: req.user!.id },
      include: {
        plot: {
          include: {
            trees: { select: { id: true, status: true } },
          },
        },
      },
    });

    const treeIds = investments.flatMap((inv) => inv.plot.trees.map((t) => t.id));
    const totalTrees = treeIds.length;
    const healthyCount = investments.reduce(
      (acc, inv) => acc + inv.plot.trees.filter((t) => t.status === "HEALTHY").length,
      0,
    );
    const atRiskCount = investments.reduce(
      (acc, inv) =>
        acc + inv.plot.trees.filter((t) => t.status === "AT_RISK" || t.status === "MONITORING").length,
      0,
    );
    const totalHectares = investments.reduce(
      (acc, inv) => acc + Number(inv.hectaresOwned),
      0,
    );

    return res.json({
      summary: {
        totalTrees,
        totalHectares,
        healthyCount,
        atRiskCount,
        plotCount: investments.length,
        healthPercent: totalTrees > 0 ? Math.round((healthyCount / totalTrees) * 100) : 0,
      },
      investments: investments.map((inv) => ({
        id: inv.id,
        hectaresOwned: Number(inv.hectaresOwned),
        investedAt: inv.investedAt,
        plot: {
          id: inv.plot.id,
          name: inv.plot.name,
          species: inv.plot.species,
          hectares: Number(inv.plot.hectares),
          treeCount: inv.plot.trees.length,
        },
      })),
    });
  },
);
