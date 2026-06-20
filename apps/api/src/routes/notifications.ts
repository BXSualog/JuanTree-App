import { Router } from "express";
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
