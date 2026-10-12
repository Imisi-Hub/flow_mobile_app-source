/**
 * insights.tsx
 *
 * Layout family: DATA-VISUALIZATION FIRST
 * Structurally distinct from Dashboard (no task rows) and Projects (no kanban).
 * Layout: archetype card (editorial), efficiency ring (data viz),
 * weekly rhythm bar chart, streak heatmap (Streaks-style calendar),
 * health garden (hydration/movement), achievements (bold numeric milestones,
 * no badges), social leaderboard teaser.
 *
 * All gamification expressed through data visualization:
 * - Streak: bold number + heatmap calendar
 * - XP: numeric count
 * - Achievements: typographic milestone markers with progress to unlock
 * - Efficiency: circular progress ring
 * Every number is derived from src/lib/sampleData (same source as Today/Projects).
 * No cartoon badges, no emoji as primary iconography, no confetti.
 */
import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  Colors,
  FontFamily,
  FontSize,
  Spacing,
  Radius,
  Shadows,
  TextStyles,
} from "@/src/constants/theme";
import { WeeklyBarChart } from "@/src/components/WeeklyBarChart";
import { StreakHeatmap, HeatmapLegend } from "@/src/components/StreakHeatmap";
import { ProgressRing } from "@/src/components/ProgressRing";
import { ProgressBar } from "@/src/components/ProgressBar";
import { SectionHeader } from "@/src/components/SectionHeader";
import { useTabBarHeight } from "@/src/hooks/useTabBarHeight";
import { formatShortDate, pluralize } from "@/src/lib/dates";
import {
  ARCHETYPE,
  FOCUS_EFFICIENCY,
  HEALTH,
  HISTORY_WEEKS,
  useSampleStats,
} from "@/src/lib/sampleData";

const percent = (v: number) => `${Math.round(v * 100)}%`;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function InitialsAvatar({ initials, color, size = 36 }: { initials: string; color: string; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Radius.full,
        backgroundColor: color + "1F",
        justifyContent: "center",
        alignItems: "center",
        borderWidth: 1.5,
        borderColor: color + "55",
      }}
    >
      <Text
        style={{
          fontFamily: FontFamily.headingBold,
          fontSize: size * 0.36,
          color,
        }}
      >
        {initials}
      </Text>
    </View>
  );
}

function GardenMetric({
  icon,
  iconColor,
  value,
  goal,
  unit,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  iconColor: string;
  value: number;
  goal: number;
  unit: string;
}) {
  return (
    <View
      style={styles.gardenItem}
      accessible
      accessibilityLabel={`${value.toLocaleString("en-US")} of ${goal.toLocaleString("en-US")} ${unit}`}
    >
      <Ionicons name={icon} size={20} color={iconColor} />
      <Text style={styles.gardenValue}>
        {value.toLocaleString("en-US")}
        <Text style={styles.gardenGoal}> / {goal.toLocaleString("en-US")}</Text>
      </Text>
      <Text style={styles.gardenItemLabel}>{unit}</Text>
      <ProgressBar progress={value / goal} color={iconColor} trackColor={Colors.surface} />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Main screen
// ---------------------------------------------------------------------------

export default function InsightsScreen() {
  const stats = useSampleStats();
  const { contentPaddingBottom } = useTabBarHeight();
  const heatmapWeekLabels = stats.weekStarts.map((d) => formatShortDate(d, stats.today));

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: contentPaddingBottom }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ── */}
        <View style={styles.header}>
          <Text style={styles.headerTitle} accessibilityRole="header">Insights</Text>
          <Text style={styles.headerSubtitle}>Your productivity pattern</Text>
        </View>

        {/* ── Archetype card (editorial, warm paper feel) ── */}
        <View style={styles.archetypeCard}>
          <View style={styles.archetypeLeft}>
            <Text style={styles.archetypeOverline}>YOUR ARCHETYPE</Text>
            <Text style={styles.archetypeName}>{ARCHETYPE.name}</Text>
            <Text style={styles.archetypeDesc}>{ARCHETYPE.description}</Text>
          </View>
          <ProgressRing
            size={80}
            strokeWidth={8}
            progress={ARCHETYPE.fit}
            trackColor={Colors.textOnDark + "33"}
            fillColor={Colors.textOnDark}
            centerLabel={percent(ARCHETYPE.fit)}
            centerSublabel="fit"
            centerLabelSize={FontSize.md}
            labelColor={Colors.textOnDark}
            sublabelColor={Colors.textOnDark}
            accessibilityLabel={`Archetype fit ${percent(ARCHETYPE.fit)}`}
          />
        </View>

        {/* ── Efficiency ring + stats row (equal-width cards) ── */}
        <View style={styles.efficiencyRow}>
          <View style={[styles.halfCard, styles.efficiencyRingCard]}>
            <Text style={styles.cardLabel}>Focus efficiency</Text>
            <ProgressRing
              size={96}
              strokeWidth={10}
              progress={FOCUS_EFFICIENCY}
              fillColor={Colors.domainPersonal}
              trackColor={Colors.sageMuted}
              centerLabel={percent(FOCUS_EFFICIENCY)}
              centerSublabel="this week"
              centerLabelSize={FontSize.lg}
              accessibilityLabel={`Focus efficiency ${percent(FOCUS_EFFICIENCY)} this week`}
            />
          </View>
          <View style={[styles.halfCard, styles.efficiencyStats]}>
            {[
              { value: String(stats.streak), label: "day streak" },
              { value: stats.xpTotal.toLocaleString("en-US"), label: "XP total" },
              { value: String(stats.tasksPerWeekAvg), label: "tasks / week (4-wk avg)" },
            ].map((s, i) => (
              <React.Fragment key={s.label}>
                {i > 0 && <View style={styles.statDivider} />}
                <View style={styles.efficiencyStat} accessible accessibilityLabel={`${s.value} ${s.label}`}>
                  <Text style={styles.efficiencyStatValue}>{s.value}</Text>
                  <Text style={styles.efficiencyStatLabel}>{s.label}</Text>
                </View>
              </React.Fragment>
            ))}
          </View>
        </View>

        {/* ── Weekly rhythm chart ── */}
        <View style={styles.chartCard}>
          <View style={styles.chartHeader}>
            <Text style={styles.chartTitle}>Weekly rhythm</Text>
            <Text style={styles.chartSubtitle}>focus minutes per day</Text>
          </View>
          <WeeklyBarChart
            data={stats.weekFocus}
            height={80}
            showValues
            accessibilityLabel="Focus minutes per day this week"
          />
        </View>

        {/* ── Streak heatmap (Streaks-style calendar) ── */}
        <View style={styles.chartCard}>
          <View style={styles.chartHeader}>
            <Text style={styles.chartTitle}>Activity</Text>
            <Text style={styles.chartSubtitle}>
              tasks completed · last {HISTORY_WEEKS} weeks
            </Text>
          </View>
          <StreakHeatmap
            weeks={stats.heatmap}
            weekLabels={heatmapWeekLabels}
            accessibilityLabel={`Activity heatmap for the last ${HISTORY_WEEKS} weeks`}
          />
          <View style={styles.legendRow}>
            <HeatmapLegend />
          </View>
        </View>

        {/* ── Health garden (hydration + movement) ── */}
        <View style={styles.gardenCard}>
          <View style={styles.gardenHeader}>
            <Ionicons name="leaf-outline" size={18} color={Colors.sageDark} />
            <Text style={styles.gardenTitle}>Health Garden</Text>
          </View>
          <View style={styles.gardenRow}>
            <GardenMetric
              icon="water-outline"
              iconColor={Colors.info}
              value={HEALTH.water.count}
              goal={HEALTH.water.goal}
              unit="glasses"
            />
            <View style={styles.gardenDivider} />
            <GardenMetric
              icon="walk-outline"
              iconColor={Colors.sageDark}
              value={HEALTH.steps.count}
              goal={HEALTH.steps.goal}
              unit="steps"
            />
          </View>
        </View>

        {/* ── Achievements (typographic milestones, no badges) ── */}
        <SectionHeader title="Milestones" />
        <View style={styles.achievementsGrid}>
          {stats.milestones.map((m) => (
            <View
              key={m.id}
              style={[styles.achievementCard, !m.unlocked && styles.achievementCardLocked]}
              accessible
              accessibilityLabel={
                m.unlocked
                  ? `${m.label}, unlocked, ${m.goalLabel}`
                  : `${m.label}, locked, ${m.current} of ${m.goal}${m.unit}`
              }
            >
              {m.unlocked ? (
                <Ionicons name="checkmark-circle" size={18} color={Colors.success} />
              ) : (
                <Ionicons name="lock-closed-outline" size={18} color={Colors.textTertiary} />
              )}
              <Text style={styles.achievementLabel}>{m.label}</Text>
              <Text style={styles.achievementMilestone}>{m.goalLabel}</Text>
              {!m.unlocked && (
                <View style={styles.achievementProgress}>
                  <ProgressBar
                    progress={m.current / m.goal}
                    color={Colors.textTertiary}
                    trackColor={Colors.border}
                    height={4}
                  />
                  <Text style={styles.achievementProgressText}>
                    {m.current.toLocaleString("en-US")} / {m.goal.toLocaleString("en-US")}{m.unit}
                  </Text>
                </View>
              )}
            </View>
          ))}
        </View>

        {/* ── Social leaderboard teaser ── */}
        <SectionHeader title="Leaderboard" right="Last 7 days · Friends" />
        <View style={styles.leaderboardCard}>
          {stats.leaderboard.map((entry, idx) => (
            <View
              key={entry.name}
              style={[
                styles.leaderRow,
                idx < stats.leaderboard.length - 1 && styles.leaderRowDivider,
                entry.isYou && styles.leaderRowYou,
              ]}
              accessible
              accessibilityLabel={`Rank ${entry.rank}, ${entry.name}, ${pluralize(entry.xp, "XP", "XP")}`}
            >
              <Text style={[styles.leaderRank, entry.rank === 1 && styles.leaderRankFirst]}>
                {entry.rank}
              </Text>
              <InitialsAvatar
                initials={entry.initials}
                color={entry.isYou ? Colors.primaryText : Colors.sageDark}
                size={34}
              />
              <Text style={[styles.leaderName, entry.isYou && styles.leaderNameYou]}>
                {entry.name}
              </Text>
              <Text style={styles.leaderXP}>{entry.xp.toLocaleString("en-US")} XP</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    gap: Spacing.base,
  },

  header: {
    gap: 2,
    marginBottom: Spacing.xs,
  },
  headerTitle: {
    ...TextStyles.h2,
  },
  headerSubtitle: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.sm,
    color: Colors.textTertiary,
  },

  // Archetype card
  archetypeCard: {
    backgroundColor: Colors.primarySurface,
    borderRadius: Radius.xxl,
    padding: Spacing.xl,
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.base,
    ...Shadows.md,
  },
  archetypeLeft: {
    flex: 1,
    gap: Spacing.sm,
  },
  archetypeOverline: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.xs,
    color: Colors.textOnDark,
    letterSpacing: 1.5,
  },
  archetypeName: {
    fontFamily: FontFamily.headingBold,
    fontSize: FontSize.lg,
    color: Colors.textOnDark,
    lineHeight: FontSize.lg * 1.2,
  },
  archetypeDesc: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.sm,
    color: Colors.textOnDark,
    lineHeight: FontSize.sm * 1.5,
  },

  // Efficiency row -- two equal cards, stretched to the same height
  efficiencyRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: Spacing.md,
  },
  halfCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    ...Shadows.xs,
  },
  efficiencyRingCard: {
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.md,
  },
  cardLabel: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    letterSpacing: 0.5,
    textAlign: "center",
  },
  efficiencyStats: {
    justifyContent: "center",
  },
  efficiencyStat: {
    gap: 2,
    paddingVertical: Spacing.xs,
  },
  statDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border,
    marginVertical: Spacing.xs,
  },
  efficiencyStatValue: {
    fontFamily: FontFamily.headingBold,
    fontSize: FontSize.md,
    color: Colors.textPrimary,
  },
  efficiencyStatLabel: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
  },

  // Charts
  chartCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    gap: Spacing.base,
    ...Shadows.xs,
  },
  chartHeader: {
    gap: Spacing.xxs,
  },
  chartTitle: {
    fontFamily: FontFamily.headingMedium,
    fontSize: FontSize.md,
    color: Colors.textPrimary,
  },
  chartSubtitle: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.xs,
    lineHeight: FontSize.xs * 1.5,
    color: Colors.textTertiary,
  },
  legendRow: {
    alignItems: "flex-end",
  },

  // Garden
  gardenCard: {
    backgroundColor: Colors.sageMuted,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    gap: Spacing.md,
    ...Shadows.xs,
  },
  gardenHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  gardenTitle: {
    fontFamily: FontFamily.headingMedium,
    fontSize: FontSize.md,
    color: Colors.sageDark,
  },
  gardenRow: {
    flexDirection: "row",
    gap: Spacing.base,
  },
  gardenItem: {
    flex: 1,
    alignItems: "center",
    gap: Spacing.xs,
  },
  gardenValue: {
    fontFamily: FontFamily.headingBold,
    fontSize: FontSize.xl,
    color: Colors.textPrimary,
  },
  gardenGoal: {
    fontFamily: FontFamily.headingMedium,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  gardenItemLabel: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  gardenDivider: {
    width: 1,
    backgroundColor: Colors.sage + "44",
    marginVertical: Spacing.sm,
  },

  // Achievements
  achievementsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.md,
  },
  achievementCard: {
    flex: 1,
    minWidth: "44%",
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    gap: Spacing.xs,
    ...Shadows.xs,
  },
  achievementCardLocked: {
    backgroundColor: Colors.backgroundSecondary,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.none,
  },
  achievementLabel: {
    fontFamily: FontFamily.headingMedium,
    fontSize: FontSize.base,
    color: Colors.textPrimary,
  },
  achievementMilestone: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  achievementProgress: {
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  achievementProgressText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },

  // Leaderboard
  leaderboardCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    overflow: "hidden",
    ...Shadows.xs,
  },
  leaderRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    gap: Spacing.md,
    minHeight: 56,
  },
  leaderRowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  leaderRowYou: {
    backgroundColor: Colors.primaryMuted,
  },
  leaderRank: {
    fontFamily: FontFamily.headingBold,
    fontSize: FontSize.lg,
    color: Colors.textTertiary,
    width: 24,
    textAlign: "center",
  },
  leaderRankFirst: {
    color: Colors.gold,
  },
  leaderName: {
    flex: 1,
    fontFamily: FontFamily.bodyMedium,
    fontSize: FontSize.base,
    color: Colors.textPrimary,
  },
  leaderNameYou: {
    fontFamily: FontFamily.bodySemiBold,
    color: Colors.primaryText,
  },
  leaderXP: {
    fontFamily: FontFamily.headingMedium,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
});
