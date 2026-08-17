import { Router } from "express";
import { formatZodError, investorCreateInvestmentSchema } from "@aquillarai/shared";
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

investmentsRouter.post(
  "/",
  requireAuth,
  requireRole("INVESTOR"),
  async (req: AuthedRequest, res) => {
    const parsed = investorCreateInvestmentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error) });
    }

    const investorId = req.user!.id;
    const { plotId, hectaresOwned } = parsed.data;

    const plot = await prisma.treePlot.findUnique({ where: { id: plotId } });
    if (!plot) {
      return res.status(404).json({ error: "Plot not found" });
    }
    if (plot.status !== "ACTIVE" && plot.status !== "PLANTING") {
      return res.status(400).json({ error: "This plot is not open for investment" });
    }

    const existingInvestment = await prisma.investment.findFirst({
      where: { investorId, plotId },
    });
    if (existingInvestment) {
      return res.status(409).json({ error: "You already have an investment in this plot" });
    }

    const allocated = await prisma.investment.aggregate({
      where: { plotId },
      _sum: { hectaresOwned: true },
    });
    const allocatedHectares = Number(allocated._sum.hectaresOwned ?? 0);
    const plotHectares = Number(plot.hectares);
    const remaining = plotHectares - allocatedHectares;
    if (hectaresOwned > remaining) {
      return res.status(400).json({
        error: `Investment exceeds plot capacity. ${remaining.toFixed(4)} ha remaining.`,
      });
    }

    const investment = await prisma.investment.create({
      data: {
        investorId,
        plotId,
        hectaresOwned,
      },
      include: {
        plot: {
          include: {
            trees: { select: { id: true } },
          },
        },
      },
    });

    return res.status(201).json({
      investment: {
        id: investment.id,
        hectaresOwned: Number(investment.hectaresOwned),
        investedAt: investment.investedAt.toISOString(),
        plot: {
          id: investment.plot.id,
          name: investment.plot.name,
          species: investment.plot.species,
          hectares: Number(investment.plot.hectares),
          treeCount: investment.plot.trees.length,
        },
      },
    });
  },
);
