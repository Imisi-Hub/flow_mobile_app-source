/**
 * StreakHeatmap.tsx
 * Calendar heatmap (Streaks-style) using pure React Native Views.
 * One row per week (oldest first, labelled with its Monday), one square
 * column per weekday (Mon-Sun). Colour intensity = activity level 0..4.
 * Future days render as empty outlined cells; today gets a dark outline.
 */
import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { FontFamily, FontSize, Radius, Spacing, type Palette, Palettes } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";

export type HeatmapCell = {
  date: string;          // YYYY-MM-DD
  value: number | null;  // 0..4 intensity level, null = future
  isToday?: boolean;
};

type Props = {
  weeks: HeatmapCell[][];  // array of 7-day arrays (Mon-Sun), oldest first
  weekLabels?: string[];   // one per week row, e.g. "26 Oct"
  dayLabels?: readonly string[];
  accessibilityLabel?: string;
};

/** Level 0 (none) .. 4 (most) for the active theme -- legends use the same ramp. */
export function heatmapLevelColors(Colors: Palette): readonly string[] {
  return Colors.background === Palettes.dark.background
    ? [Colors.chartGrid, "#4A3022", "#7A4A32", "#A86844", "#E0A07D"]
    : [Colors.chartGrid, "#EAD7C6", "#D6B193", "#BC8B6A", "#8E5C3F"];
}

export function StreakHeatmap({
  weeks,
  weekLabels,
  dayLabels = ["M", "T", "W", "T", "F", "S", "S"],
  accessibilityLabel,
}: Props) {
  const { Colors, styles } = useTheme(makeStyles);
  return (
    <View
      style={styles.container}
      accessible={!!accessibilityLabel}
      accessibilityRole={accessibilityLabel ? "image" : undefined}
      accessibilityLabel={accessibilityLabel}
    >
      {/* Weekday header */}
      <View style={styles.row}>
        {weekLabels ? <View style={styles.weekLabelCol} /> : null}
        {dayLabels.map((d, i) => (
          <Text key={i} style={styles.dayLabel}>{d}</Text>
        ))}
      </View>

      {weeks.map((week, wi) => (
        <View key={wi} style={styles.row}>
          {weekLabels ? (
            <Text style={styles.weekLabel} numberOfLines={1}>{weekLabels[wi]}</Text>
          ) : null}
          {week.map((cell) => (
            <View
              key={cell.date}
              style={[
                styles.cell,
                cell.value === null
                  ? styles.cellFuture
                  : { backgroundColor: heatmapLevelColors(Colors)[Math.min(cell.value, 4)] },
                cell.isToday && styles.cellToday,
              ]}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

/** "Less [] [] [] [] [] More" */
export function HeatmapLegend() {
  const { Colors, styles } = useTheme(makeStyles);
  return (
    <View style={styles.legend}>
      <Text style={styles.legendLabel}>Less</Text>
      {heatmapLevelColors(Colors).map((c) => (
        <View key={c} style={[styles.legendCell, { backgroundColor: c }]} />
      ))}
      <Text style={styles.legendLabel}>More</Text>
    </View>
  );
}

const CELL_GAP = 6;

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
  container: {
    gap: CELL_GAP,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: CELL_GAP,
  },
  weekLabelCol: {
    width: 44,
  },
  weekLabel: {
    width: 44,
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
  },
  dayLabel: {
    flex: 1,
    textAlign: "center",
    fontFamily: FontFamily.bodyMedium,
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
  },
  cell: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: Radius.xs,
  },
  cellFuture: {
    borderWidth: 1,
    borderColor: Colors.chartGrid,
  },
  cellToday: {
    borderWidth: 2,
    borderColor: Colors.textPrimary,
  },
  legend: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  legendLabel: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
  },
  legendCell: {
    width: 12,
    height: 12,
    borderRadius: 3,
  },
});
