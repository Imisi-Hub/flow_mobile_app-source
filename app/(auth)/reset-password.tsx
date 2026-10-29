import React, { useState } from "react";
import { Alert } from "react-native";
import { router } from "expo-router";
import { AuthScreen, AuthField, AuthButton } from "@/src/features/auth/AuthForm";
import { updatePassword } from "@/src/lib/supabase";
import { useAuth } from "@/src/features/auth/AuthProvider";

const MIN_PASSWORD_LENGTH = 8;

/**
 * Reached from the reset-password email (via auth-callback, which has already
 * exchanged the link's code for a session) or from Settings → Change password.
 */
export default function ResetPasswordScreen() {
  const { status } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSave() {
    if (status !== "signedIn") {
      Alert.alert("Link expired", "Request a new reset link and try again.");
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      Alert.alert("Weak password", `Use at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirm) {
      Alert.alert("Password mismatch", "Both passwords must match.");
      return;
    }
    try {
      setLoading(true);
      await updatePassword(password);
      Alert.alert("Password updated", "You're all set.", [
        { text: "OK", onPress: () => router.replace("/(tabs)/dashboard") },
      ]);
    } catch (err: unknown) {
      Alert.alert("Couldn't update password", err instanceof Error ? err.message : "Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScreen title="Choose a new password" subtitle={`At least ${MIN_PASSWORD_LENGTH} characters.`}>
      <AuthField
        id="reset-password"
        label="New password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        returnKeyType="next"
      />
      <AuthField
        id="reset-confirm"
        label="Confirm password"
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
        autoComplete="new-password"
        returnKeyType="done"
        onSubmitEditing={handleSave}
      />
      <AuthButton id="reset-save" label="Save password" onPress={handleSave} loading={loading} />
    </AuthScreen>
  );
}
