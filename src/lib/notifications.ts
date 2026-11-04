/**
 * notifications.ts
 * Local notifications only (no push server): focus-session end alerts and
 * daily reminders. Works in Expo Go and in builds.
 */
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

const CHANNEL_ID = "default"; // matches app.config.js expo-notifications plugin

let initialised = false;

export async function initNotifications() {
  if (initialised) return;
  initialised = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Flow reminders",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
}

/** Ask once; returns whether we may notify. */
export async function ensureNotificationPermission(): Promise<boolean> {
  await initNotifications();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const next = await Notifications.requestPermissionsAsync();
  return next.granted;
}

export async function scheduleSessionEnd(seconds: number, silent: boolean): Promise<string | null> {
  if (!(await ensureNotificationPermission())) return null;
  return Notifications.scheduleNotificationAsync({
    content: {
      title: "Focus session complete",
      body: "Nice work. Take a short break before the next one.",
      sound: silent ? undefined : "default",
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: Math.max(1, Math.round(seconds)),
      channelId: CHANNEL_ID,
    },
  });
}

export async function cancelNotification(id: string | null | undefined) {
  if (id) await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
}

/** Replace a named daily reminder (identifier = key). */
export async function setDailyReminder(
  key: string,
  hour: number,
  minute: number,
  title: string,
  body: string
): Promise<boolean> {
  if (!(await ensureNotificationPermission())) return false;
  await cancelNotification(key);
  await Notifications.scheduleNotificationAsync({
    identifier: key,
    content: { title, body },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: CHANNEL_ID,
    },
  });
  return true;
}

export const clearDailyReminder = (key: string) => cancelNotification(key);
