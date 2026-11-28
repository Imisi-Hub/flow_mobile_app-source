/**
 * project/[id].tsx
 * Project detail: progress, milestones and the project's tasks, with inline
 * task creation ("Add a task to this project" without leaving the screen).
 * Edit / archive / delete live in the project editor (header button).
 */
import React, { useState } from "react";
import { View, Text, TextInput, StyleSheet, ScrollView, TouchableOpacity, Pressable, KeyboardAvoidingView, Platform } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { FontFamily, FontSize, Radius, Shadows, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { DOMAIN_META } from "@/src/constants/taxonomy";
import { ScreenLoader } from "@/src/components/ScreenLoader";
import { ProgressBar } from "@/src/components/ProgressBar";
import { SectionHeader } from "@/src/components/SectionHeader";
import { TaskRow, TaskDivider } from "@/src/components/TaskRow";
import { showToast } from "@/src/components/Toast";
import { useFlowStats } from "@/src/data/queries";
import { sortTasks, type Task } from "@/src/data/model";
import { toggleTask } from "@/src/data/actions";
import { createTask } from "@/src/data/repo";
import { dateKey, formatDayLabel, formatDueDate, parseDay, pluralize } from "@/src/lib/dates";
import { LIMITS, validate } from "@/src/lib/validation";
import { haptic } from "@/src/lib/haptics";

const editTask = (task: Task) => router.push({ pathname: "/task-editor", params: { id: task.id } });

export default function ProjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { Colors, styles } = useTheme(makeStyles);
  const insets = useSafeAreaInsets();
  const stats = useFlowStats();
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);
  const [forToday, setForToday] = useState(true);
  const [showDone, setShowDone] = useState(false);

  if (!stats) return <ScreenLoader />;
  const project = stats.projects.find((p) => p.id === id);
  if (!project) {
    return (
      <View style={[styles.root, styles.center]}>
        <Text style={styles.emptyText}>This project no longer exists.</Text>
      </View>
    );
  }

  const meta = DOMAIN_META[project.domain];
  const tasks = sortTasks(stats.tasks.filter((t) => t.projectId === project.id));
  const open = tasks.filter((t) => !t.done);
  const done = tasks.filter((t) => t.done);
  const milestones = tasks
    .filter((t) => t.milestone)
    .sort((a, b) => (a.plannedFor ?? "9999").localeCompare(b.plannedFor ?? "9999"));
  const due = project.dueDate ? formatDueDate(parseDay(project.dueDate), stats.today) : null;
  const estimateLeft = open.reduce((s, t) => s + (t.estimateMinutes ?? 0), 0);

  function addInline() {
    const r = validate.taskTitle(draft);
    if (!r.ok) {
      setDraftError(r.error);
      haptic.warn();
      return;
    }
    createTask({
      title: r.value,
      domain_id: project!.domainId,
      project_id: project!.id,
      quadrant: "Q2",
      planned_for: forToday ? dateKey(stats!.today) : null,
    });
    haptic.success();
    setDraft("");
    setDraftError(null);
    showToast(forToday ? "Added to the project and Today" : "Added to the project");
  }

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Stack.Screen
        options={{
          title: project.name,
          headerRight: () => (
            <TouchableOpacity
              id="project-edit"
              onPress={() => router.push({ pathname: "/project-editor", params: { id: project.id } })}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Edit project"
            >
              <Ionicons name="create-outline" size={22} color={Colors.textPrimary} />
            </TouchableOpacity>
          ),
        }}
      />
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + Spacing.section }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Summary ── */}
        <View style={styles.summary}>
          <View style={styles.summaryTop}>
            <View style={[styles.pip, { backgroundColor: meta.color }]} />
            <Text style={styles.domain}>{meta.label}</Text>
            {due ? (
              <Text style={[styles.due, due.overdue && { color: Colors.error }]}>{due.label}</Text>
            ) : null}
          </View>
          <Text style={styles.ratio}>
            {done.length}
            <Text style={styles.ratioOf}> / {tasks.length} done</Text>
          </Text>
          <ProgressBar progress={tasks.length ? done.length / tasks.length : 0} color={meta.color} height={8} />
          {estimateLeft > 0 ? (
            <Text style={styles.estimate}>
              About {estimateLeft >= 60 ? `${Math.round((estimateLeft / 60) * 10) / 10}h` : `${estimateLeft}m`} of work left
            </Text>
          ) : null}
        </View>

        {/* ── Inline add ── */}
        <View style={styles.addCard}>
          <View style={styles.addRow}>
            <TextInput
              id="project-inline-task"
              style={styles.addInput}
              value={draft}
              onChangeText={(v) => {
                setDraft(v);
                if (draftError) setDraftError(null);
              }}
              placeholder={`Add a task to ${project.name}`}
              placeholderTextColor={Colors.textTertiary}
              maxLength={LIMITS.title}
              returnKeyType="done"
              blurOnSubmit={false}
              onSubmitEditing={addInline}
              accessibilityLabel="New task title"
            />
            <TouchableOpacity style={styles.addButton} onPress={addInline} accessibilityRole="button" accessibilityLabel="Add task">
              <Ionicons name="add" size={22} color={Colors.textOnPrimary} />
            </TouchableOpacity>
          </View>
          <Pressable
            style={styles.todayToggle}
            onPress={() => {
              haptic.select();
              setForToday((v) => !v);
            }}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: forToday }}
          >
            <Ionicons name={forToday ? "checkbox" : "square-outline"} size={18} color={forToday ? Colors.primaryText : Colors.textTertiary} />
            <Text style={styles.todayToggleText}>Also put it on Today</Text>
          </Pressable>
          {draftError ? <Text style={styles.error}>{draftError}</Text> : null}
          <TouchableOpacity
            style={styles.moreLink}
            onPress={() => router.push({ pathname: "/task-editor", params: { projectId: project.id } })}
            accessibilityRole="button"
          >
            <Text style={styles.moreLinkText}>More options (date, estimate, checklist…)</Text>
          </TouchableOpacity>
        </View>

        {/* ── Milestones ── */}
        {milestones.length > 0 ? (
          <>
            <SectionHeader title="Milestones" />
            <View style={styles.card}>
              {milestones.map((m, i) => (
                <Pressable key={m.id} style={[styles.milestone, i > 0 && styles.milestoneBorder]} onPress={() => editTask(m)} accessibilityRole="button">
                  <Ionicons name={m.done ? "flag" : "flag-outline"} size={18} color={m.done ? Colors.success : Colors.primaryText} />
                  <Text style={[styles.milestoneTitle, m.done && styles.milestoneDone]} numberOfLines={2}>
                    {m.title}
                  </Text>
                  <Text style={styles.milestoneDate}>{m.plannedFor ? formatDayLabel(m.plannedFor, stats.today) : "No date"}</Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}

        {/* ── Tasks ── */}
        <SectionHeader title="Open tasks" right={String(open.length)} />
        <View style={styles.card}>
          {open.map((task, idx) => (
            <React.Fragment key={task.id}>
              <TaskRow task={task} onToggle={toggleTask} onEdit={editTask} />
              {idx < open.length - 1 && <TaskDivider />}
            </React.Fragment>
          ))}
          {open.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="checkmark-done-outline" size={28} color={Colors.textTertiary} />
              <Text style={styles.emptyText}>
                {tasks.length ? "Everything here is done." : "No tasks yet. Add the first one above."}
              </Text>
            </View>
          ) : null}
        </View>

        {done.length > 0 ? (
          <>
            <Pressable
              style={styles.doneToggle}
              onPress={() => setShowDone((v) => !v)}
              accessibilityRole="button"
              accessibilityState={{ expanded: showDone }}
            >
              <Text style={styles.doneToggleText}>Completed ({pluralize(done.length, "task")})</Text>
              <Ionicons name={showDone ? "chevron-up" : "chevron-down"} size={16} color={Colors.textTertiary} />
            </Pressable>
            {showDone ? (
              <View style={styles.card}>
                {done.map((task, idx) => (
                  <React.Fragment key={task.id}>
                    <TaskRow task={task} onToggle={toggleTask} onEdit={editTask} />
                    {idx < done.length - 1 && <TaskDivider />}
                  </React.Fragment>
                ))}
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: Colors.background },
    center: { justifyContent: "center", alignItems: "center", padding: Spacing.xl },
    scroll: { padding: Spacing.xl, gap: Spacing.base },
    summary: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.lg, gap: Spacing.md, ...Shadows.xs },
    summaryTop: { flexDirection: "row", alignItems: "center", gap: Spacing.sm },
    pip: { width: 10, height: 10, borderRadius: Radius.full },
    domain: { flex: 1, fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.textSecondary },
    due: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.textSecondary },
    ratio: { fontFamily: FontFamily.headingSemiBold, fontSize: FontSize.xxl, color: Colors.textPrimary },
    ratioOf: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.base, color: Colors.textTertiary },
    estimate: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, color: Colors.textTertiary },
    addCard: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.base, gap: Spacing.sm, ...Shadows.xs },
    addRow: { flexDirection: "row", gap: Spacing.sm },
    addInput: {
      flex: 1,
      minHeight: 48,
      borderRadius: Radius.lg,
      borderWidth: 1.5,
      borderColor: Colors.border,
      backgroundColor: Colors.background,
      paddingHorizontal: Spacing.base,
      fontFamily: FontFamily.bodyRegular,
      fontSize: FontSize.base,
      color: Colors.textPrimary,
    },
    addButton: { width: 48, height: 48, borderRadius: Radius.lg, backgroundColor: Colors.primary, justifyContent: "center", alignItems: "center" },
    todayToggle: { flexDirection: "row", alignItems: "center", gap: Spacing.sm, minHeight: 36 },
    todayToggleText: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.sm, color: Colors.textSecondary },
    error: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.sm, color: Colors.error },
    moreLink: { minHeight: 32, justifyContent: "center" },
    moreLinkText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.primaryText },
    card: { backgroundColor: Colors.surface, borderRadius: Radius.xl, overflow: "hidden", ...Shadows.xs },
    milestone: { flexDirection: "row", alignItems: "center", gap: Spacing.md, minHeight: 52, paddingHorizontal: Spacing.base },
    milestoneBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.divider },
    milestoneTitle: { flex: 1, fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textPrimary },
    milestoneDone: { color: Colors.textTertiary, textDecorationLine: "line-through" },
    milestoneDate: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.sm, color: Colors.textTertiary },
    empty: { alignItems: "center", gap: Spacing.sm, padding: Spacing.xl },
    emptyText: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, color: Colors.textSecondary, textAlign: "center" },
    doneToggle: { flexDirection: "row", alignItems: "center", gap: Spacing.xs, minHeight: 44 },
    doneToggleText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.textTertiary },
  });
