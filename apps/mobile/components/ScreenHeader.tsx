import { useState, type ReactNode } from "react";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { NotificationSheet, useNotifications } from "./NotificationSheet";
import { shadows } from "../constants/shadows";
import { colors, layout } from "../constants/theme";
import { useAuth } from "../contexts/AuthContext";
import { useHeaderTopPadding } from "../lib/screenInsets";

export interface ScreenHeaderProps {
  title?: string;
  subtitle?: string;
  eyebrow?: string;
  showBrand?: boolean;
  showNotifications?: boolean;
  showProfile?: boolean;
  profileRoute?: "/(app)/investor/profile" | "/(app)/steward/profile";
  showBack?: boolean;
  onBack?: () => void;
  rightAction?: ReactNode;
}

function getInitials(fullName: string | undefined | null): string {
  if (!fullName) return "?";
  const parts = fullName.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return fullName.slice(0, 2).toUpperCase();
}

export function ScreenHeader({
  title,
  subtitle,
  showBrand = true,
  showNotifications = true,
  showProfile = true,
  profileRoute = "/(app)/investor/profile",
  showBack = false,
  onBack,
  eyebrow,
  rightAction,
}: ScreenHeaderProps) {
  const topPadding = useHeaderTopPadding();
  const { user } = useAuth();
  const initials = getInitials(user?.fullName);
  const [notifOpen, setNotifOpen] = useState(false);
  const { notifications, unreadCount, markAllRead, markRead } = useNotifications();
  const hasNotif = unreadCount > 0;

  function handleBack() {
    if (onBack) { onBack(); return; }
    router.back();
  }

  const showTitleSection = Boolean(title || subtitle || eyebrow || showBack || rightAction);

  return (
    <View style={[styles.wrapper, { paddingTop: topPadding }]}>
      {showBrand ? (
        <View style={styles.brandBar}>
          {/* Brand identity */}
          <View style={styles.brandRow}>
            <View style={styles.brandBadge}>
              <Ionicons name="leaf" size={17} color={colors.surface} />
            </View>
            <View>
              <Text style={styles.brandName}>AquillarAi</Text>
              <Text style={styles.brandTagline}>Reforestation · Philippines</Text>
            </View>
          </View>

          {/* Action buttons */}
          <View style={styles.actions}>
            {showNotifications ? (
              <Pressable
                style={styles.notifButton}
                onPress={() => setNotifOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Notifications"
              >
                <Ionicons
                  name={hasNotif ? "notifications" : "notifications-outline"}
                  size={20}
                  color={hasNotif ? colors.primaryDark : colors.textMuted}
                />
                {hasNotif ? (
                  <View style={styles.notifDot}>
                    {unreadCount < 10 ? (
                      <Text style={styles.notifCount}>{unreadCount}</Text>
                    ) : null}
                  </View>
                ) : null}
              </Pressable>
            ) : null}

            {showProfile ? (
              <Pressable
                style={styles.avatarWrap}
                onPress={() => router.push(profileRoute)}
                accessibilityRole="button"
                accessibilityLabel="Open profile"
              >
                <View style={styles.avatar}>
                  <Text style={styles.avatarInitials}>{initials}</Text>
                </View>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      {showTitleSection ? (
        <View style={[styles.titleSection, showBrand && styles.titleSectionWithBrand]}>
          {showBack ? (
            <Pressable
              style={styles.backButton}
              onPress={handleBack}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Ionicons name="chevron-back" size={22} color={colors.text} />
            </Pressable>
          ) : null}
          <View style={styles.titleWrap}>
            {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
            {title ? <Text style={styles.title}>{title}</Text> : null}
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
          {rightAction ? <View style={styles.rightAction}>{rightAction}</View> : null}
        </View>
      ) : null}

      <NotificationSheet
        visible={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={notifications}
        onMarkAllRead={markAllRead}
        onMarkRead={markRead}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: layout.headerPaddingBottom,
    backgroundColor: colors.background,
  },

  /* ── Brand ── */
  brandBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  brandBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.primaryDark,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.badge,
  },
  brandName: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.primaryDark,
    letterSpacing: 0.1,
    lineHeight: 18,
  },
  brandTagline: {
    fontSize: 10,
    fontWeight: "500",
    color: colors.textMuted,
    letterSpacing: 0.3,
    lineHeight: 13,
  },

  /* ── Actions row ── */
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  /* ── Notification button ── */
  notifButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.badge,
  },
  notifDot: {
    position: "absolute",
    top: 7,
    right: 7,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.atRisk,
    borderWidth: 2,
    borderColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  notifCount: {
    fontSize: 9,
    fontWeight: "800",
    color: colors.surface,
    lineHeight: 11,
  },

  /* ── Profile avatar ── */
  avatarWrap: {
    padding: 2,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: colors.sage,
    ...shadows.badge,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitials: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.surface,
    letterSpacing: 0.5,
  },

  /* ── Title section ── */
  titleSection: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 4,
  },
  titleSectionWithBrand: {
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
    ...shadows.badge,
  },
  titleWrap: { flex: 1 },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.primary,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: colors.text,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textMuted,
    marginTop: 4,
    lineHeight: 20,
  },
  rightAction: {
    marginTop: 2,
  },
});
