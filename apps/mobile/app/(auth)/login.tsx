import { Link } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AuthButton } from "../../components/auth/AuthButton";
import { AuthField } from "../../components/auth/AuthField";
import { AuthScreenShell } from "../../components/auth/AuthScreenShell";
import { FadeInView } from "../../components/auth/FadeInView";
import { colors } from "../../constants/theme";
import { useAuth } from "../../contexts/AuthContext";
import { navigateAfterAuth } from "../../lib/authTransition";

export default function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    setError("");
    setLoading(true);
    try {
      const user = await login(email.trim(), password);
      navigateAfterAuth(user.role);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScreenShell
      title="Welcome back!"
      subtitle="Sign in to continue caring for your trees and plots"
      footer={
        <Text style={styles.footer}>
          New user?{" "}
          <Link href="/(auth)/signup" style={styles.link}>
            Sign Up
          </Link>
        </Text>
      }
    >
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

      <FadeInView delay={280}>
        <View style={styles.row}>
          <Pressable onPress={() => {}}>
            <Text style={styles.forgot}>Forgot password?</Text>
          </Pressable>
        </View>
      </FadeInView>

      {error ? (
        <FadeInView delay={0} variant="fade">
          <Text style={styles.error}>{error}</Text>
        </FadeInView>
      ) : null}

      <FadeInView delay={320} variant="zoom">
        <AuthButton label="Login" variant="outline" onPress={handleLogin} loading={loading} />
      </FadeInView>
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: -4,
    marginBottom: 4,
  },
  forgot: {
    fontSize: 13,
    color: colors.primaryLight,
    fontWeight: "600",
  },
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
    lineHeight: 22,
  },
  link: {
    color: colors.primary,
    fontWeight: "700",
  },
});
