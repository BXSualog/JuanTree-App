import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import * as SecureStore from "expo-secure-store";
import {
  Animated,
  Dimensions,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps, ReactNode } from "react";
import { shadows } from "../constants/shadows";
import { colors, radii } from "../constants/theme";
import { useAuth } from "../contexts/AuthContext";
import { api, type ApiNotification } from "../lib/api";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

export type NotificationType = "TREE_ALERT" | "TREE_HEALTH" | "STEWARD_VISIT" | "WEATHER" | "MILESTONE";

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  time: string;
  unread: boolean;
}

const TYPE_THEME: Record<
  NotificationType,
  { icon: IoniconName; color: string; tint: string }
> = {
  TREE_ALERT:    { icon: "warning",           color: "#DC2626", tint: "#FDECEC" },
  TREE_HEALTH:   { icon: "leaf",              color: "#2D6A4F", tint: "#E3F5EB" },
  STEWARD_VISIT: { icon: "person",            color: "#1D4ED8", tint: "#E8EFFD" },
  WEATHER:       { icon: "rainy",             color: "#B45309", tint: "#FBF0CE" },
  MILESTONE:     { icon: "trophy",            color: "#7C3AED", tint: "#F1EAFD" },
};

// Placeholder feed — swap with API data when the notifications endpoint exists.
const MOCK_NOTIFICATIONS: AppNotification[] = [
  {
    id: "n1",
    type: "TREE_ALERT",
    title: "Tree JT-0014 needs attention",
    body: "Soil moisture dropped below the critical threshold in Laguna Plot A.",
    time: "10m ago",
    unread: true,
  },
  {
    id: "n2",
    type: "STEWARD_VISIT",
    title: "Steward visit completed",
    body: "Maria finished the scheduled check on 3 of your trees.",
    time: "2h ago",
    unread: true,
  },
  {
    id: "n3",
    type: "WEATHER",
    title: "Heavy rain expected",
    body: "Laguna area forecast shows heavy rainfall over the next 48 hours.",
    time: "5h ago",
    unread: false,
  },
  {
    id: "n4",
    type: "TREE_HEALTH",
    title: "JT-0012 passed health check",
    body: "Your Narra tree is growing well — height is now 4.2 m.",
    time: "1d ago",
    unread: false,
  },
  {
    id: "n5",
    type: "MILESTONE",
    title: "Portfolio milestone",
    body: "Your trees have absorbed an estimated 66 kg of CO₂ this year. Keep growing!",
    time: "2d ago",
    unread: false,
  },
];

const SHEET_MAX_HEIGHT = Math.min(Dimensions.get("window").height * 0.72, 600);

interface NotificationSheetProps {
  visible: boolean;
  onClose: () => void;
}

interface NotificationsContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  markAllRead: () => void;
  markRead: (id: string) => void;
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

/** Wrap the tab layout (or app root) with this provider so all screens share one notification state. */
export function NotificationsProvider({ children }: { children: ReactNode }) {
  const value = useNotificationsState();
  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  );
}

const STORE_KEY = "notif_read_ids";

/** Persist a set of read IDs to SecureStore. Fire-and-forget — never throws. */
async function persistReadIds(ids: Set<string>) {
  try {
    await SecureStore.setItemAsync(STORE_KEY, JSON.stringify([...ids]));
  } catch {
    // Storage unavailable (e.g. web) — silently skip.
  }
}

/** Internal hook that owns the notification state. */
function useNotificationsState(): NotificationsContextValue {
  const { accessToken } = useAuth();
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [remoteNotifications, setRemoteNotifications] = useState<AppNotification[] | null>(null);

  // Hydrate read IDs from storage on first mount.
  useEffect(() => {
    SecureStore.getItemAsync(STORE_KEY)
      .then((raw) => {
        if (!raw) return;
        const ids: string[] = JSON.parse(raw);
        setReadIds(new Set(ids));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!accessToken) {
      setRemoteNotifications(null);
      return;
    }
    let active = true;
    api
      .getNotifications(accessToken)
      .then((data) => {
        if (!active) return;
        setRemoteNotifications(
          data.notifications.map((n: ApiNotification) => ({
            id: n.id,
            type: (n.type as NotificationType) || "TREE_HEALTH",
            title: n.title,
            body: n.body,
            time: n.time,
            unread: n.unread,
          })),
        );
      })
      .catch(() => {
        if (active) setRemoteNotifications(null);
      });
    return () => {
      active = false;
    };
  }, [accessToken]);

  const source = remoteNotifications ?? MOCK_NOTIFICATIONS;

  const notifications = source.map((n) => ({
    ...n,
    unread: remoteNotifications ? n.unread : !readIds.has(n.id),
  }));

  const unreadCount = notifications.filter((n) => n.unread).length;

  const markAllRead = useCallback(() => {
    if (accessToken && remoteNotifications) {
      api.markAllNotificationsRead(accessToken).catch(() => undefined);
      setRemoteNotifications((current) =>
        current ? current.map((n) => ({ ...n, unread: false })) : current,
      );
      return;
    }
    const all = new Set(source.map((n) => n.id));
    setReadIds(all);
    persistReadIds(all);
  }, [accessToken, remoteNotifications, source]);

  const markRead = useCallback(
    (id: string) => {
      if (accessToken && remoteNotifications) {
        api.markNotificationRead(accessToken, id).catch(() => undefined);
        setRemoteNotifications((current) =>
          current ? current.map((n) => (n.id === id ? { ...n, unread: false } : n)) : current,
        );
        return;
      }
      setReadIds((prev) => {
        const next = new Set(prev);
        next.add(id);
        persistReadIds(next);
        return next;
      });
    },
    [accessToken, remoteNotifications],
  );

  return { notifications, unreadCount, markAllRead, markRead };
}

/**
 * Consume the shared notification state.
 * Must be used inside <NotificationsProvider>.
 */
export function useNotifications(): NotificationsContextValue {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error("useNotifications must be used inside <NotificationsProvider>");
  return ctx;
}

export function NotificationSheet({
  visible,
  onClose,
  notifications,
  onMarkAllRead,
  onMarkRead,
}: NotificationSheetProps & {
  notifications: AppNotification[];
  onMarkAllRead: () => void;
  onMarkRead: (id: string) => void;
}) {
  const translateY = useRef(new Animated.Value(SHEET_MAX_HEIGHT)).current;
  const backdrop = useRef(new Animated.Value(0)).current;

  // Keep a ref to onClose so the PanResponder (created once) never holds a stale callback.
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  function dismiss() {
    Animated.parallel([
      Animated.timing(translateY, { toValue: SHEET_MAX_HEIGHT, duration: 200, useNativeDriver: true }),
      Animated.timing(backdrop, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start(() => onCloseRef.current());
  }

  // Keep a ref to dismiss so the frozen PanResponder always calls the latest version.
  const dismissRef = useRef(dismiss);
  useEffect(() => { dismissRef.current = dismiss; });

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 4, speed: 16 }),
        Animated.timing(backdrop, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
    }
  }, [visible, translateY, backdrop]);

  const panResponder = useRef(
    PanResponder.create({
      // Claim the touch immediately so the gesture is never stolen before movement begins.
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => g.dy > 0,
      onPanResponderMove: (_, g) => {
        if (g.dy > 0) translateY.setValue(g.dy);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 90 || g.vy > 0.4) {
          dismissRef.current();
        } else {
          Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
        }
      },
    }),
  ).current;

  const unreadCount = notifications.filter((n) => n.unread).length;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={dismiss}>
      {/* Backdrop */}
      <Animated.View style={[styles.backdrop, { opacity: backdrop }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={dismiss} />
      </Animated.View>

      {/* Sheet */}
      <Animated.View style={[styles.sheet, { transform: [{ translateY }] }]}>
        {/* Drag zone */}
        <View {...panResponder.panHandlers} style={styles.handleZone}>
          <View style={styles.handle} />
        </View>

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerTitle}>Notifications</Text>
            {unreadCount > 0 ? (
              <View style={styles.unreadPill}>
                <Text style={styles.unreadPillText}>{unreadCount} new</Text>
              </View>
            ) : null}
          </View>
          {unreadCount > 0 ? (
            <Pressable onPress={onMarkAllRead} hitSlop={8}>
              <Text style={styles.markAll}>Mark all read</Text>
            </Pressable>
          ) : null}
        </View>

        {/* List */}
        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {notifications.length === 0 ? (
            <View style={styles.emptyWrap}>
              <View style={styles.emptyIcon}>
                <Ionicons name="notifications-off-outline" size={28} color={colors.sage} />
              </View>
              <Text style={styles.emptyTitle}>All caught up</Text>
              <Text style={styles.emptyText}>New updates about your trees will appear here.</Text>
            </View>
          ) : (
            notifications.map((item) => {
              const theme = TYPE_THEME[item.type];
              return (
                <Pressable
                  key={item.id}
                  style={({ pressed }) => [
                    styles.item,
                    item.unread && styles.itemUnread,
                    pressed && styles.itemPressed,
                  ]}
                  onPress={() => onMarkRead(item.id)}
                >
                  <View style={[styles.itemIcon, { backgroundColor: theme.tint }]}>
                    <Ionicons name={theme.icon} size={17} color={theme.color} />
                  </View>
                  <View style={styles.itemBody}>
                    <View style={styles.itemTopRow}>
                      <Text style={[styles.itemTitle, item.unread && styles.itemTitleUnread]} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={styles.itemTime}>{item.time}</Text>
                    </View>
                    <Text style={styles.itemText} numberOfLines={2}>
                      {item.body}
                    </Text>
                  </View>
                  {item.unread ? <View style={styles.itemDot} /> : null}
                </Pressable>
              );
            })
          )}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(27, 67, 50, 0.4)",
  },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: SHEET_MAX_HEIGHT,
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.card,
    borderTopRightRadius: radii.card,
    ...shadows.card,
  },
  handleZone: {
    alignItems: "center",
    paddingTop: 14,
    paddingBottom: 10,
  },
  handle: {
    width: 42,
    height: 5,
    borderRadius: 999,
    backgroundColor: colors.border,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.text,
    letterSpacing: -0.3,
  },
  unreadPill: {
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  unreadPillText: {
    fontSize: 10,
    fontWeight: "800",
    color: colors.surface,
  },
  markAll: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primaryLight,
  },

  list: {
    flexGrow: 0,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 34,
    gap: 10,
  },

  item: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 14,
    ...shadows.badge,
  },
  itemUnread: {
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: colors.mint,
  },
  itemPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
  itemIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  itemBody: {
    flex: 1,
  },
  itemTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  itemTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
  },
  itemTitleUnread: {
    fontWeight: "800",
  },
  itemTime: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.textMuted,
  },
  itemText: {
    fontSize: 12.5,
    color: colors.textMuted,
    lineHeight: 18,
    marginTop: 3,
  },
  itemDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
    marginTop: 4,
  },

  emptyWrap: {
    alignItems: "center",
    paddingVertical: 40,
    gap: 8,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.text,
  },
  emptyText: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: "center",
  },
});
