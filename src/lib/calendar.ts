/**
 * calendar.ts
 * Two-way calendar link through the phone's own calendars (Google, Outlook,
 * iCloud... whatever is synced to the device) -- no extra sign-in, no OAuth
 * tokens on our servers, and it works offline.
 *
 *   read : today's events feed the Timeline and the capacity check
 *   write: "Block time" puts a focus block for a task into the calendar
 *
 * Off until the user turns it on (Settings → Calendar or the Timeline prompt),
 * which is when the permission is requested.
 */
import * as Calendar from "expo-calendar";
import { Platform } from "react-native";

export type CalendarEvent = {
  id: string;
  title: string;
  start: Date;
  end: Date;
  allDay: boolean;
  color?: string;
};

export async function requestCalendarAccess(): Promise<boolean> {
  try {
    const { status } = await Calendar.requestCalendarPermissionsAsync();
    return status === "granted";
  } catch {
    return false;
  }
}

export async function hasCalendarAccess(): Promise<boolean> {
  try {
    const { status } = await Calendar.getCalendarPermissionsAsync();
    return status === "granted";
  } catch {
    return false;
  }
}

/** Events overlapping the given local day, all calendars, sorted by start. */
export async function eventsForDay(day: Date): Promise<CalendarEvent[]> {
  if (!(await hasCalendarAccess())) return [];
  const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  const colorById = new Map(calendars.map((c) => [c.id, c.color]));
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  const end = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
  const events = await Calendar.getEventsAsync(calendars.map((c) => c.id), start, end);
  return events
    .filter((e) => e.status !== Calendar.EventStatus.CANCELED)
    .map((e) => ({
      id: e.id,
      title: e.title || "Busy",
      start: new Date(e.startDate),
      end: new Date(e.endDate),
      allDay: !!e.allDay,
      color: colorById.get(e.calendarId),
    }))
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}

async function writableCalendarId(): Promise<string | null> {
  if (Platform.OS === "ios") {
    try {
      return (await Calendar.getDefaultCalendarAsync()).id;
    } catch {
      // fall through
    }
  }
  const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  const writable = calendars.filter((c) => c.allowsModifications);
  return (writable.find((c) => c.isPrimary) ?? writable[0])?.id ?? null;
}

/** Adds "Focus: <task>" to the primary calendar. Returns false if not possible. */
export async function blockFocusTime(title: string, start: Date, minutes: number): Promise<boolean> {
  if (!(await hasCalendarAccess()) && !(await requestCalendarAccess())) return false;
  const calendarId = await writableCalendarId();
  if (!calendarId) return false;
  await Calendar.createEventAsync(calendarId, {
    title: `Focus: ${title}`,
    startDate: start,
    endDate: new Date(start.getTime() + minutes * 60000),
    notes: "Blocked with Flow",
    alarms: [],
  });
  return true;
}
