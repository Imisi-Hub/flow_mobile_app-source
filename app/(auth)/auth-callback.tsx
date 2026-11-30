/**
 * auth-callback.tsx
 * Landing route for Supabase email links (signup confirmation, password
 * reset). PKCE links arrive as ?code=...; we exchange it for a session, then
 * continue to `next` (reset-password) or Today.
 */
import React, { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { ActivityIndicator } from "react-native";
import { AuthScreen, AuthLink } from "@/src/features/auth/AuthForm";
import { isOAuthInFlight, supabase } from "@/src/lib/supabase";
import { useTheme } from "@/src/features/theme/ThemeProvider";

export default function AuthCallbackScreen() {
  const { Colors } = useTheme();
  const params = useLocalSearchParams<{
    code?: string;
    next?: string;
    error_description?: string;
  }>();
  const [exchangeError, setExchangeError] = useState<string | null>(null);
  const error =
    params.error_description ??
    (params.code ? exchangeError : "This link is missing its sign-in code.");

  useEffect(() => {
    if (!params.code) return;
    const done = () => router.replace(params.next === "reset-password" ? "/(auth)/reset-password" : "/(tabs)/dashboard");
    // Google / Apple sign-in exchanges its own code; this route just waits for it
    if (isOAuthInFlight()) {
      const { data } = supabase.auth.onAuthStateChange((_e, session) => {
        if (session) {
          data.subscription.unsubscribe();
          done();
        }
      });
      return () => data.subscription.unsubscribe();
    }
    supabase.auth.exchangeCodeForSession(params.code).then(async ({ error: err }) => {
      if (err && !(await supabase.auth.getSession()).data.session) {
        setExchangeError(err.message);
        return;
      }
      done();
    });
  }, [params.code, params.next]);

  if (error) {
    return (
      <AuthScreen
        title="Link didn't work"
        subtitle={`${error} Links expire after a while and can only be used once.`}
        footer={
          <AuthLink
            id="callback-back"
            label="Back to sign in"
            onPress={() => router.replace("/(auth)/sign-in")}
          />
        }
      >
        {null}
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title="Signing you in…">
      <ActivityIndicator color={Colors.primary} />
    </AuthScreen>
  );
}
