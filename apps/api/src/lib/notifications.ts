import { prisma } from "./prisma";

export type NotificationPayload = {
  title: string;
  body: string;
  plotId?: string;
  treeId?: string;
  conversationId?: string;
  visitId?: string;
};

export async function createNotification(userId: string, type: string, payload: NotificationPayload) {
  return prisma.notification.create({
    data: {
      userId,
      type,
      payloadJson: payload,
    },
  });
}

export async function notifyPlotInvestors(plotId: string, type: string, payload: NotificationPayload) {
  const investments = await prisma.investment.findMany({
    where: { plotId },
    select: { investorId: true },
  });
  const uniqueInvestorIds = [...new Set(investments.map((inv) => inv.investorId))];
  await Promise.all(uniqueInvestorIds.map((investorId) => createNotification(investorId, type, payload)));
}

export async function notifyConversationRecipient(
  conversation: { investorId: string; stewardId: string },
  senderId: string,
  type: string,
  payload: NotificationPayload,
) {
  const recipientId = senderId === conversation.investorId ? conversation.stewardId : conversation.investorId;
  if (recipientId === senderId) return;
  await createNotification(recipientId, type, payload);
}
