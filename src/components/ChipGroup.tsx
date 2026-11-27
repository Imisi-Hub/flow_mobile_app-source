/**
 * ChipGroup.tsx
 * Single-select row of pill chips (domain, quadrant, day, project pickers).
 * Wraps onto multiple lines; each chip is a 44pt touch target.
 */
import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { FontFamily, FontSize, Radius, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";

export type ChipOption<T extends string> = {
  value: T;
  label: string;
  /** Accent colour for the selected state (defaults to brand). */
  color?: string;
  /** Background when selected (defaults to the accent). */
  selectedBg?: string;
  /** Text colour when selected (defaults to cream). */
  selectedText?: string;
  dot?: string;
};

type Props<T extends string> = {
  label: string;
  options: ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
};

export function ChipGroup<T extends string>({ label, options, value, onChange }: Props<T>) {
  const { Colors, styles } = useTheme(makeStyles);
  return (
    <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text style={styles.label}>{label.toUpperCase()}</Text>
      <View style={styles.row}>
        {options.map((o) => {
          const selected = o.value === value;
          const accent = o.color ?? Colors.primary;
          return (
            <TouchableOpacity
              key={o.value}
              style={[
                styles.chip,
                selected && {
                  backgroundColor: o.selectedBg ?? accent,
                  borderColor: accent,
                },
              ]}
              onPress={() => onChange(o.value)}
              activeOpacity={0.8}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={o.label}
            >
              {o.dot ? <View style={[styles.dot, { backgroundColor: o.dot }]} /> : null}
              <Text
                style={[
                  styles.chipText,
                  selected && { color: o.selectedText ?? Colors.textOnPrimary },
                ]}
                numberOfLines={1}
              >
                {o.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
  group: {
    gap: Spacing.sm,
  },
  label: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.xs,
    letterSpacing: 1.5,
    color: Colors.textTertiary,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    minHeight: 44,
    paddingHorizontal: Spacing.base,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: Radius.full,
  },
  chipText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
});
