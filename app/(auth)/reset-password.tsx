import React, { useState } from "react";
import { router } from "expo-router";
import { AuthScreen, AuthField, AuthButton } from "@/src/features/auth/AuthForm";
import { updatePassword } from "@/src/lib/supabase";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { showToast } from "@/src/components/Toast";
import { LIMITS, validate } from "@/src/lib/validation";

/**
 * Reached from the reset-password email (via auth-callback, which has already
 * exchanged the link's code for a session) or from Settings → Change password.
 */
export default function ResetPasswordScreen() {
  const { status } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});

  async function handleSave() {
    if (status !== "signedIn") {
      setErrors({ password: "This link has expired. Request a new reset link and try again." });
      return;
    }
    const pw = validate.newPassword(password);
    const mismatch = pw.ok && password !== confirm ? "Both passwords must match." : undefined;
    setErrors({ password: pw.ok ? undefined : pw.error, confirm: mismatch });
    if (!pw.ok || mismatch) return;
    try {
      setLoading(true);
      await updatePassword(password);
      showToast("Password updated");
      router.replace("/(tabs)/dashboard");
    } catch (err: unknown) {
      setErrors({ password: err instanceof Error ? err.message : "Couldn't update the password. Please try again." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScreen title="Choose a new password" subtitle={`At least ${LIMITS.passwordMin} characters, with a letter and a number.`}>
      <AuthField
        id="reset-password"
        label="New password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        returnKeyType="next"
        maxLength={LIMITS.passwordMax}
        error={errors.password}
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
        maxLength={LIMITS.passwordMax}
        error={errors.confirm}
      />
      <AuthButton id="reset-save" label="Save password" onPress={handleSave} loading={loading} />
    </AuthScreen>
  );
}
