import { Redirect, router } from "expo-router";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { AuthButton } from "../../components/auth/AuthButton";
import { AuthScreenShell } from "../../components/auth/AuthScreenShell";
import { FadeInView } from "../../components/auth/FadeInView";
import { colors } from "../../constants/theme";
import { useAuth } from "../../contexts/AuthContext";
import { getRoleHomeHref } from "../../lib/roleRouting";

export default function AuthWelcomeScreen() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (user) {
    return (
      <Redirect
        href={{
          pathname: "/enter",
          params: { next: getRoleHomeHref(user.role) },
        }}
      />
    );
  }

  return (
    <AuthScreenShell title="Welcome!" subtitle="Your companion for growing and protecting Philippine trees">
      <View style={styles.actions}>
        <FadeInView delay={200} variant="zoom">
          <AuthButton label="Create Account" onPress={() => router.push("/(auth)/signup")} />
        </FadeInView>

        <FadeInView delay={280} variant="zoom">
          <AuthButton
            label="Login"
            variant="outline"
            onPress={() => router.push("/(auth)/login")}
          />
        </FadeInView>
      </View>
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
  },
  actions: {
    marginTop: 32,
    paddingBottom: 24,
  },
});
