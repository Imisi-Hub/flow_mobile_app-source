/**
 * profile.tsx
 * Profile photo (from Google sign-in, when there is one) and display name.
 * The name lives in auth user metadata, which drives initials immediately,
 * and is mirrored to public.profiles.
 */
import React, { useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import { router } from "expo-router";
import { AuthField, AuthButton } from "@/src/features/auth/AuthForm";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { Avatar } from "@/src/components/Avatar";
import { showToast } from "@/src/components/Toast";
import { supabase } from "@/src/lib/supabase";
import { LIMITS, validate } from "@/src/lib/validation";
import { FontFamily, FontSize, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";

export default function ProfileScreen() {
  const { styles } = useTheme(makeStyles);
  const auth = useAuth();
  const [name, setName] = useState(auth.status === "signedIn" ? auth.displayName : "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const provider = auth.user?.app_metadata?.provider;

  async function handleSave() {
    const n = validate.displayName(name);
    if (!n.ok) {
      setError(n.error);
      return;
    }
    try {
      setSaving(true);
      const { error: err } = await supabase.auth.updateUser({ data: { display_name: n.value } });
      if (err) throw err;
      if (auth.user) {
        await supabase
          .from("profiles")
          .update({ display_name: n.value, updated_at: new Date().toISOString() })
          .eq("id", auth.user.id);
      }
      showToast("Name updated");
      router.back();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Couldn't save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Avatar uri={auth.avatarUrl} initials={auth.initials} size={72} />
        <View style={styles.headerText}>
          <Text style={styles.email}>{auth.user?.email}</Text>
          {provider && provider !== "email" ? (
            <Text style={styles.provider}>
              Signed in with {provider === "google" ? "Google" : provider === "apple" ? "Apple" : provider}
              {auth.avatarUrl ? " · photo from your account" : ""}
            </Text>
          ) : null}
        </View>
      </View>
      <AuthField
        id="profile-name"
        label="Name"
        value={name}
        onChangeText={(v) => {
          setName(v);
          if (error) setError(null);
        }}
        autoCapitalize="words"
        autoComplete="name"
        maxLength={LIMITS.displayName}
        returnKeyType="done"
        onSubmitEditing={handleSave}
        error={error}
      />
      <AuthButton id="profile-save" label="Save" onPress={handleSave} loading={saving} />
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: Colors.background, padding: Spacing.xl, gap: Spacing.lg },
    header: { flexDirection: "row", alignItems: "center", gap: Spacing.base },
    headerText: { flex: 1, gap: Spacing.xxs },
    email: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textPrimary },
    provider: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, color: Colors.textSecondary },
  });
