/**
 * dashboard.tsx -- Today
 *
 * Hierarchy, top to bottom:
 *   1. Date, greeting, avatar
 *   2. Readiness & recovery strip (water, energy, streak)
 *   3. Morning briefing / evening shutdown prompt (time of day)
 *   4. Up Next hero with a 1-tap "Start focus"
 *   5. Triage banner (rolled-over tasks) and the capacity check
 *   6. List · Timeline · Matrix
 *   7. This week's rhythm
 *
 * Capture lives in the thumb zone (floating +). All numbers come from the
 * local database via useFlowStats, the same source the other tabs use.
 */
import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Pressable, type ListRenderItemInfo } from "react-native";
import { NestedReorderableList, ScrollViewContainer, useReorderableDrag, type ReorderableListReorderEvent } from "react-native-reorderable-list";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { FontFamily, FontSize, Spacing, Radius, Shadows, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { DOMAINS, DOMAIN_META, Domain } from "@/src/constants/taxonomy";
import { WeeklyBarChart } from "@/src/components/WeeklyBarChart";
import { TaskRow, TaskDivider } from "@/src/components/TaskRow";
import { SectionHeader } from "@/src/components/SectionHeader";
import { Avatar } from "@/src/components/Avatar";
import { ScreenLoader } from "@/src/components/ScreenLoader";
import { showToast } from "@/src/components/Toast";
import { useTabBarHeight } from "@/src/hooks/useTabBarHeight";
import { formatLongDate, greetingFor, pluralize } from "@/src/lib/dates";
import { requestCalendarAccess } from "@/src/lib/calendar";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { useFlowStats } from "@/src/data/queries";
import { Task, sortTasks } from "@/src/data/model";
import { toggleTask } from "@/src/data/actions";
import { reorderTasks } from "@/src/data/repo";
import { haptic } from "@/src/lib/haptics";
import { RitualCard } from "@/src/features/rituals/RitualCard";
import { CaptureButton, useQuickCapture } from "@/src/features/capture/QuickCapture";
import { preferences, type TodayView } from "@/src/features/settings/preferences";
import { CapacityBanner, ReadinessBar, TriageBanner, UpNextCard, ViewSwitcher } from "@/src/features/today/TodayCards";
import { TimelineView } from "@/src/features/today/TimelineView";
import { MatrixView } from "@/src/features/matrix/MatrixView";
import { computeCapacity } from "@/src/features/today/capacity";
import { useCalendarEvents } from "@/src/features/today/useCalendarEvents";

const editTask = (task: Task) => router.push({ pathname: "/task-editor", params: { id: task.id } });

function DragHandle({ title }: { title: string }) {
  const { Colors, styles } = useTheme(makeStyles);
  const drag = useReorderableDrag();
  return (
    <Pressable
      onLongPress={() => {
        haptic.firm();
        drag();
      }}
      delayLongPress={150}
      hitSlop={8}
      style={styles.handle}
      accessibilityRole="button"
      accessibilityLabel={`Reorder ${title}`}
      accessibilityHint="Press and hold, then drag"
    >
      <Ionicons name="reorder-three" size={22} color={Colors.textTertiary} />
    </Pressable>
  );
}

function ReorderableTask({ task }: { task: Task }) {
  return (
    <TaskRow
      task={task}
      onToggle={toggleTask}
      onEdit={editTask}
      trailing={task.done ? undefined : <DragHandle title={task.title} />}
    />
  );
}

function DomainSection({ domain, tasks }: { domain: Domain; tasks: Task[] }) {
  const { styles } = useTheme(makeStyles);
  const meta = DOMAIN_META[domain];
  const done = tasks.filter((t) => t.done).length;
  const sorted = sortTasks(tasks);

  // Hold the handle and drag: the new order is saved as sort_order and syncs
  function onReorder({ from, to }: ReorderableListReorderEvent) {
    const open = sorted.filter((t) => !t.done);
    if (from >= open.length || to >= open.length) return;
    const ids = open.map((t) => t.id);
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    haptic.select();
    reorderTasks(ids);
  }

  return (
    <View style={styles.domainSection}>
      <View style={styles.domainHeader}>
        <View style={[styles.domainDot, { backgroundColor: meta.color }]} />
        <Text style={styles.domainLabel}>{meta.label}</Text>
        <Text style={styles.domainCount} accessibilityLabel={`${done} of ${tasks.length} done`}>
          {done}/{tasks.length}
        </Text>
      </View>
      <View style={styles.domainCard}>
        <NestedReorderableList
          data={sorted}
          keyExtractor={(t: Task) => t.id}
          renderItem={({ item }: ListRenderItemInfo<Task>) => <ReorderableTask task={item} />}
          ItemSeparatorComponent={TaskDivider}
          onReorder={onReorder}
          scrollable={false}
        />
      </View>
    </View>
  );
}

export default function DashboardScreen() {
  const { Colors, styles } = useTheme(makeStyles);
  const capture = useQuickCapture();
  const stats = useFlowStats();
  const auth = useAuth();
  const { contentPaddingBottom } = useTabBarHeight();
  const [view, setView] = useState<TodayView>(preferences.todayView);
  const [calendarOn, setCalendarOn] = useState(preferences.calendar);
  const today = stats?.today ?? new Date();
  const { data: events = [] } = useCalendarEvents(today, calendarOn);

  if (!stats) return <ScreenLoader />;

  const capacity = computeCapacity(
    stats.tasks,
    events.filter((e) => !e.allDay).map((e) => ({ start: e.start, end: e.end })),
    new Date(),
    preferences.workdayEnd()
  );

  function changeView(v: TodayView) {
    preferences.setTodayView(v);
    setView(v);
  }

  async function connectCalendar() {
    if (await requestCalendarAccess()) {
      preferences.setCalendar(true);
      setCalendarOn(true);
      showToast("Calendar connected · meetings now show on Today");
    } else {
      showToast({ tone: "info", message: "Allow calendar access in your phone's settings to show meetings." });
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollViewContainer
        contentContainerStyle={[styles.scroll, { paddingBottom: contentPaddingBottom + 72 }]}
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
            onPress={() => router.push("/settings")}
            activeOpacity={0.8}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={`Settings for ${auth.displayName}`}
          >
            <Avatar uri={auth.avatarUrl} initials={auth.status === "signedIn" ? auth.initials : undefined} />
          </TouchableOpacity>
        </View>

        <ReadinessBar
          water={stats.water.count}
          waterGoal={preferences.waterGoal()}
          energy={stats.energyToday}
          streak={stats.streak}
        />

        <RitualCard now={new Date()} />

        <UpNextCard task={stats.upNext} />
        <TriageBanner count={stats.rolledOver.length} />
        <CapacityBanner capacity={capacity} />

        {/* ── Today's tasks ── */}
        <SectionHeader
          title="Today's focus"
          right={stats.todayTasks.length ? `${stats.todayDoneCount}/${stats.todayTasks.length}` : undefined}
        />
        <ViewSwitcher value={view} onChange={changeView} />

        {view === "matrix" ? (
          <MatrixView todayTasks={stats.todayTasks} allOpen={stats.tasks.filter((t) => !t.done)} />
        ) : stats.todayTasks.length === 0 && view === "list" ? (
          <View style={styles.emptyCard}>
            <Ionicons name="sunny-outline" size={28} color={Colors.textTertiary} />
            <Text style={styles.emptyTitle}>Nothing planned yet</Text>
            <Text style={styles.emptyBody}>
              Capture what&apos;s on your mind. Try &quot;Review PR at 10am !1 30m&quot;.
            </Text>
            <TouchableOpacity style={styles.emptyButton} onPress={() => capture.open()} accessibilityRole="button">
              <Ionicons name="add" size={18} color={Colors.textOnPrimary} />
              <Text style={styles.emptyButtonText}>Capture a task</Text>
            </TouchableOpacity>
          </View>
        ) : view === "timeline" ? (
          <TimelineView
            tasks={stats.todayTasks}
            events={events}
            now={new Date()}
            calendarOn={calendarOn}
            onConnectCalendar={connectCalendar}
          />
        ) : (
          DOMAINS.map((domain) => {
            const tasks = stats.todayTasks.filter((t) => t.domain === domain);
            return tasks.length > 0 ? <DomainSection key={domain} domain={domain} tasks={tasks} /> : null;
          })
        )}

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
      </ScrollViewContainer>
      <CaptureButton />
    </SafeAreaView>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: Colors.background },
    scroll: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.lg, gap: Spacing.base },

    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: Spacing.xs },
    headerLeft: { gap: 2, flex: 1 },
    todayLabel: {
      fontFamily: FontFamily.bodyMedium,
      fontSize: FontSize.xs,
      color: Colors.textTertiary,
      letterSpacing: 0.5,
      textTransform: "uppercase",
    },
    greeting: { fontFamily: FontFamily.headingSemiBold, fontSize: FontSize.xxl, color: Colors.textPrimary, letterSpacing: -0.5 },

    domainSection: { gap: Spacing.xs },
    domainHeader: { flexDirection: "row", alignItems: "center", gap: Spacing.sm, paddingLeft: Spacing.xxs },
    domainDot: { width: 8, height: 8, borderRadius: Radius.full },
    domainLabel: { flex: 1, fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.textSecondary, letterSpacing: 0.5 },
    domainCount: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.xs, color: Colors.textTertiary },
    domainCard: { backgroundColor: Colors.surface, borderRadius: Radius.xl, overflow: "hidden", ...Shadows.xs },
    handle: { width: 32, minHeight: 44, justifyContent: "center", alignItems: "center", marginRight: -Spacing.sm },

    emptyCard: { alignItems: "center", gap: Spacing.xs, backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.xl, ...Shadows.xs },
    emptyTitle: { fontFamily: FontFamily.headingMedium, fontSize: FontSize.base, color: Colors.textPrimary },
    emptyBody: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, lineHeight: FontSize.sm * 1.5, color: Colors.textSecondary, textAlign: "center" },
    emptyButton: {
      marginTop: Spacing.sm,
      flexDirection: "row",
      gap: Spacing.xs,
      alignItems: "center",
      minHeight: 44,
      paddingHorizontal: Spacing.lg,
      borderRadius: Radius.pill,
      backgroundColor: Colors.primary,
    },
    emptyButtonText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.textOnPrimary },

    chartCard: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.base, gap: Spacing.base, marginTop: Spacing.sm, ...Shadows.xs },
    chartHeader: { gap: Spacing.xxs },
    chartTitle: { fontFamily: FontFamily.headingMedium, fontSize: FontSize.md, color: Colors.textPrimary },
    chartSubtitle: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.xs, lineHeight: FontSize.xs * 1.5, color: Colors.textTertiary },
  });
