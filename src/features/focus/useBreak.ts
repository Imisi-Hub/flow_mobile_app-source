/**
 * useBreak.ts
 * Recovery breaks between focus blocks. Same wall-clock approach as the focus
 * timer (survives backgrounding / closing the app), stored in kv, with a
 * "break's over" notification.
 *
 * Suggested length follows the block: 5 min after short sessions, 10 after
 * 45-ish, a 20-minute recovery after ultradian (90-min) blocks.
 */
import { useCallback, useEffect, useState } from "react";
import { getKv, setKv } from "@/src/lib/sqlite";
import { cancelNotification, scheduleAlert } from "@/src/lib/notifications";
import { haptic } from "@/src/lib/haptics";

const KV_KEY = "focus.break";
type BreakState = { endsAt: number; minutes: number; notificationId: string | null } | null;

export function suggestedBreakMinutes(focusMinutes: number): number {
  if (focusMinutes >= 75) return 20;
  if (focusMinutes >= 40) return 10;
  return 5;
}

function load(): BreakState {
  try {
    const raw = getKv(KV_KEY);
    const v = raw ? (JSON.parse(raw) as BreakState) : null;
    return v && v.endsAt > Date.now() ? v : null;
  } catch {
    return null;
  }
}

export function useBreak() {
  const [state, setState] = useState<BreakState>(load);
  const [now, setNow] = useState(() => Date.now());

  const save = useCallback((next: BreakState) => {
    setKv(KV_KEY, JSON.stringify(next));
    setState(next);
  }, []);

  useEffect(() => {
    if (!state) return;
    const id = setInterval(() => {
      const t = Date.now();
      if (t >= state.endsAt) {
        haptic.success();
        save(null);
      } else setNow(t);
    }, 1000);
    return () => clearInterval(id);
  }, [state, save]);

  const start = useCallback(
    async (minutes: number) => {
      const endsAt = Date.now() + minutes * 60_000;
      haptic.tap();
      setNow(Date.now());
      save({ endsAt, minutes, notificationId: null });
      const notificationId = await scheduleAlert(minutes * 60, "Break's over", "Ready for the next focus block?").catch(() => null);
      save({ endsAt, minutes, notificationId });
    },
    [save]
  );

  const stop = useCallback(() => {
    cancelNotification(state?.notificationId);
    save(null);
  }, [state, save]);

  return {
    active: !!state,
    minutes: state?.minutes ?? 0,
    secondsLeft: state ? Math.max(0, Math.ceil((state.endsAt - now) / 1000)) : 0,
    start,
    stop,
  };
}
