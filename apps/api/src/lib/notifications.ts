import {
  DEFAULT_NOTIFICATION_PREFS,
  type NotificationPrefs,
} from "@aquillarai/shared";
import { prisma } from "./prisma";

export type NotificationPayload = {
  title: string;
  body: string;
  plotId?: string;
  treeId?: string;
  conversationId?: string;
  visitId?: string;
};

function parsePrefs(raw: unknown): NotificationPrefs {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_NOTIFICATION_PREFS };
  const prefs = raw as Partial<NotificationPrefs>;
  return {
    messages: prefs.messages ?? DEFAULT_NOTIFICATION_PREFS.messages,
    fieldVisits: prefs.fieldVisits ?? DEFAULT_NOTIFICATION_PREFS.fieldVisits,
    healthAlerts: prefs.healthAlerts ?? DEFAULT_NOTIFICATION_PREFS.healthAlerts,
    pushEnabled: prefs.pushEnabled ?? DEFAULT_NOTIFICATION_PREFS.pushEnabled,
  };
}

function allowsType(prefs: NotificationPrefs, type: string): boolean {
  if (type.includes("MESSAGE") || type.includes("CONVERSATION")) return prefs.messages;
  if (type.includes("VISIT") || type.includes("FIELD")) return prefs.fieldVisits;
  if (type.includes("HEALTH") || type.includes("RISK") || type.includes("ALERT")) {
    return prefs.healthAlerts;
  }
  return true;
}

async function sendExpoPush(
  tokens: string[],
  payload: NotificationPayload,
  notificationId: string,
) {
  if (tokens.length === 0) return;

  const messages = tokens.map((to) => ({
    to,
    sound: "default" as const,
    title: payload.title,
    body: payload.body,
    data: {
      notificationId,
      plotId: payload.plotId,
      treeId: payload.treeId,
      conversationId: payload.conversationId,
      visitId: payload.visitId,
    },
  }));

  try {
    await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-Encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(messages),
    });
  } catch {
    // Push delivery is best-effort; in-app notification already persisted.
  }
}

export async function createNotification(userId: string, type: string, payload: NotificationPayload) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { notificationPrefsJson: true },
  });
  const prefs = parsePrefs(user?.notificationPrefsJson);
  if (!allowsType(prefs, type)) {
    return null;
  }

  const notification = await prisma.notification.create({
    data: {
      userId,
      type,
      payloadJson: payload,
    },
  });

  if (prefs.pushEnabled) {
    const devices = await prisma.devicePushToken.findMany({
      where: { userId },
      select: { token: true },
    });
    await sendExpoPush(
      devices.map((d) => d.token),
      payload,
      notification.id,
    );
  }

  return notification;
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
