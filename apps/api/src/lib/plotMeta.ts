import { prisma } from "./prisma";

export type PlotInvestor = {
  id: string;
  fullName: string;
  email: string;
  hectaresOwned: number;
};

export type PlotSteward = {
  id: string;
  fullName: string;
  email: string;
};

export async function getPlotInvestorsMap(plotIds: string[]) {
  if (plotIds.length === 0) return new Map<string, PlotInvestor[]>();

  const investments = await prisma.investment.findMany({
    where: { plotId: { in: plotIds } },
    include: {
      investor: { select: { id: true, fullName: true, email: true } },
    },
    orderBy: { investedAt: "desc" },
  });

  const map = new Map<string, PlotInvestor[]>();
  for (const inv of investments) {
    const list = map.get(inv.plotId) ?? [];
    list.push({
      id: inv.investor.id,
      fullName: inv.investor.fullName,
      email: inv.investor.email,
      hectaresOwned: Number(inv.hectaresOwned),
    });
    map.set(inv.plotId, list);
  }
  return map;
}

export async function getPlotStewardsMap(plotIds: string[]) {
  if (plotIds.length === 0) return new Map<string, PlotSteward[]>();

  const assignments = await prisma.stewardAssignment.findMany({
    where: { plotId: { in: plotIds }, active: true },
    include: {
      steward: { select: { id: true, fullName: true, email: true } },
    },
  });

  const map = new Map<string, PlotSteward[]>();
  for (const a of assignments) {
    const list = map.get(a.plotId) ?? [];
    list.push({
      id: a.steward.id,
      fullName: a.steward.fullName,
      email: a.steward.email,
    });
    map.set(a.plotId, list);
  }
  return map;
}

export function plotHealthColor(healthy: number, monitoring: number, atRisk: number) {
  if (atRisk > 0) return "#E63946";
  if (monitoring > 0) return "#F4A261";
  return "#52B788";
}
