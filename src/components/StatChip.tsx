/**
 * StatChip.tsx
 * Compact stat: optional icon + value on top, label below. Same surface for
 * every chip so a row of them reads as one set.
 */
import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { FontFamily, FontSize, Radius, Spacing, Shadows, Colors, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";

type Props = {
  value: string;
  label: string;
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  iconColor?: string;
};

export function StatChip({ value, label, icon, iconColor = Colors.textSecondary }: Props) {
  const { styles } = useTheme(makeStyles);
  return (
    <View style={styles.chip} accessible accessibilityLabel={`${value} ${label}`}>
      <View style={styles.valueRow}>
        {icon ? <Ionicons name={icon} size={14} color={iconColor} /> : null}
        <Text style={styles.value} numberOfLines={1}>{value}</Text>
      </View>
      <Text style={styles.label} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
  chip: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: 2,
    ...Shadows.xs,
  },
  valueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  value: {
    fontFamily: FontFamily.headingBold,
    fontSize: FontSize.md,
    color: Colors.textPrimary,
  },
  label: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
  },
});
