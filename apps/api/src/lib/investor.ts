import { prisma } from "./prisma";

export async function getInvestorPlotIds(investorId: string): Promise<string[]> {
  const investments = await prisma.investment.findMany({
    where: { investorId },
    select: { plotId: true },
  });
  return investments.map((investment) => investment.plotId);
}
