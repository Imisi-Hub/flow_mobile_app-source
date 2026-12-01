/**
 * useFocusTimer.ts
 * Wall-clock Pomodoro timer. Instead of counting ticks (which drift and stop
 * when the app is backgrounded), it stores when the session will end and
 * derives the remaining time from Date.now(). The running session is saved
 * in SQLite (kv) so it survives the app being closed.
 *
 * Every session that reaches 1+ focused minute is recorded in focus_sessions:
 *   completes        -> interrupted = false
 *   skipped / reset  -> interrupted = true
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { getKv, setKv } from "@/src/lib/sqlite";
import { recordFocusSession } from "@/src/data/repo";
import { cancelNotification, dismissOngoing, scheduleSessionEnd, showOngoing } from "@/src/lib/notifications";
import { haptic } from "@/src/lib/haptics";
import { analytics } from "@/src/lib/analytics";

const KV_KEY = "focus.session";
const MIN_RECORD_SECONDS = 60;

type Phase = "idle" | "running" | "paused" | "complete";

type Persisted = {
  phase: Phase;
  presetMinutes: number;
  taskId: string | null;
  startedAt: string | null; // first start, ISO
  endsAt: number | null;    // epoch ms while running
  remainingMs: number;      // while paused / idle
  notificationId: string | null;
  ongoingId?: string | null; // persistent "in session" notification
};

const fresh = (presetMinutes: number): Persisted => ({
  phase: "idle",
  presetMinutes,
  taskId: null,
  startedAt: null,
  endsAt: null,
  remainingMs: presetMinutes * 60_000,
  notificationId: null,
});

function load(defaultMinutes: number): Persisted {
  try {
    const raw = getKv(KV_KEY);
    return raw ? (JSON.parse(raw) as Persisted) : fresh(defaultMinutes);
  } catch {
    return fresh(defaultMinutes);
  }
}

const clock = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export function useFocusTimer(defaultMinutes: number, options: { silent: boolean; taskTitle?: (id: string | null) => string | null }) {
  const [s, setS] = useState<Persisted>(() => load(defaultMinutes));
  const [now, setNow] = useState(() => Date.now());
  const silentRef = useRef(options.silent);
  const titleRef = useRef(options.taskTitle);
  useEffect(() => {
    silentRef.current = options.silent;
    titleRef.current = options.taskTitle;
  }, [options.silent, options.taskTitle]);

  const save = useCallback((next: Persisted) => {
    setKv(KV_KEY, JSON.stringify(next));
    setS(next);
  }, []);

  const remainingMs = s.phase === "running" && s.endsAt ? Math.max(0, s.endsAt - now) : s.remainingMs;
  const totalMs = s.presetMinutes * 60_000;

  const record = useCallback(
    (state: Persisted, remaining: number, interrupted: boolean, endedAt = new Date()) => {
      const focusedSeconds = (state.presetMinutes * 60_000 - remaining) / 1000;
      if (!state.startedAt || focusedSeconds < MIN_RECORD_SECONDS) return;
      analytics.track(interrupted ? "focus_ended_early" : "focus_completed", {
        minutes: Math.round(focusedSeconds / 60),
        preset_minutes: state.presetMinutes,
        has_task: !!state.taskId,
      });
      recordFocusSession({
        task_id: state.taskId,
        preset_minutes: state.presetMinutes,
        duration_seconds: focusedSeconds,
        started_at: state.startedAt,
        ended_at: endedAt.toISOString(),
        interrupted,
      });
    },
    []
  );

  // Tick while running (also on return to the foreground). Completion is
  // detected here too -- including sessions that ended while the app was closed.
  useEffect(() => {
    if (s.phase !== "running" || !s.endsAt) return;
    const endsAt = s.endsAt;
    const tick = () => {
      const t = Date.now();
      if (t >= endsAt) {
        record(s, 0, false, new Date(endsAt));
        dismissOngoing(s.ongoingId);
        haptic.success();
        save({ ...s, phase: "complete", endsAt: null, remainingMs: 0, notificationId: null, ongoingId: null });
      } else {
        setNow(t);
      }
    };
    const id = setInterval(tick, 500);
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "active") tick();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [s, record, save]);

  const start = useCallback(
    async (taskId: string | null) => {
      const base = s.phase === "complete" ? fresh(s.presetMinutes) : s;
      const resuming = base.phase === "paused";
      const endsAt = Date.now() + base.remainingMs;
      const running: Persisted = {
        ...base,
        phase: "running",
        // a paused session keeps its task; a new one uses the chosen task
        taskId: resuming ? base.taskId : taskId,
        startedAt: base.startedAt ?? new Date().toISOString(),
        endsAt,
      };
      haptic.firm();
      setNow(Date.now());
      save(running);
      if (!resuming) analytics.track("focus_started", { preset_minutes: base.presetMinutes, has_task: !!running.taskId });
      const title = titleRef.current?.(running.taskId) ?? null;
      const [notificationId, ongoingId] = await Promise.all([
        scheduleSessionEnd(base.remainingMs / 1000, silentRef.current).catch(() => null),
        showOngoing(title ? `Focusing on ${title}` : "Focus session", `Until ${clock(endsAt)} · stay with it`).catch(() => null),
      ]);
      save({ ...running, notificationId, ongoingId });
    },
    [s, save]
  );

  const pause = useCallback(() => {
    if (s.phase !== "running") return;
    cancelNotification(s.notificationId);
    dismissOngoing(s.ongoingId);
    haptic.tap();
    save({ ...s, phase: "paused", endsAt: null, remainingMs, notificationId: null, ongoingId: null });
  }, [s, remainingMs, save]);

  /** Back to a full, unstarted timer; partial focus is logged as interrupted. */
  const reset = useCallback(() => {
    cancelNotification(s.notificationId);
    dismissOngoing(s.ongoingId);
    if (s.phase === "running" || s.phase === "paused") record(s, remainingMs, true);
    save(fresh(s.presetMinutes));
  }, [s, remainingMs, record, save]);

  /** End early: log what was focused and show "complete". */
  const skip = useCallback(() => {
    if (s.phase !== "running" && s.phase !== "paused") return;
    cancelNotification(s.notificationId);
    dismissOngoing(s.ongoingId);
    record(s, remainingMs, true);
    save({ ...s, phase: "complete", endsAt: null, remainingMs: 0, notificationId: null, ongoingId: null });
  }, [s, remainingMs, record, save]);

  const setPreset = useCallback(
    (minutes: number) => {
      if (s.phase === "running" || s.phase === "paused") return;
      save(fresh(minutes));
    },
    [s.phase, save]
  );

  return {
    phase: s.phase,
    presetMinutes: s.presetMinutes,
    /** Task of the running / paused / just-finished session. */
    taskId: s.taskId,
    secondsLeft: Math.ceil(remainingMs / 1000),
    progress: totalMs ? 1 - remainingMs / totalMs : 0,
    sessionStarted: s.phase === "running" || s.phase === "paused",
    start,
    pause,
    reset,
    skip,
    setPreset,
  };
}
