import type { ApiMessageThread } from "../../lib/api";

export type { ApiChatConversation, ApiChatMessage, ApiMessageThread } from "../../lib/api";

export type PlotHealthBadge = ApiMessageThread["plotStatus"];

export type MessageFilter = "all" | "unread" | "active";
