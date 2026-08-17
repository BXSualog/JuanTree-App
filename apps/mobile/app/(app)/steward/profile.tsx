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
import { api, type ApiWorkSummary } from "../../../lib/api";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

export default function StewardProfileScreen() {
  const { user, accessToken } = useAuth();
  const { showLogoutConfirm, logoutModal } = useLogoutConfirm();
  const [assignmentSummary, setAssignmentSummary] = useState({
    plotCount: 0,
    totalTrees: 0,
    overallCompletionPercent: 100,
  });
  const [workSummary, setWorkSummary] = useState<ApiWorkSummary | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    Promise.all([
      api.getStewardAssignments(accessToken),
      api.getStewardWorkSummary(accessToken).catch(() => null),
    ]).then(([assignments, work]) => {
      setAssignmentSummary(assignments.summary);
      setWorkSummary(work?.summary ?? null);
    });
  }, [accessToken]);

  const appVersion = Constants.expoConfig?.version ?? "1.0.0";

  return (
    <ScreenLayout
      title="Profile"
      subtitle="Your steward account"
      showBack
      showNotifications={false}
      showProfile={false}
      scrollable
    >
      <View style={styles.card}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{user?.fullName?.charAt(0) ?? "S"}</Text>
        </View>
        <Text style={styles.name}>{user?.fullName}</Text>
        <Text style={styles.email}>{user?.email}</Text>
        <View style={styles.roleBadge}>
          <Text style={styles.role}>{user?.role}</Text>
        </View>
      </View>

      <View style={styles.summaryCard}>
        <Text style={styles.summaryLabel}>ASSIGNMENTS</Text>
        <View style={styles.summaryRow}>
          <SummaryStat value={String(assignmentSummary.plotCount)} label="Plots" />
          <View style={styles.summaryDivider} />
          <SummaryStat value={String(assignmentSummary.totalTrees)} label="Trees" />
          <View style={styles.summaryDivider} />
          <SummaryStat value={`${assignmentSummary.overallCompletionPercent}%`} label="Complete" />
        </View>
      </View>

      {workSummary ? (
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>THIS MONTH</Text>
          <View style={styles.summaryRow}>
            <SummaryStat value={String(workSummary.visitsThisWeek)} label="Visits/wk" />
            <View style={styles.summaryDivider} />
            <SummaryStat value={String(workSummary.visitsThisMonth)} label="Visits/mo" />
            <View style={styles.summaryDivider} />
            <SummaryStat value={String(workSummary.treesMeasuredThisWeek)} label="Measured" />
          </View>
        </View>
      ) : null}

      <Text style={styles.groupLabel}>Field work</Text>
      <MenuItem icon="clipboard-outline" label="My visits" onPress={() => router.push("/(app)/steward/visits")} />
      <MenuItem icon="leaf-outline" label="Browse trees" onPress={() => router.push("/(app)/steward/trees")} />

      <Text style={styles.groupLabel}>Account</Text>
      <MenuItem
        icon="create-outline"
        label="Edit profile"
        onPress={() => Alert.alert("Edit profile", "Profile editing is coming soon.")}
      />
      <MenuItem
        icon="notifications-outline"
        label="Notification preferences"
        onPress={() => Alert.alert("Notifications", "Notification preferences are coming soon.")}
      />

      <Text style={styles.groupLabel}>Legal</Text>
      <MenuItem icon="document-text-outline" label="Privacy policy" onPress={() => Linking.openURL("https://aquillarai.com/privacy")} />
      <MenuItem icon="document-outline" label="Terms of service" onPress={() => Linking.openURL("https://aquillarai.com/terms")} />

      <Text style={styles.version}>AquillarAi v{appVersion}</Text>

      <Pressable style={[styles.menuItem, styles.logout]} onPress={showLogoutConfirm}>
        <View style={[styles.menuIcon, styles.logoutIcon]}>
          <Ionicons name="log-out-outline" size={18} color={colors.danger} />
        </View>
        <Text style={styles.logoutText}>Log out</Text>
      </Pressable>
      {logoutModal}
    </ScreenLayout>
  );
}

function SummaryStat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function MenuItem({
  icon,
  label,
  onPress,
}: {
  icon: IoniconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.menuItem} onPress={onPress}>
      <View style={styles.menuIcon}>
        <Ionicons name={icon} size={18} color={colors.primary} />
      </View>
      <Text style={styles.menuLabel}>{label}</Text>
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
    marginBottom: layout.sectionGap,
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
    marginTop: 10,
    backgroundColor: colors.mintSoft,
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  role: { fontSize: 11, fontWeight: "800", color: colors.primaryDark, letterSpacing: 0.6 },
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 16,
    marginBottom: 12,
    ...shadows.card,
  },
  summaryLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: colors.textMuted,
    letterSpacing: 1,
    marginBottom: 10,
  },
  summaryRow: { flexDirection: "row", alignItems: "center" },
  summaryDivider: { width: 1, height: 28, backgroundColor: colors.border },
  stat: { flex: 1, alignItems: "center", gap: 2 },
  statValue: { fontSize: 18, fontWeight: "800", color: colors.text },
  statLabel: { fontSize: 11, fontWeight: "600", color: colors.textMuted },
  groupLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.textMuted,
    letterSpacing: 0.8,
    marginTop: 8,
    marginBottom: 8,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    padding: 16,
    marginBottom: 8,
    ...shadows.badge,
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  menuLabel: { flex: 1, fontSize: 15, fontWeight: "600", color: colors.text },
  version: {
    textAlign: "center",
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 12,
    marginBottom: 8,
  },
  logout: { marginTop: 8 },
  logoutIcon: { backgroundColor: "#FDECEC" },
  logoutText: { flex: 1, fontSize: 15, color: colors.danger, fontWeight: "700" },
});
