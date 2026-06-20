import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../constants/theme";
import type { ApiChatMessage } from "./types";

export function DateSeparator({ label }: { label: string }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.pill}>
        <Text style={styles.text}>{label}</Text>
      </View>
    </View>
  );
}

interface ChatBubbleProps {
  message: ApiChatMessage;
  showAvatar: boolean;
}

export function ChatBubble({ message, showAvatar }: ChatBubbleProps) {
  if (message.isMine) {
    return (
      <View style={styles.outgoingWrap}>
        <View style={styles.outgoingBubble}>
          <Text style={styles.outgoingText}>{message.body}</Text>
        </View>
        <View style={styles.outgoingMeta}>
          <Text style={styles.time}>{message.time}</Text>
          {message.isRead ? (
            <Ionicons name="checkmark-done" size={14} color={colors.primaryLight} />
          ) : (
            <Ionicons name="checkmark" size={14} color={colors.textMuted} />
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.incomingRow}>
      {showAvatar ? (
        <View style={styles.incomingAvatar}>
          <Text style={styles.incomingAvatarText}>{message.senderName.charAt(0)}</Text>
        </View>
      ) : (
        <View style={styles.avatarSpacer} />
      )}
      <View style={styles.incomingWrap}>
        <View style={styles.incomingBubble}>
          <Text style={styles.incomingText}>{message.body}</Text>
        </View>
        <Text style={styles.incomingTime}>{message.time}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    marginVertical: 16,
  },
  pill: {
    backgroundColor: "#ECEFEA",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  text: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.textMuted,
  },
  incomingRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    marginBottom: 14,
    paddingRight: 48,
  },
  incomingAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  incomingAvatarText: {
    fontSize: 12,
    fontWeight: "800",
    color: colors.primaryDark,
  },
  avatarSpacer: {
    width: 32,
  },
  incomingWrap: {
    flex: 1,
  },
  incomingBubble: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    backgroundColor: "#ECEFEA",
    borderRadius: 20,
    borderBottomLeftRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  incomingText: {
    fontSize: 15,
    lineHeight: 21,
    color: colors.text,
  },
  incomingTime: {
    marginTop: 4,
    marginLeft: 4,
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: "600",
  },
  outgoingWrap: {
    alignItems: "flex-end",
    marginBottom: 14,
    paddingLeft: 64,
  },
  outgoingBubble: {
    maxWidth: "100%",
    backgroundColor: colors.primary,
    borderRadius: 20,
    borderBottomRightRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  outgoingText: {
    fontSize: 15,
    lineHeight: 21,
    color: "#fff",
  },
  outgoingMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
    marginRight: 4,
  },
  time: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: "600",
  },
});
