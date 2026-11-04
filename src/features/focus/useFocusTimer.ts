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
import { cancelNotification, scheduleSessionEnd } from "@/src/lib/notifications";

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

export function useFocusTimer(defaultMinutes: number, options: { silent: boolean }) {
  const [s, setS] = useState<Persisted>(() => load(defaultMinutes));
  const [now, setNow] = useState(() => Date.now());
  const silentRef = useRef(options.silent);
  useEffect(() => {
    silentRef.current = options.silent;
  }, [options.silent]);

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
        save({ ...s, phase: "complete", endsAt: null, remainingMs: 0, notificationId: null });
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
      const endsAt = Date.now() + base.remainingMs;
      const running: Persisted = {
        ...base,
        phase: "running",
        taskId: base.taskId ?? taskId,
        startedAt: base.startedAt ?? new Date().toISOString(),
        endsAt,
      };
      setNow(Date.now());
      save(running);
      const notificationId = await scheduleSessionEnd(base.remainingMs / 1000, silentRef.current).catch(() => null);
      if (notificationId) save({ ...running, notificationId });
    },
    [s, save]
  );

  const pause = useCallback(() => {
    if (s.phase !== "running") return;
    cancelNotification(s.notificationId);
    save({ ...s, phase: "paused", endsAt: null, remainingMs, notificationId: null });
  }, [s, remainingMs, save]);

  /** Back to a full, unstarted timer; partial focus is logged as interrupted. */
  const reset = useCallback(() => {
    cancelNotification(s.notificationId);
    if (s.phase === "running" || s.phase === "paused") record(s, remainingMs, true);
    save(fresh(s.presetMinutes));
  }, [s, remainingMs, record, save]);

  /** End early: log what was focused and show "complete". */
  const skip = useCallback(() => {
    if (s.phase !== "running" && s.phase !== "paused") return;
    cancelNotification(s.notificationId);
    record(s, remainingMs, true);
    save({ ...s, phase: "complete", endsAt: null, remainingMs: 0, notificationId: null });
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
