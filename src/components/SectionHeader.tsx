/**
 * SectionHeader.tsx
 * Overline section title ("TODAY'S FOCUS") with optional right-hand context.
 */
import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { FontFamily, FontSize, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";

type Props = {
  title: string;
  right?: string;
};

export function SectionHeader({ title, right }: Props) {
  const { styles } = useTheme(makeStyles);
  return (
    <View style={styles.row}>
      <Text style={styles.title} accessibilityRole="header">
        {title.toUpperCase()}
      </Text>
      {right ? <Text style={styles.right}>{right}</Text> : null}
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  title: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
    letterSpacing: 2,
  },
  right: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
  },
});
