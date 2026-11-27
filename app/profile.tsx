/**
 * profile.tsx
 * Edit display name (signed-in users). Stored in auth user metadata, which
 * drives initials immediately, and mirrored to public.profiles.
 */
import React, { useState } from "react";
import { Alert, View, Text, StyleSheet } from "react-native";
import { router } from "expo-router";
import { AuthField, AuthButton } from "@/src/features/auth/AuthForm";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { supabase } from "@/src/lib/supabase";
import { FontFamily, FontSize, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";

export default function ProfileScreen() {
  const { styles } = useTheme(makeStyles);
  const auth = useAuth();
  const [name, setName] = useState(auth.status === "signedIn" ? auth.displayName : "");
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    const displayName = name.trim();
    if (!displayName) {
      Alert.alert("Add a name", "This is how Flow greets you.");
      return;
    }
    try {
      setSaving(true);
      const { error } = await supabase.auth.updateUser({ data: { display_name: displayName } });
      if (error) throw error;
      if (auth.user) {
        await supabase
          .from("profiles")
          .update({ display_name: displayName, updated_at: new Date().toISOString() })
          .eq("id", auth.user.id);
      }
      router.back();
    } catch (err: unknown) {
      Alert.alert("Couldn't save", err instanceof Error ? err.message : "Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.root}>
      <AuthField
        id="profile-name"
        label="Name"
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        autoComplete="name"
        maxLength={80}
        returnKeyType="done"
        onSubmitEditing={handleSave}
      />
      <Text style={styles.email}>{auth.user?.email}</Text>
      <AuthButton id="profile-save" label="Save" onPress={handleSave} loading={saving} />
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
    padding: Spacing.xl,
    gap: Spacing.lg,
  },
  email: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
});
