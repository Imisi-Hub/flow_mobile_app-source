/**
 * projects.tsx
 *
 * Layout family: KANBAN-COLUMN SUMMARY + TASK LIST
 * Structurally distinct from Dashboard: no header greeting, no stats chips.
 * Instead: domain filter chips at top, project progress cards
 * (horizontal progress bar + task count), unified task list below.
 *
 * Progress expressed as a linear progress bar (Streaks-style data viz),
 * not badges or icons. Project counts are derived from the shared task
 * store, so ticking a task here or on Today moves the bar.
 * Touch targets: domain filter chips are a scrollable pill row (min 44pt).
 */
import React, { useState } from "react";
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
import { FontFamily, FontSize, Spacing, Radius, Shadows, TextStyles, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { DOMAINS, DOMAIN_META, Domain } from "@/src/constants/taxonomy";
import { WeeklyBarChart } from "@/src/components/WeeklyBarChart";
import { TaskRow, TaskDivider } from "@/src/components/TaskRow";
import { ProgressBar } from "@/src/components/ProgressBar";
import { SectionHeader } from "@/src/components/SectionHeader";
import { useTabBarHeight } from "@/src/hooks/useTabBarHeight";
import { formatDueDate, parseDay, pluralize } from "@/src/lib/dates";
import { useFlowStats } from "@/src/data/queries";
import { Project, Task, projectProgress } from "@/src/data/model";
import { toggleTask } from "@/src/data/actions";
import { ScreenLoader } from "@/src/components/ScreenLoader";
import { CaptureButton } from "@/src/features/capture/QuickCapture";

type DomainFilter = "all" | Domain;

const editTask = (task: Task) => router.push({ pathname: "/task-editor", params: { id: task.id } });

const FILTERS: { key: DomainFilter; label: string }[] = [
  { key: "all", label: "All" },
  ...DOMAINS.map((d) => ({ key: d, label: DOMAIN_META[d].label })),
];

// ---------------------------------------------------------------------------
// ProjectCard
// ---------------------------------------------------------------------------

function ProjectCard({ project, tasks, today }: { project: Project; tasks: Task[]; today: Date }) {
  const { Colors, styles } = useTheme(makeStyles);
  const meta = DOMAIN_META[project.domain];
  const { done, total } = projectProgress(project.id, tasks);
  const due = project.dueDate ? formatDueDate(parseDay(project.dueDate), today) : null;

  return (
    <Pressable
      style={styles.projectCard}
      onPress={() => router.push({ pathname: "/project/[id]", params: { id: project.id } })}
      android_ripple={{ color: Colors.borderLight }}
      accessibilityRole="button"
      accessibilityHint="Opens the project"
      accessibilityLabel={`${project.name}, ${meta.label}${due ? `, ${due.label}` : ""}, ${done} of ${total} tasks done`}
    >
      <View style={styles.projectCardTop}>
        <View style={[styles.projectDomainPip, { backgroundColor: meta.color }]} />
        <View style={styles.projectCardInfo}>
          <Text style={styles.projectName}>{project.name}</Text>
          <View style={styles.projectMetaRow}>
            <Text style={styles.projectMeta}>{meta.label}</Text>
            {due ? (
              <>
                <Text style={styles.projectMeta}>·</Text>
                {due.overdue ? (
                  <Ionicons name="alert-circle" size={13} color={Colors.error} />
                ) : null}
                <Text style={[styles.projectMeta, due.overdue && styles.projectMetaOverdue]}>
                  {due.label}
                </Text>
              </>
            ) : null}
          </View>
        </View>
        <Text style={styles.projectRatio}>
          {done}/{total}
        </Text>
      </View>
      <ProgressBar progress={total ? done / total : 0} color={meta.color} height={5} />
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Main screen
// ---------------------------------------------------------------------------

export default function ProjectsScreen() {
  const { Colors, styles } = useTheme(makeStyles);
  const [activeDomain, setActiveDomain] = useState<DomainFilter>("all");
  const [showCompleted, setShowCompleted] = useState(false);
  const stats = useFlowStats();
  const { contentPaddingBottom } = useTabBarHeight();

  if (!stats) return <ScreenLoader />;

  const projectName = Object.fromEntries(stats.projects.map((p) => [p.id, p.name]));
  const inFilter = (domain: Domain) => activeDomain === "all" || domain === activeDomain;
  const filteredProjects = stats.projects.filter((p) => p.status === "active" && inFilter(p.domain));
  // Project order, then the shared sort within each project
  const projectTasks = filteredProjects.flatMap((p) =>
    stats.tasks.filter((t) => t.projectId === p.id)
  );
  const openTasks = projectTasks.filter((t) => !t.done);
  const completedTasks = projectTasks.filter((t) => t.done);

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: contentPaddingBottom }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ── */}
        <View style={styles.header}>
          <Text style={styles.headerTitle} accessibilityRole="header">Projects</Text>
          <TouchableOpacity
            id="projects-add"
            style={styles.addButton}
            onPress={() => router.push("/project-editor")}
            activeOpacity={0.8}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="New project"
          >
            <Ionicons name="add" size={22} color={Colors.textOnPrimary} />
          </TouchableOpacity>
        </View>

        {/* ── Domain filter chips (bleed to the screen edges) ── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filtersScroller}
          contentContainerStyle={styles.filtersRow}
        >
          {FILTERS.map((d) => {
            const active = activeDomain === d.key;
            return (
              <TouchableOpacity
                key={d.key}
                id={`projects-filter-${d.key}`}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => setActiveDomain(d.key)}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`Show ${d.label} projects`}
              >
                <Text style={[styles.filterLabel, active && styles.filterLabelActive]}>
                  {d.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* ── Weekly summary ── */}
        <View style={styles.chartCard}>
          <View style={styles.chartLeft}>
            <Text style={styles.chartBigNum}>{stats.tasksThisWeek}</Text>
            <Text style={styles.chartCaption}>
              {stats.tasksThisWeek === 1 ? "task" : "tasks"} done{"\n"}this week
            </Text>
          </View>
          <View style={styles.chartRight}>
            <WeeklyBarChart
              data={stats.weekTasks}
              height={56}
              variant="onDark"
              accessibilityLabel={`${pluralize(stats.tasksThisWeek, "task")} done this week`}
            />
          </View>
        </View>

        {/* ── Projects ── */}
        <SectionHeader title="Active projects" />
        {filteredProjects.map((p) => (
          <ProjectCard key={p.id} project={p} tasks={stats.tasks} today={stats.today} />
        ))}

        {filteredProjects.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="folder-open-outline" size={36} color={Colors.textTertiary} />
            <Text style={styles.emptyText}>No projects in this domain yet</Text>
          </View>
        )}

        {/* ── Task list ── */}
        <SectionHeader title="Open tasks" right={String(openTasks.length)} />
        <View style={styles.taskList}>
          {openTasks.map((task, idx) => (
            <React.Fragment key={task.id}>
              <TaskRow
                task={task}
                onToggle={toggleTask}
                onEdit={editTask}
                meta={task.projectId ? projectName[task.projectId] : undefined}
              />
              {idx < openTasks.length - 1 && <TaskDivider />}
            </React.Fragment>
          ))}
          {openTasks.length === 0 && (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>All tasks complete</Text>
            </View>
          )}
        </View>

        {/* ── Completed (collapsed by default) ── */}
        {completedTasks.length > 0 && (
          <>
            <Pressable
              id="projects-toggle-completed"
              style={styles.completedToggle}
              onPress={() => setShowCompleted((v) => !v)}
              accessibilityRole="button"
              accessibilityState={{ expanded: showCompleted }}
              accessibilityLabel={`Completed, ${completedTasks.length}`}
            >
              <Text style={styles.completedToggleText}>
                Completed ({completedTasks.length})
              </Text>
              <Ionicons
                name={showCompleted ? "chevron-up" : "chevron-down"}
                size={16}
                color={Colors.textTertiary}
              />
            </Pressable>
            {showCompleted && (
              <View style={styles.taskList}>
                {completedTasks.map((task, idx) => (
                  <React.Fragment key={task.id}>
                    <TaskRow
                      task={task}
                      onToggle={toggleTask}
                onEdit={editTask}
                      meta={task.projectId ? projectName[task.projectId] : undefined}
                    />
                    {idx < completedTasks.length - 1 && <TaskDivider />}
                  </React.Fragment>
                ))}
              </View>
            )}
          </>
        )}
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

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: Spacing.xs,
  },
  headerTitle: {
    ...TextStyles.h2,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
    ...Shadows.sm,
  },

  // Filters -- negative margin lets chips scroll under the page gutter
  filtersScroller: {
    marginHorizontal: -Spacing.xl,
    flexGrow: 0,
  },
  filtersRow: {
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
  },
  filterPill: {
    paddingHorizontal: Spacing.base,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    minHeight: 44,
    justifyContent: "center",
  },
  filterPillActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterLabel: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  filterLabelActive: {
    color: Colors.textOnPrimary,
  },

  // Summary card
  chartCard: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: Spacing.lg,
    backgroundColor: Colors.primarySurface,
    borderRadius: Radius.xl,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    ...Shadows.sm,
  },
  chartLeft: {
    // keep clear of the day-label row under the bars
    paddingBottom: FontSize.xs * 1.4 + Spacing.xs,
  },
  chartBigNum: {
    fontFamily: FontFamily.headingBold,
    fontSize: FontSize.xxxl,
    color: Colors.textOnDark,
    lineHeight: FontSize.xxxl * 1.1,
  },
  chartCaption: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: FontSize.xs,
    lineHeight: FontSize.xs * 1.4,
    color: Colors.textOnDark,
    marginTop: 2,
  },
  chartRight: {
    flex: 1,
  },

  // Project cards
  projectCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    gap: Spacing.sm,
    ...Shadows.xs,
  },
  projectCardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  projectDomainPip: {
    width: 10,
    height: 10,
    borderRadius: Radius.full,
    flexShrink: 0,
  },
  projectCardInfo: {
    flex: 1,
    gap: 2,
  },
  projectName: {
    fontFamily: FontFamily.headingMedium,
    fontSize: FontSize.base,
    color: Colors.textPrimary,
  },
  projectMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  projectMeta: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
  },
  projectMetaOverdue: {
    fontFamily: FontFamily.bodySemiBold,
    color: Colors.error,
  },
  projectRatio: {
    fontFamily: FontFamily.headingBold,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },

  // Task list
  taskList: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    overflow: "hidden",
    ...Shadows.xs,
  },
  completedToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    minHeight: 44,
    alignSelf: "flex-start",
    paddingHorizontal: Spacing.xxs,
  },
  completedToggleText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },

  emptyState: {
    padding: Spacing.xl,
    alignItems: "center",
    gap: Spacing.sm,
  },
  emptyText: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.sm,
    color: Colors.textTertiary,
    textAlign: "center",
  },
});
