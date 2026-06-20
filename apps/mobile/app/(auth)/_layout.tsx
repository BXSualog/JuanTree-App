import { Stack } from "expo-router";

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "fade",
        animationDuration: 320,
        contentStyle: { backgroundColor: "transparent" },
      }}
    >
      <Stack.Screen name="index" options={{ animation: "fade" }} />
      <Stack.Screen
        name="login"
        options={{
          animation: "fade",
          animationDuration: 380,
        }}
      />
      <Stack.Screen
        name="signup"
        options={{
          animation: "fade",
          animationDuration: 380,
        }}
      />
    </Stack>
  );
}
