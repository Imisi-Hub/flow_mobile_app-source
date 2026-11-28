/**
 * dashboard.tsx
 *
 * Layout family: TIMELINE STRIP + DOMAIN ROWS
 * Top section: date context, greeting, streak/XP chips -- scannable in one glance.
 * Primary action: Quick Add button (above fold, terracotta FAB-style row).
 * Body: today's tasks grouped by domain (Work / Personal / Family), each row
 *   a large, confident tap target. Rows are sorted by planned time and
 *   completed tasks sink to the bottom of their group.
 * Hydration/break prompt is a scheduled first-class card in the flow timeline
 *   (Structured-style), not a dismissible toast.
 * Weekly activity chart at bottom for rhythm awareness.
 *
 * All numbers come from the local database via useFlowStats (src/data), the
 * same source Projects/Insights/Focus use.
 * No emoji as primary iconography -- Ionicons throughout.
 */
import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { FontFamily, FontSize, Spacing, Radius, Shadows, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { DOMAINS, DOMAIN_META, Domain } from "@/src/constants/taxonomy";
import { WeeklyBarChart } from "@/src/components/WeeklyBarChart";
import { TaskRow, TaskDivider } from "@/src/components/TaskRow";
import { StatChip } from "@/src/components/StatChip";
import { SectionHeader } from "@/src/components/SectionHeader";
import { useTabBarHeight } from "@/src/hooks/useTabBarHeight";
import { formatLongDate, greetingFor, pluralize } from "@/src/lib/dates";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { useFlowStats } from "@/src/data/queries";
import { Task, sortTasks } from "@/src/data/model";
import { toggleTask } from "@/src/data/actions";
import { incrementHealth } from "@/src/data/repo";
import { ScreenLoader } from "@/src/components/ScreenLoader";
import { DailySparkCard } from "@/src/features/daily-spark/DailySparkCard";
import { CaptureButton, useQuickCapture } from "@/src/features/capture/QuickCapture";

const editTask = (task: Task) => router.push({ pathname: "/task-editor", params: { id: task.id } });

// ---------------------------------------------------------------------------
// Domain section
// ---------------------------------------------------------------------------

function DomainSection({ domain, tasks }: { domain: Domain; tasks: Task[] }) {
  const { styles } = useTheme(makeStyles);
  const meta = DOMAIN_META[domain];
  const done = tasks.filter((t) => t.done).length;

  return (
    <View style={styles.domainSection}>
      <View style={styles.domainHeader}>
        <View style={[styles.domainDot, { backgroundColor: meta.color }]} />
        <Text style={styles.domainLabel}>{meta.label}</Text>
        <Text
          style={styles.domainCount}
          accessibilityLabel={`${done} of ${tasks.length} done`}
        >
          {done}/{tasks.length}
        </Text>
      </View>
      <View style={styles.domainCard}>
        {sortTasks(tasks).map((task, idx) => (
          <React.Fragment key={task.id}>
            <TaskRow task={task} onToggle={toggleTask} onEdit={editTask} />
            {idx < tasks.length - 1 && <TaskDivider />}
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// HydrationPrompt -- first-class scheduled content card (Structured-style)
// ---------------------------------------------------------------------------

function HydrationPrompt({ count, goal }: { count: number; goal: number }) {
  const { Colors, styles } = useTheme(makeStyles);
  return (
    <View style={styles.hydrationCard}>
      <View style={styles.hydrationIconWrap}>
        <Ionicons name="water-outline" size={20} color={Colors.info} />
      </View>
      <View style={styles.hydrationText}>
        <Text style={styles.hydrationTitle}>Hydration check</Text>
        <Text style={styles.hydrationBody}>
          {count} of {pluralize(goal, "glass", "glasses")} today
        </Text>
      </View>
      <Pressable
        id="hydration-log"
        style={styles.hydrationAction}
        onPress={() => incrementHealth("water_glasses", 1)}
        accessibilityRole="button"
        accessibilityLabel="Log a glass of water"
      >
        <Text style={styles.hydrationActionText}>Log</Text>
      </Pressable>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Main screen
// ---------------------------------------------------------------------------

export default function DashboardScreen() {
  const capture = useQuickCapture();
  const { Colors, styles } = useTheme(makeStyles);
  const stats = useFlowStats();
  const auth = useAuth();
  const { contentPaddingBottom } = useTabBarHeight();

  if (!stats) return <ScreenLoader />;

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: contentPaddingBottom }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ── */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.todayLabel}>{formatLongDate(stats.today)}</Text>
            <Text style={styles.greeting} accessibilityRole="header">
              {greetingFor(stats.today)}
            </Text>
          </View>
          <TouchableOpacity
            id="dashboard-settings-button"
            style={styles.avatarButton}
            onPress={() => router.push("/settings")}
            activeOpacity={0.8}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={`Settings for ${auth.displayName}`}
          >
            <View style={styles.avatarCircle}>
              {auth.status === "signedIn" ? (
                <Text style={styles.avatarInitial}>{auth.initials}</Text>
              ) : (
                <Ionicons name="person-outline" size={20} color={Colors.textOnPrimary} />
              )}
            </View>
          </TouchableOpacity>
        </View>

        {/* ── Stat chips ── */}
        <View style={styles.statsRow}>
          <StatChip
            icon="flame"
            iconColor={Colors.primary}
            value={String(stats.streak)}
            label="day streak"
          />
          <StatChip
            icon="star"
            iconColor={Colors.gold}
            value={String(stats.xpToday)}
            label="XP today"
          />
          <StatChip
            icon="checkmark-circle"
            iconColor={Colors.success}
            value={`${stats.todayDoneCount}/${stats.todayTasks.length}`}
            label="tasks done"
          />
        </View>

        {/* ── Quick Add ── */}
        <TouchableOpacity
          id="dashboard-quick-add"
          style={styles.quickAdd}
          onPress={() => capture.open()}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Add a task to today"
        >
          <View style={styles.quickAddIcon}>
            <Ionicons name="add" size={20} color={Colors.textOnPrimary} />
          </View>
          <Text style={styles.quickAddText}>Add a task to today</Text>
        </TouchableOpacity>

        {/* ── Daily Spark (mornings, when enabled) ── */}
        <DailySparkCard today={stats.today} />

        {/* ── Hydration prompt (scheduled first-class content) ── */}
        <HydrationPrompt count={stats.water.count} goal={stats.water.goal} />

        {/* ── Today's tasks by domain ── */}
        <SectionHeader title="Today's focus" />

        {stats.todayTasks.length === 0 && (
          <View style={styles.emptyCard}>
            <Ionicons name="sunny-outline" size={28} color={Colors.textTertiary} />
            <Text style={styles.emptyTitle}>Nothing planned yet</Text>
            <Text style={styles.emptyBody}>
              Add a task above to shape your day. Unfinished tasks roll over automatically.
            </Text>
          </View>
        )}

        {DOMAINS.map((domain) => {
          const tasks = stats.todayTasks.filter((t) => t.domain === domain);
          return tasks.length > 0 ? (
            <DomainSection key={domain} domain={domain} tasks={tasks} />
          ) : null;
        })}

        {/* ── Weekly rhythm chart ── */}
        <View style={styles.chartCard}>
          <View style={styles.chartHeader}>
            <Text style={styles.chartTitle}>This week</Text>
            <Text style={styles.chartSubtitle}>tasks completed per day</Text>
          </View>
          <WeeklyBarChart
            data={stats.weekTasks}
            height={72}
            accessibilityLabel={`${pluralize(stats.tasksThisWeek, "task")} completed this week`}
          />
        </View>
      </ScrollView>
      <CaptureButton />
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    gap: Spacing.base,
  },

  // Header
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: Spacing.xs,
  },
  headerLeft: {
    gap: 2,
  },
  todayLabel: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  greeting: {
    fontFamily: FontFamily.headingSemiBold,
    fontSize: FontSize.xxl,
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  avatarButton: {
    marginTop: 2,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarInitial: {
    fontFamily: FontFamily.headingBold,
    fontSize: FontSize.base,
    color: Colors.textOnPrimary,
  },

  // Stats row
  statsRow: {
    flexDirection: "row",
    gap: Spacing.sm,
  },

  // Quick add
  quickAdd: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    ...Shadows.xs,
  },
  quickAddIcon: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  quickAddText: {
    flex: 1,
    fontFamily: FontFamily.bodyMedium,
    fontSize: FontSize.base,
    color: Colors.textSecondary,
  },

  // Hydration card -- same surface as the other cards, no curved stripe
  hydrationCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
    ...Shadows.xs,
  },
  hydrationIconWrap: {
    width: 36,
    height: 36,
    borderRadius: Radius.lg,
    backgroundColor: Colors.info + "1F",
    justifyContent: "center",
    alignItems: "center",
  },
  hydrationText: {
    flex: 1,
    gap: 2,
  },
  hydrationTitle: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.sm,
    color: Colors.textPrimary,
  },
  hydrationBody: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  hydrationAction: {
    backgroundColor: Colors.info,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.base,
    minWidth: 48,
    minHeight: 36,
    justifyContent: "center",
    alignItems: "center",
  },
  hydrationActionText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.sm,
    color: Colors.textOnDark,
    letterSpacing: 0.5,
  },

  // Domain section
  domainSection: {
    gap: Spacing.xs,
  },
  domainHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    paddingLeft: Spacing.xxs,
  },
  domainDot: {
    width: 8,
    height: 8,
    borderRadius: Radius.full,
  },
  domainLabel: {
    flex: 1,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    letterSpacing: 0.5,
  },
  domainCount: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
  },
  domainCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    overflow: "hidden",
    ...Shadows.xs,
  },

  // Empty state
  emptyCard: {
    alignItems: "center",
    gap: Spacing.xs,
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    ...Shadows.xs,
  },
  emptyTitle: {
    fontFamily: FontFamily.headingMedium,
    fontSize: FontSize.base,
    color: Colors.textPrimary,
  },
  emptyBody: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.sm,
    lineHeight: FontSize.sm * 1.5,
    color: Colors.textSecondary,
    textAlign: "center",
  },

  // Chart
  chartCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    gap: Spacing.base,
    marginTop: Spacing.sm,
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
});
