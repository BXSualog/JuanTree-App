import { Link } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { AuthButton } from "../../components/auth/AuthButton";
import { AuthField } from "../../components/auth/AuthField";
import { AuthScreenShell } from "../../components/auth/AuthScreenShell";
import { FadeInView } from "../../components/auth/FadeInView";
import { colors } from "../../constants/theme";
import { useAuth } from "../../contexts/AuthContext";
import { navigateAfterAuth } from "../../lib/authTransition";

export default function SignupScreen() {
  const { register } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSignup() {
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      const user = await register(fullName.trim(), email.trim(), password);
      navigateAfterAuth(user.role);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Signup failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScreenShell
      title="Create account"
      subtitle="Join AquillarAi to diagnose, monitor, and steward trees"
      footer={
        <Text style={styles.footer}>
          Already have an account?{" "}
          <Link href="/(auth)/login" style={styles.link}>
            Log in
          </Link>
        </Text>
      }
    >
      <AuthField
        label="Full name"
        icon="person-outline"
        value={fullName}
        onChangeText={setFullName}
      />

      <AuthField
        label="Email"
        icon="mail-outline"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />

      <AuthField
        label="Password"
        icon="lock-closed-outline"
        isPassword
        value={password}
        onChangeText={setPassword}
      />

      <AuthField
        label="Confirm password"
        icon="shield-checkmark-outline"
        isPassword
        value={confirmPassword}
        onChangeText={setConfirmPassword}
      />

      {error ? (
        <FadeInView delay={0} variant="fade">
          <Text style={styles.error}>{error}</Text>
        </FadeInView>
      ) : null}

      <FadeInView delay={320} variant="zoom">
        <AuthButton label="Sign up" onPress={handleSignup} loading={loading} />
      </FadeInView>
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  error: {
    color: colors.danger,
    fontSize: 13,
    marginBottom: 4,
    textAlign: "center",
  },
  footer: {
    textAlign: "center",
    fontSize: 14,
    color: colors.textMuted,
  },
  link: {
    color: colors.primary,
    fontWeight: "700",
  },
});
