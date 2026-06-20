import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { colors } from "../../constants/theme";
import { useAuth } from "../../contexts/AuthContext";
import { getRoleHomeHref } from "../../lib/roleRouting";

export default function AppIndex() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: colors.background,
        }}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!user) {
    return <Redirect href="/(auth)" />;
  }

  return (
    <Redirect
      href={{
        pathname: "/enter",
        params: { next: getRoleHomeHref(user.role) },
      }}
    />
  );
}
