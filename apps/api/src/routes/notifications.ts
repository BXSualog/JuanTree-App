import { Router } from "express";
import {
  DEFAULT_NOTIFICATION_PREFS,
  formatZodError,
  notificationPrefsSchema,
  registerDeviceTokenSchema,
  type NotificationPrefs,
} from "@aquillarai/shared";
import { prisma } from "../lib/prisma";
import { formatRelativeTime } from "../lib/serialize";
import { requireAuth, type AuthedRequest } from "../middleware/auth";

export const notificationsRouter = Router();

function serializeNotification(notification: {
  id: string;
  type: string;
  payloadJson: unknown;
  readAt: Date | null;
  createdAt: Date;
}) {
  const payload = (notification.payloadJson ?? {}) as Record<string, string>;
  return {
    id: notification.id,
    type: notification.type,
    title: payload.title ?? "Notification",
    body: payload.body ?? "",
    time: formatRelativeTime(notification.createdAt),
    unread: notification.readAt == null,
  };
}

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

notificationsRouter.get("/", requireAuth, async (req: AuthedRequest, res) => {
  const notifications = await prisma.notification.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return res.json({
    notifications: notifications.map(serializeNotification),
    unreadCount: notifications.filter((n) => n.readAt == null).length,
  });
});

notificationsRouter.get("/preferences", requireAuth, async (req: AuthedRequest, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: { notificationPrefsJson: true },
  });
  return res.json({ preferences: parsePrefs(user?.notificationPrefsJson) });
});

notificationsRouter.patch("/preferences", requireAuth, async (req: AuthedRequest, res) => {
  const parsed = notificationPrefsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }

  await prisma.user.update({
    where: { id: req.user!.id },
    data: { notificationPrefsJson: parsed.data },
  });

  return res.json({ preferences: parsed.data });
});

notificationsRouter.post("/device-token", requireAuth, async (req: AuthedRequest, res) => {
  const parsed = registerDeviceTokenSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatZodError(parsed.error) });
  }

  const { token, platform } = parsed.data;
  await prisma.devicePushToken.upsert({
    where: {
      userId_token: {
        userId: req.user!.id,
        token,
      },
    },
    create: {
      userId: req.user!.id,
      token,
      platform,
    },
    update: { platform },
  });

  return res.json({ ok: true });
});

notificationsRouter.delete("/device-token", requireAuth, async (req: AuthedRequest, res) => {
  const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
  if (!token) {
    return res.status(400).json({ error: "token is required" });
  }

  await prisma.devicePushToken.deleteMany({
    where: { userId: req.user!.id, token },
  });

  return res.json({ ok: true });
});

notificationsRouter.patch("/read-all", requireAuth, async (req: AuthedRequest, res) => {
  await prisma.notification.updateMany({
    where: { userId: req.user!.id, readAt: null },
    data: { readAt: new Date() },
  });
  return res.json({ ok: true });
});

notificationsRouter.patch("/:id/read", requireAuth, async (req: AuthedRequest, res) => {
  const id = req.params.id;
  if (typeof id !== "string") {
    return res.status(400).json({ error: "Invalid notification id" });
  }

  const notification = await prisma.notification.findFirst({
    where: { id, userId: req.user!.id },
  });
  if (!notification) {
    return res.status(404).json({ error: "Notification not found" });
  }

  await prisma.notification.update({
    where: { id },
    data: { readAt: new Date() },
  });

  return res.json({ ok: true });
});
