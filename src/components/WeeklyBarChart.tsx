/**
 * WeeklyBarChart.tsx
 * Pure React Native bar chart for weekly activity.
 * No external charting dependency.
 * Renders 7 bars (Mon-Sun) with optional value labels and a today highlight.
 * Day labels always sit below the bars; value labels get their own fixed row
 * above, so nothing overlaps a title/subtitle placed above the chart.
 *
 * value === null  -> no data yet (future day): empty track, muted label
 * value === 0     -> a real zero: empty track, normal label
 */
import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { FontFamily, FontSize, Radius, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";

export type BarDatum = {
  day: string;          // "M" | "T" | "W" | "T" | "F" | "S" | "S"
  value: number | null; // raw value, null = no data (future)
  isToday?: boolean;
};

type Props = {
  data: BarDatum[];
  height?: number;
  /** "onDark" for terracotta / dark surfaces */
  variant?: "light" | "onDark";
  showValues?: boolean;
  accessibilityLabel?: string;
};

const MIN_VISIBLE_BAR = 6;

const chartPalette = (Colors: Palette) => ({
  light: {
    fill: Colors.chartFill,
    today: Colors.chartToday,
    track: Colors.chartTrack,
    label: Colors.textTertiary,
    labelToday: Colors.textPrimary,
    labelFuture: Colors.textDisabled,
  },
  onDark: {
    fill: Colors.textOnDark + "8C",
    today: Colors.textOnDark,
    track: Colors.textOnDark + "26",
    label: Colors.textOnDark,
    labelToday: Colors.textOnDark,
    labelFuture: Colors.textOnDark + "99",
  },
});

export function WeeklyBarChart({
  data,
  height = 80,
  variant = "light",
  showValues = false,
  accessibilityLabel,
}: Props) {
  const { Colors, styles } = useTheme(makeStyles);
  const palette = chartPalette(Colors)[variant];
  const max = Math.max(...data.map((d) => d.value ?? 0), 1);

  return (
    <View
      style={styles.container}
      accessible={!!accessibilityLabel}
      accessibilityRole={accessibilityLabel ? "image" : undefined}
      accessibilityLabel={accessibilityLabel}
    >
      {data.map((d, i) => {
        const hasBar = d.value !== null && d.value > 0;
        const barH = hasBar ? Math.max(MIN_VISIBLE_BAR, ((d.value ?? 0) / max) * height) : 0;
        const labelColor =
          d.value === null ? palette.labelFuture : d.isToday ? palette.labelToday : palette.label;
        return (
          <View key={i} style={styles.barWrapper}>
            {showValues ? (
              <Text style={[styles.valueLabel, { color: palette.label }]} numberOfLines={1}>
                {hasBar ? d.value : " "}
              </Text>
            ) : null}
            <View style={[styles.track, { height, backgroundColor: palette.track }]}>
              {hasBar ? (
                <View
                  style={[
                    styles.bar,
                    { height: barH, backgroundColor: d.isToday ? palette.today : palette.fill },
                  ]}
                />
              ) : null}
            </View>
            <Text
              style={[
                styles.dayLabel,
                { color: labelColor },
                d.isToday && styles.dayLabelToday,
              ]}
            >
              {d.day}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: Spacing.xs,
  },
  barWrapper: {
    flex: 1,
    alignItems: "center",
    gap: Spacing.xs,
  },
  track: {
    width: "100%",
    borderRadius: Radius.sm,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  bar: {
    width: "100%",
    borderRadius: Radius.sm,
  },
  dayLabel: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: FontSize.xs,
    lineHeight: FontSize.xs * 1.4,
  },
  dayLabelToday: {
    fontFamily: FontFamily.bodyBold,
  },
  valueLabel: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 10,
    lineHeight: 14,
  },
});
