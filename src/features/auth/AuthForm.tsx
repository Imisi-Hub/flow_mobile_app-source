/**
 * AuthForm.tsx
 * Shared building blocks for the smaller auth screens (forgot / reset
 * password, callback). Visually matches sign-in.tsx.
 */
import React from "react";
import {
  View,
  Text,
  TextInput,
  TextInputProps,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
} from "react-native";
import { FontFamily, FontSize, Spacing, Radius, Shadows, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";

export function AuthScreen({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const { styles } = useTheme(makeStyles);
  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <View style={styles.heading}>
            <Text style={styles.title} accessibilityRole="header">{title}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
          {children}
        </View>
        {footer}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function AuthField({ label, error, ...input }: TextInputProps & { label: string; error?: string | null }) {
  const { Colors, styles } = useTheme(makeStyles);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label.toUpperCase()}</Text>
      <TextInput
        style={[styles.input, error ? { borderColor: Colors.error } : null]}
        placeholderTextColor={Colors.textTertiary}
        accessibilityLabel={label}
        accessibilityHint={error ?? undefined}
        {...input}
      />
      {error ? (
        <Text style={{ fontFamily: FontFamily.bodyMedium, fontSize: FontSize.sm, color: Colors.error }} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function AuthButton({
  label,
  onPress,
  loading,
  id,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  id?: string;
}) {
  const { Colors, styles } = useTheme(makeStyles);
  return (
    <TouchableOpacity
      id={id}
      style={[styles.button, loading && styles.buttonDisabled]}
      onPress={onPress}
      disabled={loading}
      activeOpacity={0.88}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: !!loading, disabled: !!loading }}
    >
      {loading ? (
        <ActivityIndicator color={Colors.textOnPrimary} />
      ) : (
        <Text style={styles.buttonText}>{label}</Text>
      )}
    </TouchableOpacity>
  );
}

export function AuthLink({ label, onPress, id }: { label: string; onPress: () => void; id?: string }) {
  const { styles } = useTheme(makeStyles);
  return (
    <TouchableOpacity
      id={id}
      onPress={onPress}
      style={styles.link}
      accessibilityRole="link"
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    >
      <Text style={styles.linkText}>{label}</Text>
    </TouchableOpacity>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.page,
    gap: Spacing.xl,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xxl,
    padding: Spacing.xl,
    gap: Spacing.lg,
    ...Shadows.md,
  },
  heading: {
    gap: Spacing.xs,
  },
  title: {
    fontFamily: FontFamily.headingSemiBold,
    fontSize: FontSize.xl,
    color: Colors.textPrimary,
  },
  subtitle: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.sm,
    lineHeight: FontSize.sm * 1.5,
    color: Colors.textSecondary,
  },
  field: {
    gap: Spacing.xs,
  },
  label: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.xs,
    letterSpacing: 1.5,
    color: Colors.textTertiary,
  },
  input: {
    minHeight: 52,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceWarm,
    paddingHorizontal: Spacing.base,
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.base,
    color: Colors.textPrimary,
  },
  button: {
    minHeight: 52,
    borderRadius: Radius.xl,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
    ...Shadows.sm,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.base,
    color: Colors.textOnPrimary,
    letterSpacing: 0.5,
  },
  link: {
    alignSelf: "center",
    minHeight: 44,
    justifyContent: "center",
  },
  linkText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.sm,
    color: Colors.primaryText,
  },
});
