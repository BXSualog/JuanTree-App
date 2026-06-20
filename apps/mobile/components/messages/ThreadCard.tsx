import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { shadows } from "../../constants/shadows";
import { colors, radii } from "../../constants/theme";
import { PlotStatusBadge } from "./PlotStatusBadge";
import type { ApiMessageThread, PlotHealthBadge } from "./types";

interface ThreadCardProps {
  thread: ApiMessageThread;
  onPress: () => void;
}

const STATUS_ACCENT: Record<PlotHealthBadge, string> = {
  HEALTHY: colors.healthy,
  MONITORING: colors.monitoring,
  ACTION_NEEDED: colors.atRisk,
};

export function ThreadCard({ thread, onPress }: ThreadCardProps) {
  const accent = STATUS_ACCENT[thread.plotStatus] ?? colors.healthy;
  const hasUnread = thread.unreadCount > 0;

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={onPress}
    >
      <View style={[styles.accentBar, { backgroundColor: accent }]} />

      <View style={styles.inner}>
        <View style={styles.avatarWrap}>
          <View style={[styles.avatarRing, { borderColor: accent }]}>
            {thread.photoUrl ? (
              <Image source={{ uri: thread.photoUrl }} style={styles.avatarImg} />
            ) : (
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{thread.name.charAt(0)}</Text>
              </View>
            )}
          </View>
          {/* Online / offline indicator */}
          <View
            style={[
              styles.onlineDot,
              { backgroundColor: thread.isOnline ? "#22C55E" : "#9CA3AF" },
            ]}
          />
        </View>

        <View style={styles.body}>
          <View style={styles.topRow}>
            <Text style={styles.plot} numberOfLines={1}>
              {thread.plot}
            </Text>
            <Text style={[styles.time, hasUnread && styles.timeUnread]}>{thread.time}</Text>
          </View>

          <View style={styles.nameRow}>
            <Ionicons name="person-circle-outline" size={14} color={colors.primaryLight} />
            <Text style={styles.name} numberOfLines={1}>
              {thread.name}
            </Text>
          </View>

          <Text
            style={[styles.preview, hasUnread && styles.previewUnread]}
            numberOfLines={1}
          >
            {thread.preview}
          </Text>

          <View style={styles.bottomRow}>
            <PlotStatusBadge status={thread.plotStatus} />
            {hasUnread ? (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadText}>
                  {thread.unreadCount > 9 ? "9+" : thread.unreadCount}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    marginBottom: 14,
    overflow: "hidden",
    ...shadows.card,
  },
  cardPressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  accentBar: { width: 5 },
  inner: {
    flex: 1,
    flexDirection: "row",
    gap: 14,
    padding: 16,
  },
  avatarWrap: {
    alignSelf: "flex-start",
    position: "relative",
  },
  avatarRing: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarImg: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: "800",
    color: colors.primaryDark,
  },
  onlineDot: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2.5,
    borderColor: colors.surface,
  },
  body: {
    flex: 1,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  plot: {
    flex: 1,
    fontSize: 17,
    fontWeight: "800",
    color: colors.text,
  },
  time: {
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: "600",
  },
  timeUnread: {
    color: colors.primary,
    fontWeight: "800",
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  name: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.primaryLight,
  },
  preview: {
    marginTop: 6,
    fontSize: 14,
    color: colors.textMuted,
    lineHeight: 20,
  },
  previewUnread: {
    color: colors.text,
    fontWeight: "600",
  },
  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  unreadBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
    marginTop: 10,
  },
  unreadText: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.surface,
  },
});
