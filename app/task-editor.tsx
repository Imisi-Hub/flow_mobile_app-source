/**
 * task-editor.tsx
 * Modal for adding (no id) or editing (?id=) a task.
 * Opened from quick capture, tapping any task, a project, the matrix or triage.
 *
 * Params: id? · projectId? (preselect) · day? ("today" | "someday" | YYYY-MM-DD)
 *         quadrant? (Q1..Q4)
 *
 * Every field validates inline (no blocking dialogs) and the Save button sits
 * in a footer that clears the system navigation bar on every screen size.
 */
import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Linking,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { randomUUID } from "expo-crypto";
import { FontFamily, FontSize, Radius, Spacing, Shadows, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { DOMAIN_META, QUADRANT_META, Quadrant } from "@/src/constants/taxonomy";
import { ChipGroup, ChipOption } from "@/src/components/ChipGroup";
import { DateField, TimeField } from "@/src/components/DateTimeField";
import { TextField } from "@/src/components/TextField";
import { OptionSheet } from "@/src/components/Sheet";
import { ScreenLoader } from "@/src/components/ScreenLoader";
import { showToast } from "@/src/components/Toast";
import { useFlowStats } from "@/src/data/queries";
import { domainKeyResolver } from "@/src/data/model";
import { createTask, deleteTask, restoreTask, updateTask } from "@/src/data/repo";
import type { ChecklistItem } from "@/src/data/types";
import { addDays, dateKey, formatDayLabel, parseDay } from "@/src/lib/dates";
import { LIMITS, validate } from "@/src/lib/validation";
import { describeRule, presetForRule, ruleForPreset, type RepeatPreset } from "@/src/lib/recurrence";
import { haptic } from "@/src/lib/haptics";
import { blockFocusTime } from "@/src/lib/calendar";

type DayChoice = "today" | "tomorrow" | "someday" | "date";
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const QUADRANTS = Object.keys(QUADRANT_META) as Quadrant[];

const ESTIMATES = [
  { value: "0", label: "None" },
  { value: "15", label: "15m" },
  { value: "30", label: "30m" },
  { value: "45", label: "45m" },
  { value: "60", label: "1h" },
  { value: "120", label: "2h" },
  { value: "240", label: "4h" },
];

const REPEAT_OPTIONS: { value: RepeatPreset; label: string }[] = [
  { value: "none", label: "Doesn't repeat" },
  { value: "daily", label: "Every day" },
  { value: "weekdays", label: "Every weekday" },
  { value: "weekly", label: "Every week" },
  { value: "biweekly", label: "Every 2 weeks" },
  { value: "monthly", label: "Every month" },
  { value: "lastFriday", label: "Last Friday of the month" },
];

export default function TaskEditorScreen() {
  const params = useLocalSearchParams<{ id?: string; projectId?: string; day?: string; quadrant?: string }>();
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
      defaultDay={params.day}
      defaultQuadrant={QUADRANTS.includes(params.quadrant as Quadrant) ? (params.quadrant as Quadrant) : undefined}
    />
  );
}

type Stats = NonNullable<ReturnType<typeof useFlowStats>>;
type Task = Stats["tasks"][number];

function TaskForm({
  stats,
  existing,
  defaultProjectId,
  defaultDay,
  defaultQuadrant,
}: {
  stats: Stats;
  existing?: Task;
  defaultProjectId?: string;
  defaultDay?: string;
  defaultQuadrant?: Quadrant;
}) {
  const { Colors, styles } = useTheme(makeStyles);
  const insets = useSafeAreaInsets();
  const today = stats.today;
  const todayKey = dateKey(today);
  const tomorrowKey = dateKey(addDays(today, 1));
  const domainOf = domainKeyResolver(stats.domains);
  const preselectedProject = stats.projects.find((p) => p.id === (existing?.projectId ?? defaultProjectId));

  // Initial "when": an existing task keeps its day; new tasks default to Today
  // (including ones added from a project -- they should show up on Today).
  const initialPlanned: string | null = existing
    ? existing.plannedFor ?? null
    : defaultDay === "someday"
    ? null
    : defaultDay && DAY_RE.test(defaultDay)
    ? defaultDay
    : defaultDay === "tomorrow"
    ? tomorrowKey
    : todayKey;
  const choiceFor = (day: string | null): DayChoice =>
    !day ? "someday" : day === todayKey ? "today" : day === tomorrowKey ? "tomorrow" : "date";

  const [title, setTitle] = useState(existing?.title ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [link, setLink] = useState(existing?.url ?? "");
  const [domainId, setDomainId] = useState<string>(
    existing?.domainId ?? preselectedProject?.domainId ?? stats.domains[0]?.id ?? ""
  );
  const [quadrant, setQuadrant] = useState<Quadrant>(existing?.quadrant ?? defaultQuadrant ?? "Q2");
  const [day, setDay] = useState<DayChoice>(choiceFor(initialPlanned));
  const [customDay, setCustomDay] = useState<string>(
    initialPlanned && choiceFor(initialPlanned) === "date" ? initialPlanned : dateKey(addDays(today, 2))
  );
  const [time, setTime] = useState<string | null>(existing?.time ?? null);
  const [estimate, setEstimate] = useState(String(existing?.estimateMinutes ?? 0));
  const [projectId, setProjectId] = useState<string>(preselectedProject?.id ?? "none");
  const [milestone, setMilestone] = useState(existing?.milestone ?? false);
  const [repeat, setRepeat] = useState<string | null>(existing?.recurrence ?? null);
  const [checklist, setChecklist] = useState<ChecklistItem[]>(existing?.checklist ?? []);
  const [newStep, setNewStep] = useState("");
  const [repeatOpen, setRepeatOpen] = useState(false);
  const [errors, setErrors] = useState<{ title?: string; link?: string; notes?: string; step?: string; repeat?: string }>({});

  const plannedFor = day === "today" ? todayKey : day === "tomorrow" ? tomorrowKey : day === "date" ? customDay : null;

  const domainOptions: ChipOption<string>[] = stats.domains.map((d) => {
    const meta = DOMAIN_META[domainOf(d.id)];
    return { value: d.id, label: d.name, dot: meta.color, color: meta.color };
  });

  const quadrantOptions: ChipOption<Quadrant>[] = QUADRANTS.map((q) => ({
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
    { value: "date", label: day === "date" ? formatDayLabel(customDay, today) : "Pick a date" },
  ];

  const projectOptions: ChipOption<string>[] = [
    { value: "none", label: "No project" },
    ...stats.projects
      .filter((p) => p.status === "active" && (p.domainId === domainId || p.id === projectId))
      .map((p) => ({ value: p.id, label: p.name })),
  ];

  function addStep() {
    const r = validate.checklistItem(newStep);
    if (!r.ok) {
      setErrors((e) => ({ ...e, step: r.error }));
      return;
    }
    if (checklist.length >= LIMITS.checklistItems) {
      setErrors((e) => ({ ...e, step: `Up to ${LIMITS.checklistItems} steps per task.` }));
      return;
    }
    haptic.tap();
    setChecklist((c) => [...c, { id: randomUUID(), title: r.value, done: false }]);
    setNewStep("");
    setErrors((e) => ({ ...e, step: undefined }));
  }

  function handleSave() {
    const t = validate.taskTitle(title);
    const u = validate.url(link);
    const n = validate.notes(notes);
    const next = {
      title: t.ok ? undefined : t.error,
      link: u.ok ? undefined : u.error,
      notes: n.ok ? undefined : n.error,
      repeat: repeat && !plannedFor ? "Repeating tasks need a day to start from." : undefined,
    };
    setErrors(next);
    if (!t.ok || !u.ok || !n.ok || next.repeat) {
      haptic.warn();
      return;
    }
    const values = {
      title: t.value,
      notes: n.value,
      url: u.value,
      domain_id: domainId || null,
      quadrant,
      project_id: projectId === "none" ? null : projectId,
      planned_for: plannedFor,
      planned_time: plannedFor ? time : null,
      estimate_minutes: Number(estimate) || null,
      recurrence: plannedFor ? repeat : null,
      checklist,
      milestone: projectId !== "none" && milestone,
    };
    haptic.success();
    if (existing) {
      updateTask(existing.id, values);
      showToast("Task saved");
    } else {
      createTask(values);
      showToast(`Added to ${plannedFor ? formatDayLabel(plannedFor, today) : "Someday"}`);
    }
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
          showToast({ message: "Task deleted", icon: "trash-outline", action: { label: "Undo", onPress: () => restoreTask(existing.id) } });
        },
      },
    ]);
  }

  const repeatPreset = presetForRule(repeat);

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.titleWrap}>
          <TextInput
            id="task-title"
            style={[styles.titleInput, errors.title ? styles.titleError : null]}
            value={title}
            onChangeText={(v) => {
              setTitle(v);
              if (errors.title) setErrors((e) => ({ ...e, title: undefined }));
            }}
            placeholder="What needs doing?"
            placeholderTextColor={Colors.textTertiary}
            autoFocus={!existing}
            maxLength={LIMITS.title}
            multiline
            accessibilityLabel="Task title"
            accessibilityHint={errors.title}
          />
          {errors.title ? <Text style={styles.error}>{errors.title}</Text> : null}
        </View>

        <ChipGroup label="When" options={dayOptions} value={day} onChange={setDay} />
        {day === "date" ? (
          <DateField
            id="task-date"
            label="Date"
            placeholder="Pick a date"
            value={customDay}
            minimumDate={today}
            onChange={setCustomDay}
          />
        ) : null}

        {plannedFor ? (
          <View style={styles.row2}>
            <TimeField
              id="task-time"
              label="Time (optional)"
              placeholder="Any time"
              value={time}
              onChange={setTime}
              onClear={() => setTime(null)}
            />
          </View>
        ) : null}
        {plannedFor && time ? (
          <TouchableOpacity
            id="task-block-time"
            style={styles.blockTime}
            onPress={async () => {
              const t = validate.taskTitle(title);
              const start = parseDay(plannedFor);
              const [h, m] = time.split(":").map(Number);
              start.setHours(h, m, 0, 0);
              const ok = await blockFocusTime(t.ok ? t.value : "Focus", start, Number(estimate) || 30).catch(() => false);
              if (ok) haptic.success();
              showToast(
                ok
                  ? { message: `Blocked ${Number(estimate) || 30} min in your calendar`, icon: "calendar" }
                  : { tone: "info", message: "Allow calendar access in your phone's settings to block time." }
              );
            }}
            accessibilityRole="button"
          >
            <Ionicons name="calendar-outline" size={16} color={Colors.primaryText} />
            <Text style={styles.blockTimeText}>Block this time in my calendar</Text>
          </TouchableOpacity>
        ) : null}

        <ChipGroup label="Estimate" options={ESTIMATES} value={estimate} onChange={setEstimate} />
        <ChipGroup label="Priority" options={quadrantOptions} value={quadrant} onChange={setQuadrant} />
        <ChipGroup
          label="Domain"
          options={domainOptions}
          value={domainId}
          onChange={(v) => {
            setDomainId(v);
            // a project belongs to one domain
            if (projectId !== "none" && stats.projects.find((p) => p.id === projectId)?.domainId !== v) {
              setProjectId("none");
            }
          }}
        />

        {projectOptions.length > 1 && (
          <ChipGroup label="Project" options={projectOptions} value={projectId} onChange={setProjectId} />
        )}
        {projectId !== "none" ? (
          <Pressable
            id="task-milestone"
            style={styles.toggleRow}
            onPress={() => {
              haptic.select();
              setMilestone((m) => !m);
            }}
            accessibilityRole="switch"
            accessibilityState={{ checked: milestone }}
          >
            <Ionicons name={milestone ? "flag" : "flag-outline"} size={20} color={milestone ? Colors.primaryText : Colors.textTertiary} />
            <View style={styles.flex}>
              <Text style={styles.toggleLabel}>Project milestone</Text>
              <Text style={styles.toggleHint}>Highlighted on the project&apos;s timeline</Text>
            </View>
            <View style={[styles.switchTrack, milestone && styles.switchTrackOn]}>
              <View style={[styles.switchKnob, milestone && styles.switchKnobOn]} />
            </View>
          </Pressable>
        ) : null}

        {/* ── Repeat ── */}
        <View style={styles.field}>
          <Text style={styles.label}>REPEAT</Text>
          <Pressable
            id="task-repeat"
            style={[styles.selectBox, errors.repeat ? styles.selectError : null]}
            onPress={() => setRepeatOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Repeat: ${describeRule(repeat)}`}
          >
            <Ionicons name="repeat" size={18} color={repeat ? Colors.primaryText : Colors.textTertiary} />
            <Text style={[styles.selectText, !repeat && styles.placeholder]}>{describeRule(repeat)}</Text>
            <Ionicons name="chevron-down" size={16} color={Colors.textTertiary} />
          </Pressable>
          {errors.repeat ? <Text style={styles.error}>{errors.repeat}</Text> : null}
        </View>

        {/* ── Checklist ── */}
        <View style={styles.field}>
          <Text style={styles.label}>
            CHECKLIST{checklist.length ? ` · ${checklist.filter((c) => c.done).length}/${checklist.length}` : ""}
          </Text>
          {checklist.map((item) => (
            <View key={item.id} style={styles.stepRow}>
              <Pressable
                onPress={() => {
                  haptic.select();
                  setChecklist((c) => c.map((x) => (x.id === item.id ? { ...x, done: !x.done } : x)));
                }}
                hitSlop={8}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: item.done }}
                accessibilityLabel={item.title}
              >
                <Ionicons
                  name={item.done ? "checkbox" : "square-outline"}
                  size={22}
                  color={item.done ? Colors.success : Colors.textTertiary}
                />
              </Pressable>
              <Text style={[styles.stepText, item.done && styles.stepDone]}>{item.title}</Text>
              <Pressable
                onPress={() => setChecklist((c) => c.filter((x) => x.id !== item.id))}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${item.title}`}
              >
                <Ionicons name="close" size={18} color={Colors.textTertiary} />
              </Pressable>
            </View>
          ))}
          <View style={styles.addStepRow}>
            <TextInput
              id="task-step"
              style={[styles.stepInput, errors.step ? styles.selectError : null]}
              value={newStep}
              onChangeText={(v) => {
                setNewStep(v);
                if (errors.step) setErrors((e) => ({ ...e, step: undefined }));
              }}
              placeholder="Add a step"
              placeholderTextColor={Colors.textTertiary}
              maxLength={LIMITS.checklistItem}
              returnKeyType="done"
              blurOnSubmit={false}
              onSubmitEditing={addStep}
              accessibilityLabel="New checklist step"
            />
            <TouchableOpacity
              style={styles.addStepButton}
              onPress={addStep}
              accessibilityRole="button"
              accessibilityLabel="Add step"
            >
              <Ionicons name="add" size={22} color={Colors.textOnPrimary} />
            </TouchableOpacity>
          </View>
          {errors.step ? <Text style={styles.error}>{errors.step}</Text> : null}
        </View>

        {/* ── Link ── */}
        <View>
          <TextField
            id="task-link"
            label="Link"
            value={link}
            onChangeText={(v) => {
              setLink(v);
              if (errors.link) setErrors((e) => ({ ...e, link: undefined }));
            }}
            placeholder="PR, doc or ticket URL"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            maxLength={LIMITS.url}
            error={errors.link}
          />
          {existing?.url && link === existing.url ? (
            <TouchableOpacity
              style={styles.openLink}
              onPress={() => Linking.openURL(existing.url!).catch(() => showToast({ tone: "error", message: "Couldn't open that link" }))}
              accessibilityRole="link"
            >
              <Ionicons name="open-outline" size={16} color={Colors.primaryText} />
              <Text style={styles.openLinkText}>Open link</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <TextField
          id="task-notes"
          label="Notes"
          value={notes}
          onChangeText={setNotes}
          placeholder="Anything to remember"
          multiline
          maxLength={LIMITS.notes}
          showCounter
          error={errors.notes}
        />

        {existing && (
          <TouchableOpacity id="task-delete" style={styles.delete} onPress={handleDelete} accessibilityRole="button">
            <Text style={styles.deleteText}>Delete task</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Footer stays above the keyboard and the system navigation bar */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, Spacing.base) }]}>
        {existing && !existing.done ? (
          <TouchableOpacity
            id="task-focus"
            style={styles.focusButton}
            onPress={() => {
              router.back();
              router.navigate({ pathname: "/(tabs)/focus", params: { taskId: existing.id } });
            }}
            accessibilityRole="button"
            accessibilityLabel="Start focus on this task"
          >
            <Ionicons name="play" size={18} color={Colors.primaryText} />
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity id="task-save" style={styles.save} onPress={handleSave} activeOpacity={0.88} accessibilityRole="button">
          <Text style={styles.saveText}>{existing ? "Save changes" : "Add task"}</Text>
        </TouchableOpacity>
      </View>

      <OptionSheet
        visible={repeatOpen}
        title="Repeat"
        selected={repeatPreset === "custom" ? undefined : repeatPreset}
        options={REPEAT_OPTIONS}
        onSelect={(p) => {
          setRepeat(ruleForPreset(p, plannedFor ?? todayKey));
          setErrors((e) => ({ ...e, repeat: undefined }));
        }}
        onClose={() => setRepeatOpen(false)}
      />
    </KeyboardAvoidingView>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: Colors.background },
    flex: { flex: 1 },
    scroll: { padding: Spacing.xl, gap: Spacing.xl, paddingBottom: Spacing.xxxl },
    titleWrap: { gap: Spacing.xs },
    titleInput: {
      fontFamily: FontFamily.headingMedium,
      fontSize: FontSize.xl,
      color: Colors.textPrimary,
      minHeight: 56,
      borderBottomWidth: 1.5,
      borderBottomColor: Colors.border,
      paddingVertical: Spacing.sm,
    },
    titleError: { borderBottomColor: Colors.error },
    error: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.sm, color: Colors.error },
    row2: { flexDirection: "row", gap: Spacing.md },
    field: { gap: Spacing.sm },
    label: {
      fontFamily: FontFamily.bodySemiBold,
      fontSize: FontSize.xs,
      letterSpacing: 1.5,
      color: Colors.textTertiary,
    },
    selectBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: Spacing.sm,
      minHeight: 48,
      paddingHorizontal: Spacing.base,
      borderRadius: Radius.lg,
      borderWidth: 1.5,
      borderColor: Colors.border,
      backgroundColor: Colors.surface,
    },
    selectError: { borderColor: Colors.error },
    selectText: { flex: 1, fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textPrimary },
    placeholder: { fontFamily: FontFamily.bodyRegular, color: Colors.textTertiary },
    toggleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: Spacing.md,
      minHeight: 56,
      paddingHorizontal: Spacing.base,
      borderRadius: Radius.lg,
      backgroundColor: Colors.surface,
      borderWidth: 1.5,
      borderColor: Colors.border,
    },
    toggleLabel: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textPrimary },
    toggleHint: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, color: Colors.textTertiary },
    switchTrack: {
      width: 40,
      height: 24,
      borderRadius: Radius.pill,
      backgroundColor: Colors.border,
      padding: 3,
    },
    switchTrackOn: { backgroundColor: Colors.primary },
    switchKnob: { width: 18, height: 18, borderRadius: Radius.full, backgroundColor: Colors.surface },
    switchKnobOn: { transform: [{ translateX: 16 }] },
    stepRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: Spacing.md,
      minHeight: 44,
      paddingHorizontal: Spacing.md,
      borderRadius: Radius.md,
      backgroundColor: Colors.surface,
    },
    stepText: { flex: 1, fontFamily: FontFamily.bodyMedium, fontSize: FontSize.base, color: Colors.textPrimary },
    stepDone: { color: Colors.textTertiary, textDecorationLine: "line-through" },
    addStepRow: { flexDirection: "row", gap: Spacing.sm },
    stepInput: {
      flex: 1,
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
    addStepButton: {
      width: 48,
      height: 48,
      borderRadius: Radius.lg,
      backgroundColor: Colors.primary,
      justifyContent: "center",
      alignItems: "center",
    },
    openLink: { flexDirection: "row", alignItems: "center", gap: Spacing.xs, marginTop: Spacing.sm, minHeight: 32 },
    blockTime: { flexDirection: "row", alignItems: "center", gap: Spacing.xs, minHeight: 40, marginTop: -Spacing.md },
    blockTimeText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.primaryText },
    openLinkText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.primaryText },
    footer: {
      flexDirection: "row",
      gap: Spacing.sm,
      paddingHorizontal: Spacing.xl,
      paddingTop: Spacing.md,
      backgroundColor: Colors.background,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: Colors.border,
    },
    focusButton: {
      width: 52,
      minHeight: 52,
      borderRadius: Radius.xl,
      borderWidth: 1.5,
      borderColor: Colors.primary,
      justifyContent: "center",
      alignItems: "center",
    },
    save: {
      flex: 1,
      minHeight: 52,
      borderRadius: Radius.xl,
      backgroundColor: Colors.primary,
      justifyContent: "center",
      alignItems: "center",
      ...Shadows.sm,
    },
    saveText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textOnPrimary },
    delete: { minHeight: 48, justifyContent: "center", alignItems: "center" },
    deleteText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.error },
  });
