/**
 * notifications.ts
 * Local notifications only (no push server): focus-session end alerts and
 * daily reminders.
 *
 * expo-notifications is loaded lazily: since SDK 53, Expo Go on Android lacks
 * part of its native code, and a top-level import throws while the module
 * graph loads (taking every route down with it). Here, if loading fails,
 * notifications are simply unavailable and every helper is a no-op. Real
 * builds (EAS APK / dev client) include the native module and work normally.
 */
import { Platform } from "react-native";
import type * as NotificationsModule from "expo-notifications";

const CHANNEL_ID = "default"; // matches app.config.js expo-notifications plugin
const ONGOING_CHANNEL_ID = "focus-ongoing"; // silent, low-importance status

let loading: Promise<typeof NotificationsModule | null> | null = null;

function loadNotifications(): Promise<typeof NotificationsModule | null> {
  if (!loading) {
    loading = import("expo-notifications")
      .then(async (N) => {
        N.setNotificationHandler({
          handleNotification: async () => ({
            shouldShowBanner: true,
            shouldShowList: true,
            shouldPlaySound: true,
            shouldSetBadge: false,
          }),
        });
        if (Platform.OS === "android") {
          await N.setNotificationChannelAsync(CHANNEL_ID, {
            name: "Flow reminders",
            importance: N.AndroidImportance.DEFAULT,
          });
          await N.setNotificationChannelAsync(ONGOING_CHANNEL_ID, {
            name: "Focus in progress",
            importance: N.AndroidImportance.LOW,
            sound: null,
            vibrationPattern: null,
            enableVibrate: false,
            showBadge: false,
          });
        }
        return N;
      })
      .catch((err: unknown) => {
        console.warn("[notifications] unavailable in this runtime:", err);
        return null;
      });
  }
  return loading;
}

/** False in runtimes without the native module (Expo Go on Android). */
export async function notificationsSupported(): Promise<boolean> {
  return (await loadNotifications()) !== null;
}

/** Ask once; returns whether we may notify. */
export async function ensureNotificationPermission(): Promise<boolean> {
  const N = await loadNotifications();
  if (!N) return false;
  const current = await N.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const next = await N.requestPermissionsAsync();
  return next.granted;
}

export async function scheduleSessionEnd(seconds: number, silent: boolean): Promise<string | null> {
  const N = await loadNotifications();
  if (!N || !(await ensureNotificationPermission())) return null;
  return N.scheduleNotificationAsync({
    content: {
      title: "Focus session complete",
      body: "Nice work. Take a short break before the next one.",
      sound: silent ? undefined : "default",
    },
    trigger: {
      type: N.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: Math.max(1, Math.round(seconds)),
      channelId: CHANNEL_ID,
    },
  });
}

export async function cancelNotification(id: string | null | undefined) {
  if (!id) return;
  const N = await loadNotifications();
  await N?.cancelScheduledNotificationAsync(id).catch(() => {});
}

/** Replace a named daily reminder (identifier = key). */
export async function setDailyReminder(
  key: string,
  hour: number,
  minute: number,
  title: string,
  body: string
): Promise<boolean> {
  const N = await loadNotifications();
  if (!N || !(await ensureNotificationPermission())) return false;
  await cancelNotification(key);
  await N.scheduleNotificationAsync({
    identifier: key,
    content: { title, body },
    trigger: {
      type: N.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: CHANNEL_ID,
    },
  });
  return true;
}

export const clearDailyReminder = (key: string) => cancelNotification(key);

/**
 * Persistent "Focusing on X · until 10:45" status while a session runs
 * (Android: ongoing, can't be swiped away). Silent; returns its id.
 */
export async function showOngoing(title: string, body: string): Promise<string | null> {
  const N = await loadNotifications();
  if (!N) return null;
  const { granted } = await N.getPermissionsAsync();
  if (!granted) return null;
  return N.scheduleNotificationAsync({
    content: { title, body, sticky: true, autoDismiss: false, priority: N.AndroidNotificationPriority.LOW },
    trigger: Platform.OS === "android" ? { channelId: ONGOING_CHANNEL_ID } : null,
  }).catch(() => null);
}

export async function dismissOngoing(id: string | null | undefined) {
  if (!id) return;
  const N = await loadNotifications();
  await N?.dismissNotificationAsync(id).catch(() => {});
}

/** One-off alert after `seconds` (break over, etc.). */
export async function scheduleAlert(seconds: number, title: string, body: string): Promise<string | null> {
  const N = await loadNotifications();
  if (!N || !(await ensureNotificationPermission())) return null;
  return N.scheduleNotificationAsync({
    content: { title, body, sound: "default" },
    trigger: { type: N.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(1, Math.round(seconds)), channelId: CHANNEL_ID },
  });
}
