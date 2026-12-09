import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

export async function registerForPushNotificationsAsync(): Promise<{
  granted: boolean;
  token: string | null;
}> {
  if (Platform.OS === "web") {
    return { granted: false, token: null };
  }

  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== "granted") {
      return { granted: false, token: null };
    }
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("taxora-updates", {
        name: "Taxora Legal Deadlines",
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    const tokenResp = await Notifications.getExpoPushTokenAsync().catch(() => null);
    return { granted: true, token: tokenResp?.data ?? null };
  } catch {
    return { granted: false, token: null };
  }
}
