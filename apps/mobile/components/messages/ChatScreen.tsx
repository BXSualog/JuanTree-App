import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  View,
  type ListRenderItem,
} from "react-native";
import { useNavigation, useRouter } from "expo-router";
import { colors } from "../../constants/theme";
import { useAuth } from "../../contexts/AuthContext";
import { api } from "../../lib/api";
import { ChatBubble, DateSeparator } from "./ChatBubble";
import { ChatHeader } from "./ChatHeader";
import { ChatKeyboardAvoidingView, MessageComposer } from "./MessageComposer";
import type { ApiChatMessage } from "./types";

type ChatListItem =
  | { type: "date"; id: string; label: string }
  | { type: "message"; id: string; message: ApiChatMessage; showAvatar: boolean };

function buildChatItems(messages: ApiChatMessage[]): ChatListItem[] {
  const items: ChatListItem[] = [];
  let lastDate = "";

  messages.forEach((message, index) => {
    if (message.dateLabel !== lastDate) {
      lastDate = message.dateLabel;
      items.push({ type: "date", id: `date-${message.dateLabel}`, label: message.dateLabel });
    }

    const prev = messages[index - 1];
    const showAvatar = !message.isMine && (!prev || prev.isMine || prev.senderName !== message.senderName);

    items.push({
      type: "message",
      id: message.id,
      message,
      showAvatar,
    });
  });

  return items;
}

interface ChatScreenProps {
  conversationId: string;
}

export function ChatScreen({ conversationId }: ChatScreenProps) {
  const router = useRouter();
  const navigation = useNavigation();
  const { accessToken } = useAuth();
  const listRef = useRef<FlatList<ChatListItem>>(null);

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [contactName, setContactName] = useState("");
  const [plot, setPlot] = useState("");
  const [messages, setMessages] = useState<ApiChatMessage[]>([]);

  const loadMessages = useCallback(async () => {
    if (!accessToken) return;
    const data = await api.getConversationMessages(accessToken, conversationId);
    setContactName(data.conversation.contactName);
    setPlot(data.conversation.plot);
    setMessages(data.messages);
  }, [accessToken, conversationId]);

  useEffect(() => {
    const parent = navigation.getParent();
    parent?.setOptions({
      tabBarStyle: { display: "none" },
    });

    return () => {
      parent?.setOptions({
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 64,
          paddingTop: 4,
          paddingBottom: 10,
        },
      });
    };
  }, [navigation]);

  useEffect(() => {
    if (!accessToken) return;
    loadMessages()
      .catch(() => {
        setMessages([]);
      })
      .finally(() => setLoading(false));
  }, [accessToken, loadMessages]);

  const items = useMemo(() => buildChatItems(messages), [messages]);

  useEffect(() => {
    if (items.length === 0) return;
    const timer = setTimeout(() => listRef.current?.scrollToEnd({ animated: false }), 50);
    return () => clearTimeout(timer);
  }, [items.length, loading]);

  async function handleSend(body: string) {
    if (!accessToken) return;
    setSending(true);
    try {
      const { message } = await api.sendMessage(accessToken, conversationId, body);
      setMessages((current) => [...current, message]);
      requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
    } finally {
      setSending(false);
    }
  }

  const renderItem: ListRenderItem<ChatListItem> = ({ item }) => {
    if (item.type === "date") {
      return <DateSeparator label={item.label} />;
    }
    return <ChatBubble message={item.message} showAvatar={item.showAvatar} />;
  };

  return (
    <View style={styles.safe}>
      <ChatHeader contactName={contactName || "..."} plot={plot || "..."} onBack={() => router.back()} />

      <ChatKeyboardAvoidingView>
        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={items}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          />
        )}

        <MessageComposer
          contactName={contactName || "contact"}
          sending={sending}
          onSend={handleSend}
        />
      </ChatKeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#F7F9F7",
  },
  loadingWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
});
