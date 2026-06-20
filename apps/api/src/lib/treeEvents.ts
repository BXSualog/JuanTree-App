import type { Prisma, TreeEventType } from "@prisma/client";
import { prisma } from "./prisma";

export async function recordTreeEvent(input: {
  treeId: string;
  plotId: string;
  actorId?: string;
  eventType: TreeEventType;
  payload: Record<string, unknown>;
  occurredAt?: Date;
}) {
  return prisma.treeEvent.create({
    data: {
      treeId: input.treeId,
      plotId: input.plotId,
      actorId: input.actorId,
      eventType: input.eventType,
      payloadJson: input.payload as Prisma.InputJsonValue,
      occurredAt: input.occurredAt ?? new Date(),
    },
  });
}
