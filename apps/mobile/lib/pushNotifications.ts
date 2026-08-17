import { Platform } from "react-native";
import Constants from "expo-constants";
import { api } from "./api";

let handlerConfigured = false;

async function loadNotifications() {
  const Notifications = await import("expo-notifications");
  if (!handlerConfigured) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
    handlerConfigured = true;
  }
  return Notifications;
}

export async function registerForPushNotifications(accessToken: string): Promise<string | null> {
  try {
    const Device = await import("expo-device");
    if (!Device.isDevice && Platform.OS !== "web") {
      return null;
    }

    const Notifications = await loadNotifications();
    const { status: existing } = await Notifications.getPermissionsAsync();
    let finalStatus = existing;
    if (existing !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== "granted") {
      return null;
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId ??
      undefined;

    const push = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );

    const platform =
      Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : "web";

    await api.registerDeviceToken(accessToken, {
      token: push.data,
      platform,
    });

    return push.data;
  } catch {
    // Dev APK may be missing native notification modules until rebuilt.
    return null;
  }
}

export async function unregisterPushNotifications(accessToken: string, token: string | null) {
  if (!token) return;
  try {
    await api.unregisterDeviceToken(accessToken, token);
  } catch {
    // Best-effort cleanup on logout.
  }
}
