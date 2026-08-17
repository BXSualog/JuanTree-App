import { Redirect, Stack } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { NotificationsProvider } from "../../components/NotificationSheet";
import { useAuth } from "../../contexts/AuthContext";
import { colors } from "../../constants/theme";

export default function AppLayout() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!user) {
    return <Redirect href="/(auth)" />;
  }

  return (
    <NotificationsProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="investor" />
        <Stack.Screen name="steward" />
        <Stack.Screen name="plant-doctor" />
        <Stack.Screen name="diagnosis-detail" />
        <Stack.Screen name="diagnosis-result" />
        <Stack.Screen name="tree-check" />
        <Stack.Screen name="tree-scan" />
        <Stack.Screen name="tree-upload" />
        <Stack.Screen name="scan-result" />
        <Stack.Screen name="scan-history" />
        <Stack.Screen name="quick-visit" />
        <Stack.Screen name="tree-tag-lookup" />
        <Stack.Screen name="tree-tag-scan" />
        <Stack.Screen name="species-hub" />
        <Stack.Screen name="species-aquilaria" />
        <Stack.Screen name="species-ylang" />
        <Stack.Screen name="species-vetiver" />
        <Stack.Screen name="species-compare" />
        <Stack.Screen name="native-images" />
        <Stack.Screen name="inoculation-ai" />
        <Stack.Screen name="training" />
      </Stack>
    </NotificationsProvider>
  );
}
