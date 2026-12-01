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
  waterGoal: "pref.waterGoal",
  workdayEnd: "pref.workdayEnd",
  calendar: "pref.calendar",
  energyPeak: "pref.energyPeak",
  todayView: "pref.todayView",
  hydrationReminders: "pref.hydrationReminders",
} as const;

// Gentle nudges spread over the working day
const HYDRATION_TIMES = [
  { id: "reminder.water.1", hour: 10, minute: 30 },
  { id: "reminder.water.2", hour: 13, minute: 30 },
  { id: "reminder.water.3", hour: 16, minute: 0 },
];

export type EnergyPeak = "morning" | "afternoon" | "evening";
export type TodayView = "list" | "timeline" | "matrix";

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

  /** Glasses of water per day (1..20, default 8). */
  waterGoal(): number {
    const v = Number(getKv(KEYS.waterGoal));
    return Number.isInteger(v) && v >= 1 && v <= 20 ? v : 8;
  },
  setWaterGoal(glasses: number) {
    setKv(KEYS.waterGoal, String(glasses));
  },

  /** "HH:MM" when the working day ends -- the capacity check plans up to it. */
  workdayEnd(): string {
    const v = getKv(KEYS.workdayEnd);
    return v && /^\d{2}:\d{2}$/.test(v) ? v : "18:00";
  },
  setWorkdayEnd(time: string) {
    setKv(KEYS.workdayEnd, time);
  },

  /** Show phone calendar events on Today (permission asked when turned on). */
  calendar: () => bool(KEYS.calendar),
  setCalendar(on: boolean) {
    setKv(KEYS.calendar, on ? "1" : "0");
  },

  energyPeak(): EnergyPeak | null {
    const v = getKv(KEYS.energyPeak);
    return v === "morning" || v === "afternoon" || v === "evening" ? v : null;
  },
  setEnergyPeak(peak: EnergyPeak) {
    setKv(KEYS.energyPeak, peak);
  },

  hydrationReminders: () => bool(KEYS.hydrationReminders),
  async setHydrationReminders(on: boolean): Promise<boolean> {
    for (const r of HYDRATION_TIMES) {
      if (on) {
        const ok = await setDailyReminder(r.id, r.hour, r.minute, "Water break", "A glass of water now keeps your focus sharp.");
        if (!ok) return false;
      } else {
        await clearDailyReminder(r.id);
      }
    }
    setKv(KEYS.hydrationReminders, on ? "1" : "0");
    return true;
  },

  todayView(): TodayView {
    const v = getKv(KEYS.todayView);
    return v === "timeline" || v === "matrix" ? v : "list";
  },
  setTodayView(view: TodayView) {
    setKv(KEYS.todayView, view);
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
        "Your morning briefing",
        "Two minutes: check your energy, protect what matters, keep today realistic."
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
