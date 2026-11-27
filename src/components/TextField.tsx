/**
 * TextField.tsx
 * Labelled input with inline validation message and optional counter --
 * errors appear under the field instead of in a blocking dialog.
 */
import React, { forwardRef } from "react";
import { View, Text, TextInput, StyleSheet, type TextInputProps } from "react-native";
import { FontFamily, FontSize, Radius, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";

type Props = TextInputProps & {
  label: string;
  error?: string | null;
  hint?: string;
  /** Show "12/300" when the value gets close to maxLength. */
  showCounter?: boolean;
};

export const TextField = forwardRef<TextInput, Props>(function TextField(
  { label, error, hint, showCounter, style, multiline, maxLength, value, ...input },
  ref
) {
  const { Colors, styles } = useTheme(makeStyles);
  const count = value?.length ?? 0;
  const nearLimit = showCounter && maxLength ? count > maxLength * 0.8 : false;
  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label.toUpperCase()}</Text>
        {nearLimit ? (
          <Text style={[styles.counter, count >= (maxLength ?? 0) && { color: Colors.error }]}>
            {count}/{maxLength}
          </Text>
        ) : null}
      </View>
      <TextInput
        ref={ref}
        style={[styles.input, multiline && styles.multiline, error ? styles.inputError : null, style]}
        placeholderTextColor={Colors.textTertiary}
        accessibilityLabel={label}
        accessibilityHint={error ?? hint}
        multiline={multiline}
        maxLength={maxLength}
        value={value}
        {...input}
      />
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
});

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    field: { gap: Spacing.sm },
    labelRow: { flexDirection: "row", justifyContent: "space-between" },
    label: {
      fontFamily: FontFamily.bodySemiBold,
      fontSize: FontSize.xs,
      letterSpacing: 1.5,
      color: Colors.textTertiary,
    },
    counter: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.xs, color: Colors.textTertiary },
    input: {
      minHeight: 48,
      borderRadius: Radius.lg,
      borderWidth: 1.5,
      borderColor: Colors.border,
      backgroundColor: Colors.surface,
      paddingHorizontal: Spacing.base,
      fontFamily: FontFamily.bodyRegular,
      fontSize: FontSize.base,
      color: Colors.textPrimary,
    },
    multiline: { minHeight: 96, paddingTop: Spacing.md, textAlignVertical: "top" },
    inputError: { borderColor: Colors.error },
    error: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.sm, color: Colors.error },
    hint: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, color: Colors.textTertiary },
  });
