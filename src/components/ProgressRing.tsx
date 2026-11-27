/**
 * ProgressRing.tsx
 * Circular progress ring drawn with react-native-svg.
 * A single stroked Circle whose visible length is set via strokeDasharray /
 * strokeDashoffset, rotated -90deg so 0 starts at 12 o'clock and grows clockwise.
 * Suitable for progress values 0..1 (0 renders the track only).
 */
import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { FontFamily, FontSize, Colors, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";

type Props = {
  size: number;
  strokeWidth: number;
  progress: number; // 0..1
  trackColor?: string;
  fillColor?: string;
  centerLabel?: string;
  centerSublabel?: string;
  centerLabelSize?: number;
  labelColor?: string;
  sublabelColor?: string;
  accessibilityLabel?: string;
};

export function ProgressRing({
  size,
  strokeWidth,
  progress,
  trackColor = Colors.chartTrack,
  fillColor = Colors.primary,
  centerLabel,
  centerSublabel,
  centerLabelSize = FontSize.xxl,
  labelColor = Colors.textPrimary,
  sublabelColor = Colors.textTertiary,
  accessibilityLabel,
}: Props) {
  const { styles } = useTheme(makeStyles);
  const clamped = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  return (
    <View
      style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}
      accessible={!!accessibilityLabel}
      accessibilityRole={accessibilityLabel ? "progressbar" : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={
        accessibilityLabel ? { min: 0, max: 100, now: Math.round(clamped * 100) } : undefined
      }
    >
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {clamped > 0 ? (
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={fillColor}
            strokeWidth={strokeWidth}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - clamped)}
            transform={`rotate(-90 ${center} ${center})`}
          />
        ) : null}
      </Svg>

      {/* Center content */}
      {centerLabel ? (
        <View style={styles.center}>
          <Text style={[styles.centerLabel, { fontSize: centerLabelSize, color: labelColor }]}>
            {centerLabel}
          </Text>
          {centerSublabel ? (
            <Text style={[styles.centerSublabel, { color: sublabelColor }]}>{centerSublabel}</Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
  center: {
    alignItems: "center",
    gap: 2,
    position: "absolute",
  },
  centerLabel: {
    fontFamily: FontFamily.headingBold,
    textAlign: "center",
  },
  centerSublabel: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.xs,
    textAlign: "center",
  },
});
