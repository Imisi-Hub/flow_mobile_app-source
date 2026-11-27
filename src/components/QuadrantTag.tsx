/**
 * QuadrantTag.tsx
 * Priority-matrix pill ("Do Now", "Schedule", ...). Coloured by quadrant only --
 * domain colour never leaks into the tag. Identical on every screen.
 */
import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { FontFamily, FontSize, Radius, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { Quadrant, QUADRANT_META } from "@/src/constants/taxonomy";

type Props = {
  quadrant: Quadrant;
  /** Solid fill + cream text for dark surfaces (Focus). */
  onDark?: boolean;
  muted?: boolean;
};

export function QuadrantTag({ quadrant, onDark = false, muted = false }: Props) {
  const { Colors, styles } = useTheme(makeStyles);
  const meta = QUADRANT_META[quadrant];
  return (
    <View
      style={[
        styles.tag,
        { backgroundColor: onDark ? meta.color : meta.bg },
        muted && styles.muted,
      ]}
    >
      <Text style={[styles.text, { color: onDark ? Colors.textOnDark : meta.color }]}>
        {meta.label}
      </Text>
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
  tag: {
    alignSelf: "flex-start",
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.pill,
  },
  muted: {
    opacity: 0.6,
  },
  text: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.xs,
    lineHeight: FontSize.xs * 1.45,
    letterSpacing: 0.3,
  },
});
