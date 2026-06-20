import { Router } from "express";
import { prisma } from "../lib/prisma";
import {
  formatChatDateLabel,
  formatChatTime,
  formatThreadTime,
  getPlotHealthBadge,
} from "../lib/messages";
import { notifyConversationRecipient } from "../lib/notifications";
import { getInvestorPlotIds } from "../lib/investor";
import { stewardDisplayName } from "../lib/serialize";
import { requireAuth, requireRole, type AuthedRequest } from "../middleware/auth";

export const conversationsRouter = Router();

async function serializeThread(
  conversation: {
    id: string;
    plotId: string | null;
    lastMessageAt: Date;
    steward: { fullName: string };
    investor: { fullName: string };
    plot: {
      name: string;
      status: string;
      trees: { status: import("@prisma/client").TreeStatus }[];
    } | null;
    messages: { body: string; createdAt: Date }[];
  },
  viewerId: string,
  viewerRole: "INVESTOR" | "STEWARD",
) {
  const latest = conversation.messages[0];
  const unreadCount = await prisma.message.count({
    where: {
      conversationId: conversation.id,
      senderId: { not: viewerId },
      readAt: null,
    },
  });

  return {
    id: conversation.id,
    name: viewerRole === "INVESTOR" ? stewardDisplayName(conversation.steward) : conversation.investor.fullName,
    plot: conversation.plot?.name ?? "General",
    plotId: conversation.plotId,
    preview: latest?.body ?? "No messages yet",
    time: formatThreadTime(latest?.createdAt ?? conversation.lastMessageAt),
    unreadCount,
    plotStatus: getPlotHealthBadge(conversation.plot?.trees.map((tree) => tree.status) ?? []),
    plotActive: conversation.plot?.status === "ACTIVE",
  };
}

const threadInclude = {
  steward: { select: { fullName: true } },
  investor: { select: { fullName: true } },
  plot: {
    select: {
      name: true,
      status: true,
      trees: { select: { status: true } },
    },
  },
  messages: {
    orderBy: { createdAt: "desc" as const },
    take: 1,
  },
};

conversationsRouter.get("/", requireAuth, requireRole("INVESTOR"), async (req: AuthedRequest, res) => {
  const conversations = await prisma.conversation.findMany({
    where: { investorId: req.user!.id },
    include: threadInclude,
    orderBy: { lastMessageAt: "desc" },
  });

  const threads = await Promise.all(
    conversations.map((conversation) => serializeThread(conversation, req.user!.id, "INVESTOR")),
  );

  return res.json({ threads });
});

conversationsRouter.post("/", requireAuth, requireRole("INVESTOR"), async (req: AuthedRequest, res) => {
  const plotId = typeof req.body?.plotId === "string" ? req.body.plotId.trim() : "";
  if (!plotId) {
    return res.status(400).json({ error: "plotId is required" });
  }

  const plotIds = await getInvestorPlotIds(req.user!.id);
  if (!plotIds.includes(plotId)) {
    return res.status(403).json({ error: "You do not have access to this plot." });
  }

  const assignment = await prisma.stewardAssignment.findFirst({
    where: { plotId, active: true },
    select: { stewardId: true },
  });
  if (!assignment) {
    return res.status(404).json({ error: "No steward assigned to this plot." });
  }

  const existing = await prisma.conversation.findFirst({
    where: { investorId: req.user!.id, stewardId: assignment.stewardId, plotId },
  });
  if (existing) {
    return res.json({ conversationId: existing.id, created: false });
  }

  const conversation = await prisma.conversation.create({
    data: {
      investorId: req.user!.id,
      stewardId: assignment.stewardId,
      plotId,
      lastMessageAt: new Date(),
    },
  });

  return res.status(201).json({ conversationId: conversation.id, created: true });
});

conversationsRouter.get(
  "/steward",
  requireAuth,
  requireRole("STEWARD"),
  async (req: AuthedRequest, res) => {
    const conversations = await prisma.conversation.findMany({
      where: { stewardId: req.user!.id },
      include: threadInclude,
      orderBy: { lastMessageAt: "desc" },
    });

    const threads = await Promise.all(
      conversations.map((conversation) => serializeThread(conversation, req.user!.id, "STEWARD")),
    );

    return res.json({ threads });
  },
);

conversationsRouter.post(
  "/steward/start",
  requireAuth,
  requireRole("STEWARD"),
  async (req: AuthedRequest, res) => {
    const plotId = typeof req.body?.plotId === "string" ? req.body.plotId.trim() : "";
    if (!plotId) {
      return res.status(400).json({ error: "plotId is required" });
    }

    const assignment = await prisma.stewardAssignment.findFirst({
      where: { stewardId: req.user!.id, plotId, active: true },
    });
    if (!assignment) {
      return res.status(403).json({ error: "You are not assigned to this plot." });
    }

    const investment = await prisma.investment.findFirst({
      where: { plotId },
      select: { investorId: true },
    });
    if (!investment) {
      return res.status(404).json({ error: "No investor found for this plot." });
    }

    const existing = await prisma.conversation.findFirst({
      where: { stewardId: req.user!.id, investorId: investment.investorId, plotId },
    });
    if (existing) {
      return res.json({ conversationId: existing.id, created: false });
    }

    const conversation = await prisma.conversation.create({
      data: {
        stewardId: req.user!.id,
        investorId: investment.investorId,
        plotId,
        lastMessageAt: new Date(),
      },
    });

    return res.status(201).json({ conversationId: conversation.id, created: true });
  },
);

async function getAccessibleConversation(conversationId: string, userId: string) {
  return prisma.conversation.findFirst({
    where: {
      id: conversationId,
      OR: [{ investorId: userId }, { stewardId: userId }],
    },
    include: {
      steward: { select: { id: true, fullName: true } },
      investor: { select: { id: true, fullName: true } },
      plot: { select: { name: true } },
    },
  });
}

conversationsRouter.get("/:id/messages", requireAuth, async (req: AuthedRequest, res) => {
  const conversationId = req.params.id;
  if (typeof conversationId !== "string") {
    return res.status(400).json({ error: "Invalid conversation id" });
  }

  const conversation = await getAccessibleConversation(conversationId, req.user!.id);
  if (!conversation) {
    return res.status(404).json({ error: "Conversation not found" });
  }

  const messages = await prisma.message.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: "asc" },
    include: { sender: { select: { id: true, fullName: true } } },
  });

  await prisma.message.updateMany({
    where: {
      conversationId: conversation.id,
      senderId: { not: req.user!.id },
      readAt: null,
    },
    data: { readAt: new Date() },
  });

  const contactName =
    req.user!.role === "INVESTOR" ? conversation.steward.fullName : conversation.investor.fullName;

  return res.json({
    conversation: {
      id: conversation.id,
      plot: conversation.plot?.name ?? "General",
      contactName,
    },
    messages: messages.map((message) => ({
      id: message.id,
      body: message.body,
      attachmentUrl: message.attachmentUrl,
      createdAt: message.createdAt.toISOString(),
      time: formatChatTime(message.createdAt),
      dateLabel: formatChatDateLabel(message.createdAt),
      isMine: message.senderId === req.user!.id,
      isRead: message.readAt != null || message.senderId === req.user!.id,
      senderName: message.sender.fullName,
    })),
  });
});

conversationsRouter.post("/:id/messages", requireAuth, async (req: AuthedRequest, res) => {
  const conversationId = req.params.id;
  if (typeof conversationId !== "string") {
    return res.status(400).json({ error: "Invalid conversation id" });
  }

  const body = typeof req.body?.body === "string" ? req.body.body.trim() : "";
  if (!body) {
    return res.status(400).json({ error: "Message body is required" });
  }

  const conversation = await getAccessibleConversation(conversationId, req.user!.id);
  if (!conversation) {
    return res.status(404).json({ error: "Conversation not found" });
  }

  const message = await prisma.message.create({
    data: {
      conversationId: conversation.id,
      senderId: req.user!.id,
      body,
    },
    include: { sender: { select: { id: true, fullName: true } } },
  });

  await prisma.conversation.update({
    where: { id: conversation.id },
    data: { lastMessageAt: new Date() },
  });

  await notifyConversationRecipient(conversation, req.user!.id, "NEW_MESSAGE", {
    title: `New message from ${message.sender.fullName}`,
    body,
    plotId: conversation.plotId ?? undefined,
    conversationId: conversation.id,
  });

  return res.status(201).json({
    message: {
      id: message.id,
      body: message.body,
      attachmentUrl: message.attachmentUrl,
      createdAt: message.createdAt.toISOString(),
      time: formatChatTime(message.createdAt),
      dateLabel: formatChatDateLabel(message.createdAt),
      isMine: true,
      isRead: true,
      senderName: message.sender.fullName,
    },
  });
});
