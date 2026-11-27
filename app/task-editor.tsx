/**
 * task-editor.tsx
 * Modal for adding (no id) or editing (?id=) a task.
 * Opened from Today's quick-add, a long-press on any TaskRow, or a project.
 *
 * Params: id? · projectId? (preselect) · day? ("today" | "someday")
 */
import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { FontFamily, FontSize, Radius, Spacing, Shadows, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { DOMAIN_META, QUADRANT_META, Quadrant } from "@/src/constants/taxonomy";
import { ChipGroup, ChipOption } from "@/src/components/ChipGroup";
import { ScreenLoader } from "@/src/components/ScreenLoader";
import { useFlowStats } from "@/src/data/queries";
import { domainKeyResolver } from "@/src/data/model";
import { createTask, deleteTask, updateTask } from "@/src/data/repo";
import { addDays, dateKey, formatShortDate, parseDay } from "@/src/lib/dates";

type DayChoice = "today" | "tomorrow" | "someday" | "keep";
const TIME_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/;

function normaliseTime(input: string): string | null {
  const m = input.trim().match(TIME_RE);
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : null;
}

export default function TaskEditorScreen() {
  const params = useLocalSearchParams<{ id?: string; projectId?: string; day?: string }>();
  const stats = useFlowStats();
  if (!stats) return <ScreenLoader />;
  const existing = params.id ? stats.tasks.find((t) => t.id === params.id) : undefined;
  return (
    <TaskForm
      // remount when switching between tasks
      key={existing?.id ?? "new"}
      stats={stats}
      existing={existing}
      defaultProjectId={params.projectId}
      defaultDay={params.day === "someday" ? "someday" : "today"}
    />
  );
}

type Stats = NonNullable<ReturnType<typeof useFlowStats>>;

function TaskForm({
  stats,
  existing,
  defaultProjectId,
  defaultDay,
}: {
  stats: Stats;
  existing?: Stats["tasks"][number];
  defaultProjectId?: string;
  defaultDay: DayChoice;
}) {
  const { Colors, styles } = useTheme(makeStyles);
  const today = stats.today;
  const todayKey = dateKey(today);
  const tomorrowKey = dateKey(addDays(today, 1));
  const domainOf = domainKeyResolver(stats.domains);
  const preselectedProject = stats.projects.find((p) => p.id === (existing?.projectId ?? defaultProjectId));

  const initialDay: DayChoice = existing
    ? !existing.plannedFor
      ? "someday"
      : existing.plannedFor === todayKey
      ? "today"
      : existing.plannedFor === tomorrowKey
      ? "tomorrow"
      : "keep"
    : preselectedProject
    ? "someday"
    : defaultDay;

  const [title, setTitle] = useState(existing?.title ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [domainId, setDomainId] = useState<string>(
    existing?.domainId ?? preselectedProject?.domainId ?? stats.domains[0]?.id ?? ""
  );
  const [quadrant, setQuadrant] = useState<Quadrant>(existing?.quadrant ?? "Q2");
  const [day, setDay] = useState<DayChoice>(initialDay);
  const [time, setTime] = useState(existing?.time ?? "");
  const [projectId, setProjectId] = useState<string>(preselectedProject?.id ?? "none");

  const domainOptions: ChipOption<string>[] = stats.domains.map((d) => {
    const meta = DOMAIN_META[domainOf(d.id)];
    return { value: d.id, label: d.name, dot: meta.color, color: meta.color };
  });

  const quadrantOptions: ChipOption<Quadrant>[] = (Object.keys(QUADRANT_META) as Quadrant[]).map((q) => ({
    value: q,
    label: QUADRANT_META[q].label,
    color: QUADRANT_META[q].color,
    selectedBg: QUADRANT_META[q].bg,
    selectedText: QUADRANT_META[q].color,
  }));

  const dayOptions: ChipOption<DayChoice>[] = [
    { value: "today", label: "Today" },
    { value: "tomorrow", label: "Tomorrow" },
    { value: "someday", label: "Someday" },
    ...(existing?.plannedFor && initialDay === "keep"
      ? [{ value: "keep" as const, label: formatShortDate(parseDay(existing.plannedFor), today) }]
      : []),
  ];

  const projectOptions: ChipOption<string>[] = [
    { value: "none", label: "No project" },
    ...stats.projects
      .filter((p) => p.status === "active" && (p.domainId === domainId || p.id === projectId))
      .map((p) => ({ value: p.id, label: p.name })),
  ];

  function plannedFor(): string | null {
    if (day === "today") return todayKey;
    if (day === "tomorrow") return tomorrowKey;
    if (day === "keep") return existing?.plannedFor ?? null;
    return null;
  }

  function handleSave() {
    if (!title.trim()) {
      Alert.alert("Add a title", "What do you need to do?");
      return;
    }
    let plannedTime: string | null = null;
    if (time.trim()) {
      plannedTime = normaliseTime(time);
      if (!plannedTime) {
        Alert.alert("Check the time", "Use 24-hour time, like 09:30 or 14:00.");
        return;
      }
    }
    const values = {
      title,
      notes: notes.trim() || null,
      domain_id: domainId || null,
      quadrant,
      project_id: projectId === "none" ? null : projectId,
      planned_for: plannedFor(),
      planned_time: plannedFor() ? plannedTime : null,
    };
    if (existing) updateTask(existing.id, values);
    else createTask(values);
    router.back();
  }

  function handleDelete() {
    if (!existing) return;
    Alert.alert("Delete task?", `"${existing.title}" will be removed.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          deleteTask(existing.id);
          router.back();
        },
      },
    ]);
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <TextInput
          id="task-title"
          style={styles.titleInput}
          value={title}
          onChangeText={setTitle}
          placeholder="What needs doing?"
          placeholderTextColor={Colors.textDisabled}
          autoFocus={!existing}
          maxLength={300}
          multiline
          accessibilityLabel="Task title"
        />

        <ChipGroup label="Domain" options={domainOptions} value={domainId} onChange={(v) => {
          setDomainId(v);
          // a project belongs to one domain
          if (projectId !== "none" && stats.projects.find((p) => p.id === projectId)?.domainId !== v) {
            setProjectId("none");
          }
        }} />
        <ChipGroup label="Priority" options={quadrantOptions} value={quadrant} onChange={setQuadrant} />
        <ChipGroup label="When" options={dayOptions} value={day} onChange={setDay} />

        {day !== "someday" && (
          <View style={styles.field}>
            <Text style={styles.label}>TIME (OPTIONAL)</Text>
            <TextInput
              id="task-time"
              style={styles.input}
              value={time}
              onChangeText={setTime}
              placeholder="e.g. 09:30"
              placeholderTextColor={Colors.textDisabled}
              keyboardType="numbers-and-punctuation"
              maxLength={5}
              accessibilityLabel="Time, 24-hour"
            />
          </View>
        )}

        {projectOptions.length > 1 && (
          <ChipGroup label="Project" options={projectOptions} value={projectId} onChange={setProjectId} />
        )}

        <View style={styles.field}>
          <Text style={styles.label}>NOTES</Text>
          <TextInput
            id="task-notes"
            style={[styles.input, styles.notes]}
            value={notes}
            onChangeText={setNotes}
            placeholder="Anything to remember"
            placeholderTextColor={Colors.textDisabled}
            multiline
            accessibilityLabel="Notes"
          />
        </View>

        <TouchableOpacity
          id="task-save"
          style={styles.save}
          onPress={handleSave}
          activeOpacity={0.88}
          accessibilityRole="button"
        >
          <Text style={styles.saveText}>{existing ? "Save changes" : "Add task"}</Text>
        </TouchableOpacity>

        {existing && (
          <TouchableOpacity
            id="task-delete"
            style={styles.delete}
            onPress={handleDelete}
            accessibilityRole="button"
          >
            <Text style={styles.deleteText}>Delete task</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    padding: Spacing.xl,
    gap: Spacing.xl,
  },
  titleInput: {
    fontFamily: FontFamily.headingMedium,
    fontSize: FontSize.xl,
    color: Colors.textPrimary,
    minHeight: 56,
    borderBottomWidth: 1.5,
    borderBottomColor: Colors.border,
    paddingVertical: Spacing.sm,
  },
  field: {
    gap: Spacing.sm,
  },
  label: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.xs,
    letterSpacing: 1.5,
    color: Colors.textTertiary,
  },
  input: {
    minHeight: 48,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.base,
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.base,
    color: Colors.textPrimary,
  },
  notes: {
    minHeight: 96,
    paddingTop: Spacing.md,
    textAlignVertical: "top",
  },
  save: {
    minHeight: 52,
    borderRadius: Radius.xl,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
    ...Shadows.sm,
  },
  saveText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.base,
    color: Colors.textOnPrimary,
  },
  delete: {
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
  },
  deleteText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.sm,
    color: Colors.error,
  },
});
