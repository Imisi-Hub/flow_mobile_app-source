/**
 * SyncProvider.tsx
 * Decides *when* to sync (engine.ts decides *how*). Only active when signed in.
 *   - on sign-in / app launch with a session
 *   - when the app returns to the foreground
 *   - when the network comes back
 *   - 2 s after the last local edit (debounced)
 */
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { onLocalChange } from "@/src/data/repo";
import { countDirty, syncNow } from "./engine";

export type SyncState = "off" | "idle" | "syncing" | "offline" | "error";

type SyncContextValue = {
  state: SyncState;
  lastSyncedAt: Date | null;
  pending: number;
  error: string | null;
  /** Run a cycle now; resolves when finished (throws on failure). */
  sync: () => Promise<void>;
};

const SyncContext = createContext<SyncContextValue | null>(null);

const DEBOUNCE_MS = 2000;

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const enabled = status === "signedIn";
  const [state, setState] = useState<SyncState>("idle");
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const online = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sync = useCallback(async () => {
    if (!enabled) return;
    if (!online.current) {
      setState("offline");
      setPending(countDirty());
      return;
    }
    setState("syncing");
    try {
      await syncNow();
      setLastSyncedAt(new Date());
      setError(null);
      setState("idle");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
      setState("error");
      throw e;
    } finally {
      setPending(countDirty());
    }
  }, [enabled]);

  // Background triggers swallow errors (state already shows them)
  const syncQuietly = useCallback(() => {
    sync().catch(() => {});
  }, [sync]);

  useEffect(() => {
    if (!enabled) return;
    // First sync right after sign-in / launch (next tick)
    timer.current = setTimeout(syncQuietly, 0);

    const unsubscribeLocal = onLocalChange((source) => {
      if (source !== "user") return;
      setPending(countDirty());
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(syncQuietly, DEBOUNCE_MS);
    });
    const appState = AppState.addEventListener("change", (s) => {
      if (s === "active") syncQuietly();
    });
    const unsubscribeNet = NetInfo.addEventListener((net) => {
      const wasOnline = online.current;
      online.current = !!net.isConnected && net.isInternetReachable !== false;
      if (online.current && !wasOnline) syncQuietly();
      if (!online.current) setState("offline");
    });

    return () => {
      unsubscribeLocal();
      appState.remove();
      unsubscribeNet();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [enabled, syncQuietly]);

  return (
    <SyncContext.Provider value={{ state: enabled ? state : "off", lastSyncedAt, pending, error, sync }}>
      {children}
    </SyncContext.Provider>
  );
}

export function useSync(): SyncContextValue {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error("useSync must be used inside <SyncProvider>");
  return ctx;
}
