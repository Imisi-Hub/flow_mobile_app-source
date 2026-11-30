import React, { useState } from "react";
import { Text } from "react-native";
import { router } from "expo-router";
import { AuthScreen, AuthField, AuthButton, AuthLink } from "@/src/features/auth/AuthForm";
import { sendPasswordReset } from "@/src/lib/supabase";
import { validate } from "@/src/lib/validation";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { FontFamily, FontSize } from "@/src/constants/theme";

export default function ForgotPasswordScreen() {
  const { Colors } = useTheme();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function handleSend() {
    const e = validate.email(email);
    if (!e.ok) {
      setError(e.error);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      await sendPasswordReset(e.value);
      // Same message whether or not the account exists (no account probing)
      setSentTo(e.value);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Couldn't send the link. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (sentTo) {
    return (
      <AuthScreen
        title="Check your email"
        subtitle={`If an account exists for ${sentTo}, a reset link is on its way. Open it on this phone.`}
        footer={<AuthLink id="forgot-back" label="Back to sign in" onPress={() => router.back()} />}
      >
        {null}
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      title="Reset your password"
      subtitle="We'll email you a link to choose a new one."
      footer={<AuthLink id="forgot-back" label="Back to sign in" onPress={() => router.back()} />}
    >
      <AuthField
        id="forgot-email"
        label="Email"
        value={email}
        onChangeText={(v) => {
          setEmail(v);
          if (error) setError(null);
        }}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        returnKeyType="send"
        onSubmitEditing={handleSend}
        error={error}
      />
      <AuthButton id="forgot-send" label="Send reset link" onPress={handleSend} loading={loading} />
      <Text style={{ fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, color: Colors.textTertiary }}>
        Signed up with Google or Apple? You don&apos;t have a Flow password — just continue with that account.
      </Text>
    </AuthScreen>
  );
}
