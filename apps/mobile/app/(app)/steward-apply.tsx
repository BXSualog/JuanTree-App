import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ScreenHeader } from "../../components/ScreenHeader";
import { colors, layout, radii } from "../../constants/theme";
import { useAuth } from "../../contexts/AuthContext";
import { api } from "../../lib/api";

export default function StewardApplyScreen() {
  const { accessToken } = useAuth();
  const [motivation, setMotivation] = useState("");
  const [experience, setExperience] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    if (!accessToken) return;
    if (motivation.trim().length < 20 || experience.trim().length < 20) {
      Alert.alert("More detail needed", "Please write at least a few sentences for each field.");
      return;
    }
    setSubmitting(true);
    try {
      await api.submitStewardApplication(accessToken, {
        motivation: motivation.trim(),
        experience: experience.trim(),
      });
      Alert.alert(
        "Application submitted",
        "An admin will review your steward application. You'll be notified when approved.",
        [{ text: "OK", onPress: () => router.back() }],
      );
    } catch (error) {
      Alert.alert("Submission failed", error instanceof Error ? error.message : "Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader
        title="Become a Steward"
        subtitle="Apply to monitor field plots"
        showBack
        showBrand={false}
        showNotifications={false}
        showProfile={false}
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>Why do you want to become a steward?</Text>
        <TextInput
          style={styles.input}
          value={motivation}
          onChangeText={setMotivation}
          placeholder="Share your motivation and connection to tree conservation…"
          placeholderTextColor={colors.textMuted}
          multiline
          textAlignVertical="top"
        />
        <Text style={styles.label}>Relevant experience</Text>
        <TextInput
          style={styles.input}
          value={experience}
          onChangeText={setExperience}
          placeholder="Field work, forestry, agriculture, community organizing…"
          placeholderTextColor={colors.textMuted}
          multiline
          textAlignVertical="top"
        />
        <Pressable style={[styles.submitBtn, submitting && styles.submitDisabled]} onPress={handleSubmit} disabled={submitting}>
          {submitting ? (
            <ActivityIndicator color={colors.surface} />
          ) : (
            <>
              <Ionicons name="paper-plane-outline" size={18} color={colors.surface} />
              <Text style={styles.submitText}>Submit application</Text>
            </>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.screenPaddingX, paddingBottom: layout.screenPaddingBottom + 24, gap: 10 },
  label: { fontSize: 13, fontWeight: "700", color: colors.text, marginTop: 8 },
  input: {
    minHeight: 120,
    backgroundColor: colors.surface,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    fontSize: 14,
    color: colors.text,
  },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    paddingVertical: 16,
    marginTop: 12,
  },
  submitDisabled: { opacity: 0.7 },
  submitText: { fontSize: 15, fontWeight: "800", color: colors.surface },
});
