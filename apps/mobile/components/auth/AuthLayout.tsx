import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { shadows } from "../../constants/shadows";
import { colors, radii } from "../../constants/theme";

interface AuthLayoutProps {
  children: React.ReactNode;
  footer?: React.ReactNode;
  topSpacing?: number;
}

export function AuthLayout({ children, footer, topSpacing = 0 }: AuthLayoutProps) {
  return (
    <LinearGradient
      colors={["#DCEFE4", "#F2FAF5", "#F8FCF9", "#E8F5EC"]}
      locations={[0, 0.35, 0.7, 1]}
      style={styles.gradient}
    >
      <View style={styles.blobTop} />
      <View style={styles.blobMid} />
      <View style={styles.blobBottom} />

      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView
            contentContainerStyle={[
              styles.scroll,
              topSpacing > 0 && {
                paddingTop: topSpacing,
                justifyContent: "flex-start",
              },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.decorTop}>
              <Ionicons name="leaf-outline" size={110} color={colors.watermark} style={styles.watermarkLeaf} />
            </View>

            <View style={styles.hero}>
              <View style={styles.logoRing}>
                <View style={styles.logoBadge}>
                  <Ionicons name="leaf" size={28} color={colors.primary} />
                </View>
              </View>
              <Text style={styles.brand}>AquillarAi</Text>
              <Text style={styles.tagline}>Grow, protect, and steward Philippine trees</Text>
            </View>

            <View style={styles.card}>{children}</View>

            {footer}

            <View style={styles.legal}>
              <Text style={styles.legalText}>Privacy Policy</Text>
              <Text style={styles.legalDot}>·</Text>
              <Text style={styles.legalText}>Terms of Service</Text>
            </View>

            <View style={styles.decorBottom}>
              <Ionicons name="flower-outline" size={72} color={colors.watermark} />
              <Ionicons name="leaf" size={36} color="rgba(149, 213, 178, 0.35)" style={styles.decorLeafSmall} />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  blobTop: {
    position: "absolute",
    top: -80,
    left: -60,
    width: 220,
    height: 220,
    borderRadius: 999,
    backgroundColor: "rgba(216, 243, 220, 0.55)",
  },
  blobMid: {
    position: "absolute",
    top: "38%",
    right: -90,
    width: 180,
    height: 180,
    borderRadius: 999,
    backgroundColor: "rgba(149, 213, 178, 0.18)",
  },
  blobBottom: {
    position: "absolute",
    bottom: -40,
    left: "20%",
    width: 160,
    height: 160,
    borderRadius: 999,
    backgroundColor: "rgba(232, 245, 236, 0.7)",
  },
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingBottom: 24,
    justifyContent: "center",
  },
  decorTop: {
    position: "absolute",
    top: 16,
    right: 4,
    opacity: 0.85,
  },
  watermarkLeaf: { transform: [{ rotate: "22deg" }] },
  hero: { alignItems: "center", marginBottom: 28, marginTop: 8 },
  logoRing: {
    width: 78,
    height: 78,
    borderRadius: radii.badge,
    backgroundColor: "rgba(216, 243, 220, 0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  logoBadge: {
    width: 60,
    height: 60,
    borderRadius: radii.badge,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.badge,
  },
  brand: {
    fontSize: 32,
    fontWeight: "800",
    color: colors.primaryDark,
    marginTop: 16,
    letterSpacing: 0.4,
  },
  tagline: {
    fontSize: 14,
    color: colors.textMuted,
    marginTop: 8,
    textAlign: "center",
    lineHeight: 21,
    maxWidth: 280,
  },
  card: {
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderRadius: radii.card,
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(216, 233, 222, 0.9)",
    ...shadows.card,
  },
  legal: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 20,
    gap: 8,
  },
  legalText: { fontSize: 12, color: colors.textMuted },
  legalDot: { fontSize: 12, color: colors.sage },
  decorBottom: {
    flexDirection: "row",
    alignItems: "flex-end",
    alignSelf: "flex-start",
    marginTop: 10,
    marginLeft: -4,
    opacity: 0.75,
  },
  decorLeafSmall: {
    marginLeft: -8,
    marginBottom: 6,
    transform: [{ rotate: "-35deg" }],
  },
});
