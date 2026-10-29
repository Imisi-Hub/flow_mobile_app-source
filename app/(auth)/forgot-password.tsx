import React, { useState } from "react";
import { Alert } from "react-native";
import { router } from "expo-router";
import { AuthScreen, AuthField, AuthButton, AuthLink } from "@/src/features/auth/AuthForm";
import { sendPasswordReset } from "@/src/lib/supabase";

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSend() {
    const trimmed = email.trim();
    if (!trimmed) {
      Alert.alert("Missing email", "Enter the email you signed up with.");
      return;
    }
    try {
      setLoading(true);
      await sendPasswordReset(trimmed);
      // Same message whether or not the account exists (no account probing)
      Alert.alert(
        "Check your email",
        `If an account exists for ${trimmed}, a reset link is on its way.`,
        [{ text: "OK", onPress: () => router.back() }]
      );
    } catch (err: unknown) {
      Alert.alert("Couldn't send link", err instanceof Error ? err.message : "Please try again.");
    } finally {
      setLoading(false);
    }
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
        onChangeText={setEmail}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        returnKeyType="send"
        onSubmitEditing={handleSend}
      />
      <AuthButton id="forgot-send" label="Send reset link" onPress={handleSend} loading={loading} />
    </AuthScreen>
  );
}
