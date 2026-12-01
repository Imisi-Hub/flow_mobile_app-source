/**
 * insights.tsx
 *
 * Layout family: DATA-VISUALIZATION FIRST
 * Structurally distinct from Dashboard (no task rows) and Projects (no kanban).
 * Leads with one actionable Chief-of-Staff takeaway and sustainability
 * (crisis vs deep work, peak focus hours, where focus went), then:
 * archetype card (editorial), efficiency ring (data viz),
 * weekly rhythm bar chart, streak heatmap (Streaks-style calendar),
 * health garden (hydration/movement), milestones (meaningful, shareable --
 * this is where "The Vault" lives; no grind badges), social leaderboard teaser.
 *
 * All gamification expressed through data visualization:
 * - Streak: bold number + heatmap calendar
 * - XP: numeric count
 * - Achievements: typographic milestone markers with progress to unlock
 * - Efficiency: circular progress ring
 * Every number is derived from the local database via useFlowStats (same
 * source as Today/Projects/Focus).
 * No cartoon badges, no emoji as primary iconography, no confetti.
 */
import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Share,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { FontFamily, FontSize, Spacing, Radius, Shadows, TextStyles, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { WeeklyBarChart } from "@/src/components/WeeklyBarChart";
import { StreakHeatmap, HeatmapLegend } from "@/src/components/StreakHeatmap";
import { ProgressRing } from "@/src/components/ProgressRing";
import { ProgressBar } from "@/src/components/ProgressBar";
import { SectionHeader } from "@/src/components/SectionHeader";
import { useTabBarHeight } from "@/src/hooks/useTabBarHeight";
import { formatShortDate, pluralize } from "@/src/lib/dates";
import { useFlowStats } from "@/src/data/queries";
import { HISTORY_WEEKS } from "@/src/features/insights/stats";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { ScreenLoader } from "@/src/components/ScreenLoader";
import { router } from "expo-router";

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
  const { Colors, styles } = useTheme(makeStyles);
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
  const { Colors, styles } = useTheme(makeStyles);
  const stats = useFlowStats();
  const auth = useAuth();
  const { contentPaddingBottom } = useTabBarHeight();
  if (!stats) return <ScreenLoader />;
  const { archetype, focusEfficiency } = stats;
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

        {/* ── Chief-of-Staff takeaway + sustainability ── */}
        <View style={styles.takeawayCard} accessibilityRole="summary">
          <View style={styles.takeawayTop}>
            <Ionicons name="bulb-outline" size={18} color={Colors.textOnPrimary} />
            <Text style={styles.takeawayOverline}>THIS WEEK&apos;S TAKEAWAY</Text>
          </View>
          <Text style={styles.takeawayText}>{stats.sustainability.takeaway}</Text>
        </View>

        <View style={styles.chartCard}>
          <View style={styles.chartHeader}>
            <Text style={styles.chartTitle}>Crisis vs deep work</Text>
            <Text style={styles.chartSubtitle}>
              Finished tasks, last 7 days · {pluralize(stats.sustainability.balance.total, "task")}
            </Text>
          </View>
          <View
            style={styles.balanceBar}
            accessibilityLabel={`${stats.sustainability.balance.q1}% Do Now firefighting, ${stats.sustainability.balance.q2}% Schedule deep work`}
          >
            <View style={{ flex: Math.max(stats.sustainability.balance.q1, 1), backgroundColor: Colors.quadrantQ1 }} />
            <View style={{ flex: Math.max(stats.sustainability.balance.q2, 1), backgroundColor: Colors.quadrantQ2 }} />
            <View
              style={{
                flex: Math.max(100 - stats.sustainability.balance.q1 - stats.sustainability.balance.q2, 1),
                backgroundColor: Colors.chartTrack,
              }}
            />
          </View>
          <View style={styles.balanceLegend}>
            <Text style={[styles.balanceText, { color: Colors.quadrantQ1 }]}>Do Now {stats.sustainability.balance.q1}%</Text>
            <Text style={[styles.balanceText, { color: Colors.quadrantQ2 }]}>Schedule {stats.sustainability.balance.q2}%</Text>
          </View>
        </View>

        <View style={styles.chartCard}>
          <View style={styles.chartHeader}>
            <Text style={styles.chartTitle}>Peak focus hours</Text>
            <Text style={styles.chartSubtitle}>
              {stats.sustainability.peakLabel
                ? `Minutes focused by time of day, last 4 weeks · best ${stats.sustainability.peakLabel}`
                : "Minutes focused by time of day, last 4 weeks"}
            </Text>
          </View>
          <WeeklyBarChart data={stats.sustainability.peakHours} height={72} showValues accessibilityLabel="Focus minutes by time of day" />
        </View>

        {stats.sustainability.focusByTask.length || stats.sustainability.untrackedMinutes ? (
          <View style={styles.chartCard}>
            <View style={styles.chartHeader}>
              <Text style={styles.chartTitle}>Where your focus went</Text>
              <Text style={styles.chartSubtitle}>Last 7 days</Text>
            </View>
            {stats.sustainability.focusByTask.map((f) => {
              const task = stats.tasks.find((t) => t.id === f.taskId);
              const project = task?.projectId ? stats.projects.find((p) => p.id === task.projectId) : undefined;
              return (
                <View key={f.taskId} style={styles.focusRow}>
                  <Text style={styles.focusTitle} numberOfLines={1}>
                    {task?.title ?? "Deleted task"}
                    {project ? <Text style={styles.focusProject}> · {project.name}</Text> : null}
                  </Text>
                  <Text style={styles.focusMinutes}>{f.minutes >= 60 ? `${Math.round((f.minutes / 60) * 10) / 10}h` : `${f.minutes}m`}</Text>
                </View>
              );
            })}
            {stats.sustainability.untrackedMinutes ? (
              <View style={styles.focusRow}>
                <Text style={[styles.focusTitle, styles.focusProject]}>No task chosen</Text>
                <Text style={styles.focusMinutes}>{stats.sustainability.untrackedMinutes}m</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* ── Archetype card (editorial, warm paper feel) ── */}
        <View style={styles.archetypeCard}>
          <View style={styles.archetypeLeft}>
            <Text style={styles.archetypeOverline}>YOUR ARCHETYPE</Text>
            <Text style={styles.archetypeName}>
              {archetype ? archetype.name : "Still discovering you"}
            </Text>
            <Text style={styles.archetypeDesc}>
              {archetype
                ? archetype.description
                : "Finish three focus sessions and Flow will show when you do your best work."}
            </Text>
          </View>
          {archetype ? (
            <ProgressRing
              size={80}
              strokeWidth={8}
              progress={archetype.fit}
              trackColor={Colors.textOnDark + "33"}
              fillColor={Colors.textOnDark}
              centerLabel={percent(archetype.fit)}
              centerSublabel="fit"
              centerLabelSize={FontSize.md}
              labelColor={Colors.textOnDark}
              sublabelColor={Colors.textOnDark}
              accessibilityLabel={`Archetype fit ${percent(archetype.fit)}`}
            />
          ) : null}
        </View>

        {/* ── Efficiency ring + stats row (equal-width cards) ── */}
        <View style={styles.efficiencyRow}>
          <View style={[styles.halfCard, styles.efficiencyRingCard]}>
            <Text style={styles.cardLabel}>Focus efficiency</Text>
            <ProgressRing
              size={96}
              strokeWidth={10}
              progress={focusEfficiency ?? 0}
              fillColor={Colors.domainPersonal}
              trackColor={Colors.sageMuted}
              centerLabel={focusEfficiency === null ? "—" : percent(focusEfficiency)}
              centerSublabel={focusEfficiency === null ? "no sessions" : "this week"}
              centerLabelSize={FontSize.lg}
              accessibilityLabel={
                focusEfficiency === null
                  ? "Focus efficiency: no sessions this week"
                  : `Focus efficiency ${percent(focusEfficiency)} this week`
              }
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
              value={stats.water.count}
              goal={stats.water.goal}
              unit="glasses"
            />
            <View style={styles.gardenDivider} />
            <GardenMetric
              icon="walk-outline"
              iconColor={Colors.sageDark}
              value={stats.steps.count}
              goal={stats.steps.goal}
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
              {m.unlocked ? (
                <TouchableOpacity
                  style={styles.shareButton}
                  onPress={() =>
                    Share.share({ message: `I just reached "${m.label}" in Flow: ${m.goalLabel}. Calm, focused work pays off.` }).catch(() => {})
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Share ${m.label}`}
                >
                  <Ionicons name="share-outline" size={14} color={Colors.primaryText} />
                  <Text style={styles.shareText}>Share</Text>
                </TouchableOpacity>
              ) : null}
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

        {/* ── Leaderboard: your row + invite until friends ship ── */}
        <SectionHeader title="Leaderboard" right="Last 7 days" />
        <View style={styles.leaderboardCard}>
          <View
            style={[styles.leaderRow, styles.leaderRowDivider, styles.leaderRowYou]}
            accessible
            accessibilityLabel={`You, ${pluralize(stats.xp7d, "XP", "XP")} in the last 7 days`}
          >
            <Text style={styles.leaderRank}>1</Text>
            {auth.status === "signedIn" ? (
              <InitialsAvatar initials={auth.initials} color={Colors.primaryText} size={34} />
            ) : (
              <View style={styles.guestAvatar}>
                <Ionicons name="person-outline" size={16} color={Colors.primaryText} />
              </View>
            )}
            <Text style={[styles.leaderName, styles.leaderNameYou]}>You</Text>
            <Text style={styles.leaderXP}>{stats.xp7d.toLocaleString("en-US")} XP</Text>
          </View>
          <View style={styles.inviteRow}>
            <Ionicons name="people-outline" size={20} color={Colors.textSecondary} />
            <Text style={styles.inviteText}>
              Friends leaderboards are coming soon.
              {auth.status === "signedIn" ? "" : " Sign in now so your XP is ready to compare."}
            </Text>
          </View>
          {auth.status !== "signedIn" && (
            <TouchableOpacity
              id="insights-sign-in"
              style={styles.inviteButton}
              onPress={() => router.push("/(auth)/sign-in")}
              accessibilityRole="button"
            >
              <Text style={styles.inviteButtonText}>Sign in to sync</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
  takeawayCard: {
    backgroundColor: Colors.primarySurface,
    borderRadius: Radius.xxl,
    padding: Spacing.lg,
    gap: Spacing.sm,
    ...Shadows.md,
  },
  takeawayTop: { flexDirection: "row", alignItems: "center", gap: Spacing.xs },
  takeawayOverline: { fontFamily: FontFamily.bodyBold, fontSize: FontSize.xs, letterSpacing: 1.5, color: Colors.textOnPrimary, opacity: 0.85 },
  takeawayText: { fontFamily: FontFamily.headingMedium, fontSize: FontSize.md, lineHeight: FontSize.md * 1.4, color: Colors.textOnPrimary },
  balanceBar: { flexDirection: "row", height: 12, borderRadius: Radius.pill, overflow: "hidden", gap: 2 },
  balanceLegend: { flexDirection: "row", justifyContent: "space-between" },
  balanceText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm },
  focusRow: { flexDirection: "row", alignItems: "center", gap: Spacing.md, minHeight: 32 },
  focusTitle: { flex: 1, fontFamily: FontFamily.bodyMedium, fontSize: FontSize.sm, color: Colors.textPrimary },
  focusProject: { color: Colors.textTertiary },
  focusMinutes: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.textSecondary },
  shareButton: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: Spacing.xs, minHeight: 32 },
  shareText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.xs, color: Colors.primaryText },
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
  guestAvatar: {
    width: 34,
    height: 34,
    borderRadius: Radius.full,
    backgroundColor: Colors.primaryText + "1F",
    justifyContent: "center",
    alignItems: "center",
  },
  inviteRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
  },
  inviteText: {
    flex: 1,
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.sm,
    lineHeight: FontSize.sm * 1.5,
    color: Colors.textSecondary,
  },
  inviteButton: {
    marginHorizontal: Spacing.base,
    marginBottom: Spacing.base,
    minHeight: 44,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  inviteButtonText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.sm,
    color: Colors.textOnPrimary,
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
