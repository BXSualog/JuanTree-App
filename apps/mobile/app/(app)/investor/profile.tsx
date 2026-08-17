import { useEffect, useState } from "react";
import { router } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import type { ComponentProps } from "react";
import { ScreenLayout } from "../../../components/ScreenLayout";
import { shadows } from "../../../constants/shadows";
import { colors, layout, radii } from "../../../constants/theme";
import { useAuth } from "../../../contexts/AuthContext";
import { useLogoutConfirm } from "../../../hooks/useLogoutConfirm";
import { api, type ApiNotificationPrefs } from "../../../lib/api";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

interface PortfolioSummary {
  totalTrees: number;
  totalHectares: number;
  plotCount: number;
}

const DEFAULT_PREFS: ApiNotificationPrefs = {
  messages: true,
  fieldVisits: true,
  healthAlerts: true,
  pushEnabled: true,
};

export default function InvestorProfileScreen() {
  const { user, accessToken, updateUser } = useAuth();
  const { showLogoutConfirm, logoutModal } = useLogoutConfirm();
  const [summary, setSummary] = useState<PortfolioSummary | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [prefs, setPrefs] = useState<ApiNotificationPrefs>(DEFAULT_PREFS);
  const [savingPrefs, setSavingPrefs] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    api
      .getPortfolio(accessToken)
      .then((data) => setSummary(data.summary))
      .catch(() => setSummary(null));
  }, [accessToken]);

  useEffect(() => {
    setFullName(user?.fullName ?? "");
    setPhone(user?.phone ?? "");
  }, [user?.fullName, user?.phone]);

  async function openPrefs() {
    if (!accessToken) return;
    setPrefsOpen(true);
    try {
      const data = await api.getNotificationPreferences(accessToken);
      setPrefs(data.preferences);
    } catch {
      setPrefs(DEFAULT_PREFS);
    }
  }

  async function saveProfile() {
    if (!accessToken) return;
    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      Alert.alert("Invalid name", "Full name must be at least 2 characters.");
      return;
    }
    setSavingProfile(true);
    try {
      const { user: next } = await api.updateProfile(accessToken, {
        fullName: trimmedName,
        phone: phone.trim() ? phone.trim() : null,
      });
      await updateUser(next);
      setEditOpen(false);
      Alert.alert("Profile updated");
    } catch (error) {
      Alert.alert("Could not save", error instanceof Error ? error.message : "Try again.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePrefs(next: ApiNotificationPrefs) {
    if (!accessToken) return;
    setPrefs(next);
    setSavingPrefs(true);
    try {
      const data = await api.updateNotificationPreferences(accessToken, next);
      setPrefs(data.preferences);
    } catch (error) {
      Alert.alert("Could not save preferences", error instanceof Error ? error.message : "Try again.");
    } finally {
      setSavingPrefs(false);
    }
  }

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
        {user?.phone ? <Text style={styles.phone}>{user.phone}</Text> : null}
        <View style={styles.roleBadge}>
          <Text style={styles.role}>{user?.role}</Text>
        </View>
      </View>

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

      <Text style={styles.groupLabel}>Account</Text>
      <MenuItem icon="create-outline" label="Edit profile" onPress={() => setEditOpen(true)} />
      <MenuItem
        icon="leaf-outline"
        label="Browse & invest"
        onPress={() => router.push("/(app)/investor/invest")}
      />
      <MenuItem
        icon="leaf-outline"
        label="Become a Steward"
        onPress={() => router.push("/(app)/steward-apply")}
      />
      <MenuItem icon="notifications-outline" label="Notification preferences" onPress={openPrefs} />

      <Text style={styles.groupLabel}>About</Text>
      <MenuItem
        icon="shield-checkmark-outline"
        label="Privacy Policy"
        onPress={() => Linking.openURL("https://aquillarai.com/privacy").catch(() => {})}
      />
      <MenuItem
        icon="document-text-outline"
        label="Terms of Use"
        onPress={() => Linking.openURL("https://aquillarai.com/terms").catch(() => {})}
      />
      <View style={styles.versionRow}>
        <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} />
        <Text style={styles.versionText}>AquillarAi v{appVersion}</Text>
      </View>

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

      <Modal visible={editOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setEditOpen(false)}>
        <View style={styles.modalWrap}>
          <Text style={styles.modalTitle}>Edit profile</Text>
          <Text style={styles.fieldLabel}>Full name</Text>
          <TextInput style={styles.input} value={fullName} onChangeText={setFullName} />
          <Text style={styles.fieldLabel}>Phone</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="Optional"
            placeholderTextColor={colors.textMuted}
          />
          <Pressable style={styles.modalBtn} onPress={saveProfile} disabled={savingProfile}>
            {savingProfile ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalBtnText}>Save</Text>}
          </Pressable>
          <Pressable onPress={() => setEditOpen(false)}>
            <Text style={styles.modalCancel}>Cancel</Text>
          </Pressable>
        </View>
      </Modal>

      <Modal visible={prefsOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setPrefsOpen(false)}>
        <View style={styles.modalWrap}>
          <Text style={styles.modalTitle}>Notification preferences</Text>
          <PrefRow
            label="Messages"
            value={prefs.messages}
            disabled={savingPrefs}
            onChange={(messages) => savePrefs({ ...prefs, messages })}
          />
          <PrefRow
            label="Field visits"
            value={prefs.fieldVisits}
            disabled={savingPrefs}
            onChange={(fieldVisits) => savePrefs({ ...prefs, fieldVisits })}
          />
          <PrefRow
            label="Health alerts"
            value={prefs.healthAlerts}
            disabled={savingPrefs}
            onChange={(healthAlerts) => savePrefs({ ...prefs, healthAlerts })}
          />
          <PrefRow
            label="Push notifications"
            value={prefs.pushEnabled}
            disabled={savingPrefs}
            onChange={(pushEnabled) => savePrefs({ ...prefs, pushEnabled })}
          />
          <Pressable onPress={() => setPrefsOpen(false)} style={{ marginTop: 20 }}>
            <Text style={styles.modalCancel}>Done</Text>
          </Pressable>
        </View>
      </Modal>
    </ScreenLayout>
  );
}

function PrefRow({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.prefRow}>
      <Text style={styles.prefLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: colors.primary, false: colors.border }}
      />
    </View>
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
  phone: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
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
  modalWrap: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 24,
    paddingTop: 40,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: colors.text,
    marginBottom: 20,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.textMuted,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.surface,
    marginBottom: 14,
  },
  modalBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.input,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 8,
  },
  modalBtnText: { color: "#fff", fontWeight: "800", fontSize: 15 },
  modalCancel: {
    textAlign: "center",
    marginTop: 16,
    color: colors.textMuted,
    fontWeight: "700",
  },
  prefRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 10,
  },
  prefLabel: { fontSize: 15, fontWeight: "600", color: colors.text },
});
