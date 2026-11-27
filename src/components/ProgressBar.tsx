/**
 * ProgressBar.tsx
 * Continuous linear progress bar (Streaks-style), 0..1.
 */
import React from "react";
import { View, StyleSheet } from "react-native";
import { Radius, Colors, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";

type Props = {
  progress: number; // 0..1
  color: string;
  trackColor?: string;
  height?: number;
};

export function ProgressBar({ progress, color, trackColor = Colors.chartTrack, height = 6 }: Props) {
  const { styles } = useTheme(makeStyles);
  const clamped = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  return (
    <View
      style={[styles.track, { height, backgroundColor: trackColor }]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
    >
      <View style={[styles.fill, { width: `${clamped * 100}%`, backgroundColor: color }]} />
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
  track: {
    width: "100%",
    borderRadius: Radius.pill,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: Radius.pill,
  },
});
