// Must run before supabase-js: secure PKCE needs crypto.subtle + getRandomValues
import "./cryptoPolyfill";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { AppState } from "react-native";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";

// Closes the auth browser tab on web after a redirect (no-op on native)
WebBrowser.maybeCompleteAuthSession();

// ─── Supabase Client ──────────────────────────────────────────────────────────
//
// Credentials are read from environment variables only — never hardcoded.
// Populate a `.env` file at the project root (gitignored) with:
//
//   EXPO_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
//   EXPO_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
//
// The EXPO_PUBLIC_ prefix makes these available at runtime via process.env
// in the Expo managed workflow without any extra build config.

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    "[Supabase] Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY. " +
      "Create a .env file at the project root. Auth features will not work."
  );
}

export const isSupabaseConfigured = !!supabaseUrl && !!supabaseAnonKey;

export const supabase = createClient(
  supabaseUrl ?? "https://placeholder.supabase.co",
  supabaseAnonKey ?? "placeholder-anon-key",
  {
    auth: {
      // Use AsyncStorage for session persistence across app restarts.
      // This is the recommended adapter for React Native / Expo.
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      // PKCE: email links come back with a one-time ?code= that we exchange
      flowType: "pkce",
    },
  }
);

// Only refresh tokens while the app is in the foreground (Supabase guidance
// for React Native -- avoids refresh storms from backgrounded apps).
AppState.addEventListener("change", (state) => {
  if (state === "active") supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

/**
 * Where Supabase email links (confirm signup, reset password) send the user.
 * flow://auth-callback in builds; exp://.../--/auth-callback in Expo Go.
 * Both patterns must be in Supabase → Authentication → URL Configuration.
 */
export const AUTH_REDIRECT_URL = Linking.createURL("auth-callback");

// ─── Auth Helpers ─────────────────────────────────────────────────────────────

export type OAuthProvider = "google" | "apple";

let oauthInFlight = false;
/** True while a Google / Apple sign-in is exchanging its code (see auth-callback). */
export const isOAuthInFlight = () => oauthInFlight;

/**
 * "Continue with Google / Apple". Opens the provider in an in-app browser tab
 * (PKCE), then exchanges the returned code for a session -- no passwords, no
 * provider tokens stored by the app. Returns "cancelled" if the user backs out.
 */
export async function signInWithProvider(provider: OAuthProvider): Promise<"ok" | "cancelled"> {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: AUTH_REDIRECT_URL,
      skipBrowserRedirect: true,
      // let people pick which Google account to use
      queryParams: provider === "google" ? { prompt: "select_account" } : undefined,
    },
  });
  if (error) throw error;
  oauthInFlight = true;
  try {
    const result = await WebBrowser.openAuthSessionAsync(data.url, AUTH_REDIRECT_URL);
    if (result.type !== "success") return "cancelled";
    const { queryParams } = Linking.parse(result.url);
    const failure = queryParams?.error_description ?? queryParams?.error;
    if (failure) throw new Error(String(failure));
    const code = queryParams?.code;
    if (typeof code !== "string") throw new Error("Sign-in didn't return a code. Please try again.");
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    // The deep link may also have reached auth-callback first; a session means we're done
    if (exchangeError && !(await supabase.auth.getSession()).data.session) throw exchangeError;
    return "ok";
  } finally {
    oauthInFlight = false;
  }
}

/** Plain-language message for a failed social sign-in. */
export function oauthErrorMessage(provider: OAuthProvider, err: unknown): string {
  const name = provider === "google" ? "Google" : "Apple";
  const msg = err instanceof Error ? err.message : "";
  if (/not enabled|unsupported provider|provider.*disabled/i.test(msg)) {
    return `${name} sign-in isn't switched on yet. Use email for now.`;
  }
  if (/network|fetch/i.test(msg)) return "No connection. Check your internet and try again.";
  return msg || `${name} sign-in failed. Please try again.`;
}

export async function signInWithEmail(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  return data;
}

export async function signUpWithEmail(email: string, password: string, displayName?: string) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: AUTH_REDIRECT_URL,
      // read by the handle_new_user trigger to fill profiles.display_name
      data: displayName ? { display_name: displayName } : undefined,
    },
  });
  if (error) throw error;
  return data;
}

export async function sendPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${AUTH_REDIRECT_URL}?next=reset-password`,
  });
  if (error) throw error;
}

export async function updatePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

/** Calls the delete_my_account() RPC; cascades to all of the user's rows. */
export async function deleteMyAccount() {
  const { error } = await supabase.rpc("delete_my_account");
  if (error) throw error;
  await supabase.auth.signOut({ scope: "local" });
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getCurrentUser() {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error) throw error;
  return user;
}

export async function getSession() {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();
  if (error) throw error;
  return session;
}
