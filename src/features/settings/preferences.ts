/**
 * preferences.ts
 * Device preferences stored in the local kv table (not synced: reminders and
 * biometric lock are per-device by nature).
 */
import { getKv, setKv } from "@/src/lib/sqlite";
import { clearDailyReminder, setDailyReminder } from "@/src/lib/notifications";

export const SESSION_LENGTHS = [25, 45, 90] as const;

const KEYS = {
  sessionMinutes: "pref.sessionMinutes",
  focusReminder: "pref.focusReminder",
  dailySpark: "pref.dailySpark",
  biometricLock: "pref.biometricLock",
} as const;

// Reminder identifiers double as notification ids
const FOCUS_REMINDER = { id: "reminder.focus", hour: 9, minute: 30 };
const DAILY_SPARK = { id: "reminder.dailySpark", hour: 8, minute: 0 };

const bool = (key: string) => getKv(key) === "1";

export const preferences = {
  sessionMinutes(): number {
    const v = Number(getKv(KEYS.sessionMinutes));
    return (SESSION_LENGTHS as readonly number[]).includes(v) ? v : 25;
  },
  setSessionMinutes(minutes: number) {
    setKv(KEYS.sessionMinutes, String(minutes));
  },

  focusReminder: () => bool(KEYS.focusReminder),
  dailySpark: () => bool(KEYS.dailySpark),
  biometricLock: () => bool(KEYS.biometricLock),

  setBiometricLock(on: boolean) {
    setKv(KEYS.biometricLock, on ? "1" : "0");
  },

  /** Returns false if notification permission was refused. */
  async setFocusReminder(on: boolean): Promise<boolean> {
    if (on) {
      const ok = await setDailyReminder(
        FOCUS_REMINDER.id,
        FOCUS_REMINDER.hour,
        FOCUS_REMINDER.minute,
        "Time to focus",
        "One 25-minute session now keeps your streak alive."
      );
      if (!ok) return false;
    } else {
      await clearDailyReminder(FOCUS_REMINDER.id);
    }
    setKv(KEYS.focusReminder, on ? "1" : "0");
    return true;
  },

  async setDailySpark(on: boolean): Promise<boolean> {
    if (on) {
      const ok = await setDailyReminder(
        DAILY_SPARK.id,
        DAILY_SPARK.hour,
        DAILY_SPARK.minute,
        "Your Daily Spark",
        "What's the one thing that would make today a win?"
      );
      if (!ok) return false;
    } else {
      await clearDailyReminder(DAILY_SPARK.id);
    }
    setKv(KEYS.dailySpark, on ? "1" : "0");
    return true;
  },
};

export const REMINDER_TIMES = {
  focus: `${String(FOCUS_REMINDER.hour).padStart(2, "0")}:${String(FOCUS_REMINDER.minute).padStart(2, "0")}`,
  dailySpark: `${String(DAILY_SPARK.hour).padStart(2, "0")}:${String(DAILY_SPARK.minute).padStart(2, "0")}`,
};
