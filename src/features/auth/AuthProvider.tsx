/**
 * AuthProvider.tsx
 *
 * Guest-first auth: the app is fully usable without an account (data lives in
 * local SQLite). Signing in only turns on sync. So there is no route gate --
 * screens read `status` to decide what to offer ("Sign in to sync" etc.).
 *
 * status:
 *   "loading"  -- restoring a persisted session on launch
 *   "guest"    -- no session; local-only
 *   "signedIn" -- session present; sync enabled
 */
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "@/src/lib/supabase";
import { getInitials } from "@/src/lib/initials";
import { LOCAL_OWNER, adoptGuestData, clearLocalData } from "@/src/lib/sqlite";
import { emitLocalChange, ensureDefaultDomains, getOwner, setOwner } from "@/src/data/repo";
import { analytics } from "@/src/lib/analytics";

type AuthStatus = "loading" | "guest" | "signedIn";

type AuthContextValue = {
  status: AuthStatus;
  session: Session | null;
  user: User | null;
  /** Profile name if signed in, otherwise a neutral guest label. */
  displayName: string;
  initials: string;
  /** Photo from the identity provider (Google), if any. */
  avatarUrl: string | null;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function nameFor(user: User | null): string {
  const meta = user?.user_metadata?.display_name ?? user?.user_metadata?.full_name ?? user?.user_metadata?.name;
  if (typeof meta === "string" && meta.trim()) return meta.trim();
  if (user?.email) return user.email.split("@")[0];
  return "Guest";
}

/** Google puts the photo in avatar_url / picture; only https URLs are used. */
function avatarFor(user: User | null): string | null {
  const m = user?.user_metadata ?? {};
  const url = m.avatar_url ?? m.picture;
  return typeof url === "string" && url.startsWith("https://") ? url : null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<AuthStatus>(isSupabaseConfigured ? "loading" : "guest");

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setStatus(data.session ? "signedIn" : "guest");
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setStatus(next ? "signedIn" : "guest");
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Local data ownership follows the session:
  //   guest -> signed in : guest rows are adopted by the account (then synced)
  //   signed in -> out   : that account's local copy is wiped from the device
  const userId = session?.user.id ?? null;
  useEffect(() => {
    if (status === "loading") return;
    const previous = getOwner();
    if (userId) {
      if (previous === LOCAL_OWNER) adoptGuestData(userId);
      setOwner(userId);
      // Anonymous account id only -- never the email
      analytics.identify(userId);
    } else {
      if (previous !== LOCAL_OWNER) {
        clearLocalData();
        analytics.reset();
      }
      setOwner(LOCAL_OWNER);
    }
    ensureDefaultDomains();
    emitLocalChange();
  }, [status, userId]);

  const value = useMemo<AuthContextValue>(() => {
    const user = session?.user ?? null;
    const displayName = nameFor(user);
    return {
      status,
      session,
      user,
      displayName,
      initials: user ? getInitials(displayName) : "",
      avatarUrl: avatarFor(user),
    };
  }, [session, status]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
