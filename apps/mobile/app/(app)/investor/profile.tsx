import { useEffect, useState } from "react";
import { router } from "expo-router";
import { Alert, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import type { ComponentProps } from "react";
import { ScreenLayout } from "../../../components/ScreenLayout";
import { shadows } from "../../../constants/shadows";
import { colors, layout, radii } from "../../../constants/theme";
import { useAuth } from "../../../contexts/AuthContext";
import { useLogoutConfirm } from "../../../hooks/useLogoutConfirm";
import { api } from "../../../lib/api";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

interface PortfolioSummary {
  totalTrees: number;
  totalHectares: number;
  plotCount: number;
}

export default function InvestorProfileScreen() {
  const { user, accessToken } = useAuth();
  const { showLogoutConfirm, logoutModal } = useLogoutConfirm();
  const [summary, setSummary] = useState<PortfolioSummary | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    api
      .getPortfolio(accessToken)
      .then((data) => setSummary(data.summary))
      .catch(() => setSummary(null));
  }, [accessToken]);

  const appVersion = Constants.expoConfig?.version ?? "1.0.0";

  return (
    <ScreenLayout
      title="Profile"
      subtitle="Manage your account and preferences"
      showNotifications={false}
      showProfile={false}
      scrollable
    >
      <View style={styles.card}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{user?.fullName?.charAt(0) ?? "I"}</Text>
        </View>
        <Text style={styles.name}>{user?.fullName}</Text>
        <Text style={styles.email}>{user?.email}</Text>
        <View style={styles.roleBadge}>
          <Text style={styles.role}>{user?.role}</Text>
        </View>
      </View>

      {/* Investment summary */}
      {summary && summary.totalTrees > 0 ? (
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>YOUR PORTFOLIO</Text>
          <View style={styles.summaryRow}>
            <SummaryStat value={String(summary.totalTrees)} label="Trees" />
            <View style={styles.summaryDivider} />
            <SummaryStat value={String(summary.plotCount)} label={summary.plotCount === 1 ? "Plot" : "Plots"} />
            <View style={styles.summaryDivider} />
            <SummaryStat value={`${summary.totalHectares.toFixed(1)}`} label="Hectares" />
            <View style={styles.summaryDivider} />
            <SummaryStat value={`${(summary.totalTrees * 22).toLocaleString()}`} label="kg CO₂/yr" />
          </View>
        </View>
      ) : null}

      {/* Account */}
      <Text style={styles.groupLabel}>Account</Text>
      <MenuItem
        icon="create-outline"
        label="Edit profile"
        onPress={() => Alert.alert("Edit profile", "Profile editing is coming soon.")}
      />
      <MenuItem
        icon="leaf-outline"
        label="Become a Steward"
        onPress={() => router.push("/(app)/steward-apply")}
      />
      <MenuItem
        icon="notifications-outline"
        label="Notification preferences"
        onPress={() => Alert.alert("Notifications", "Notification preferences are coming soon.")}
      />

      {/* About */}
      <Text style={styles.groupLabel}>About</Text>
      <MenuItem
        icon="shield-checkmark-outline"
        label="Privacy Policy"
        onPress={() => Linking.openURL("https://juantree.ph/privacy").catch(() => {})}
      />
      <MenuItem
        icon="document-text-outline"
        label="Terms of Use"
        onPress={() => Linking.openURL("https://juantree.ph/terms").catch(() => {})}
      />
      <View style={styles.versionRow}>
        <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} />
        <Text style={styles.versionText}>JuanTree v{appVersion}</Text>
      </View>

      {/* Danger zone */}
      <View style={styles.dangerZone}>
        <Pressable
          style={[styles.menuItem, styles.logout]}
          onPress={showLogoutConfirm}
          accessibilityRole="button"
          accessibilityLabel="Log out"
        >
          <View style={[styles.menuIcon, styles.logoutIcon]}>
            <Ionicons name="log-out-outline" size={18} color={colors.danger} />
          </View>
          <Text style={styles.logoutText}>Log out</Text>
        </Pressable>
      </View>
      {logoutModal}
    </ScreenLayout>
  );
}

function SummaryStat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.summaryStat}>
      <Text style={styles.summaryValue}>{value}</Text>
      <Text style={styles.summaryStatLabel}>{label}</Text>
    </View>
  );
}

function MenuItem({ icon, label, onPress }: { icon: IoniconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View style={styles.menuIcon}>
        <Ionicons name={icon} size={18} color={colors.primary} />
      </View>
      <Text style={styles.menuText}>{label}</Text>
      <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 24,
    alignItems: "center",
    marginBottom: layout.cardGap,
    ...shadows.card,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.mint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  avatarText: { fontSize: 28, fontWeight: "800", color: colors.primaryDark },
  name: { fontSize: 20, fontWeight: "800", color: colors.text },
  email: { fontSize: 14, color: colors.textMuted, marginTop: 4 },
  roleBadge: {
    marginTop: 12,
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
  },
  role: { color: "#fff", fontSize: 12, fontWeight: "700", textTransform: "capitalize" },

  summaryCard: {
    backgroundColor: colors.primaryDark,
    borderRadius: radii.card,
    padding: 18,
    marginBottom: layout.sectionGap,
    ...shadows.card,
  },
  summaryLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.1,
    color: "rgba(255,255,255,0.55)",
    marginBottom: 14,
  },
  summaryRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  summaryStat: { flex: 1, alignItems: "center", gap: 3 },
  summaryValue: { fontSize: 18, fontWeight: "800", color: colors.mint },
  summaryStatLabel: { fontSize: 10, color: "rgba(255,255,255,0.6)", fontWeight: "600", textAlign: "center" },
  summaryDivider: { width: 1, height: 30, backgroundColor: "rgba(255,255,255,0.15)" },

  groupLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
    color: colors.textMuted,
    marginBottom: 10,
    marginTop: 6,
    marginLeft: 4,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 16,
    marginBottom: layout.cardGap,
    ...shadows.badge,
  },
  menuItemPressed: { opacity: 0.8 },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  menuText: { flex: 1, fontSize: 15, color: colors.text, fontWeight: "600" },

  versionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
  },
  versionText: { fontSize: 12, color: colors.textMuted, fontWeight: "500" },

  dangerZone: {
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 16,
  },
  logout: { marginBottom: 0 },
  logoutIcon: { backgroundColor: "#FDECEC" },
  logoutText: { flex: 1, fontSize: 15, color: colors.danger, fontWeight: "700" },
});
