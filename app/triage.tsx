/**
 * triage.tsx
 * 60-second morning triage. Unfinished tasks from earlier days no longer roll
 * onto Today silently; each one gets a quick decision instead:
 *
 *   Do today · Schedule (tomorrow / next week / someday / a date) · Delegate · Drop
 */
import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, TouchableOpacity } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeOut, LinearTransition } from "react-native-reanimated";
import { FontFamily, FontSize, Radius, Shadows, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { QUADRANT_META } from "@/src/constants/taxonomy";
import { OptionSheet } from "@/src/components/Sheet";
import { ScreenLoader } from "@/src/components/ScreenLoader";
import { showToast } from "@/src/components/Toast";
import { useFlowStats } from "@/src/data/queries";
import type { Task } from "@/src/data/model";
import { deleteTask, planTask, restoreTask, updateTask } from "@/src/data/repo";
import { addDays, dateKey, formatDayLabel, pluralize, startOfWeek } from "@/src/lib/dates";
import { haptic } from "@/src/lib/haptics";

type ScheduleChoice = "tomorrow" | "nextweek" | "someday" | "date";

export default function TriageScreen() {
  const { Colors, styles } = useTheme(makeStyles);
  const insets = useSafeAreaInsets();
  const stats = useFlowStats();
  const [scheduling, setScheduling] = useState<Task | null>(null);
  if (!stats) return <ScreenLoader />;

  const today = stats.today;
  const todayKey = dateKey(today);
  const tasks = stats.rolledOver;

  function doToday(t: Task) {
    haptic.success();
    planTask(t.id, todayKey);
  }

  function delegate(t: Task) {
    const before = { quadrant: t.quadrant, planned_for: t.plannedFor ?? null };
    haptic.tap();
    updateTask(t.id, { quadrant: "Q3", planned_for: null });
    showToast({
      message: "Marked to delegate · hand it off, then tick it",
      icon: "people-outline",
      action: { label: "Undo", onPress: () => updateTask(t.id, before) },
    });
  }

  function drop(t: Task) {
    haptic.tap();
    deleteTask(t.id);
    showToast({ message: "Dropped", icon: "trash-outline", action: { label: "Undo", onPress: () => restoreTask(t.id) } });
  }

  function schedule(t: Task, choice: ScheduleChoice) {
    if (choice === "date") {
      router.push({ pathname: "/task-editor", params: { id: t.id } });
      return;
    }
    const day =
      choice === "tomorrow" ? dateKey(addDays(today, 1)) : choice === "nextweek" ? dateKey(addDays(startOfWeek(today), 7)) : null;
    haptic.tap();
    planTask(t.id, day);
    showToast(`Scheduled for ${day ? formatDayLabel(day, today) : "Someday"}`);
  }

  function allToday() {
    const moved = tasks.map((t) => ({ id: t.id, day: t.plannedFor ?? null }));
    moved.forEach((m) => planTask(m.id, todayKey));
    haptic.success();
    showToast({
      message: `${pluralize(moved.length, "task")} moved to Today`,
      action: { label: "Undo", onPress: () => moved.forEach((m) => planTask(m.id, m.day)) },
    });
    router.back();
  }

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + Spacing.section }]}>
        {tasks.length === 0 ? (
          <View style={styles.done}>
            <Ionicons name="checkmark-done-circle" size={48} color={Colors.success} />
            <Text style={styles.doneTitle}>All clear</Text>
            <Text style={styles.doneBody}>Nothing is hanging over from earlier days.</Text>
            <TouchableOpacity style={styles.primary} onPress={() => router.back()} accessibilityRole="button">
              <Text style={styles.primaryText}>Back to Today</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <Text style={styles.lead}>
              {pluralize(tasks.length, "task")} didn&apos;t get done. Decide each one in a tap — nothing piles up silently.
            </Text>
            {tasks.map((t) => {
              const q = QUADRANT_META[t.quadrant];
              return (
                <Animated.View key={t.id} exiting={FadeOut} layout={LinearTransition} style={styles.card}>
                  <View style={[styles.bar, { backgroundColor: q.color }]} />
                  <Text style={styles.title}>{t.title}</Text>
                  <Text style={styles.meta}>
                    <Text style={{ color: q.color }}>{q.label}</Text>
                    {t.plannedFor ? ` · planned ${formatDayLabel(t.plannedFor, today)}` : ""}
                  </Text>
                  <View style={styles.actions}>
                    <TriageButton icon="sunny-outline" label="Today" onPress={() => doToday(t)} primary />
                    <TriageButton icon="calendar-outline" label="Schedule" onPress={() => setScheduling(t)} />
                    <TriageButton icon="people-outline" label="Delegate" onPress={() => delegate(t)} />
                    <TriageButton icon="trash-outline" label="Drop" onPress={() => drop(t)} destructive />
                  </View>
                </Animated.View>
              );
            })}
            <TouchableOpacity style={styles.bulk} onPress={allToday} accessibilityRole="button">
              <Text style={styles.bulkText}>Move all {tasks.length} to Today</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>

      <OptionSheet<ScheduleChoice>
        visible={!!scheduling}
        title="Schedule for"
        options={[
          { value: "tomorrow", label: "Tomorrow", icon: "arrow-forward-circle-outline" },
          { value: "nextweek", label: "Next week", description: "Monday", icon: "calendar-outline" },
          { value: "someday", label: "Someday", description: "Off the calendar for now", icon: "archive-outline" },
          { value: "date", label: "Pick a date…", icon: "today-outline" },
        ]}
        onSelect={(c) => scheduling && schedule(scheduling, c)}
        onClose={() => setScheduling(null)}
      />
    </View>
  );
}

function TriageButton({
  icon,
  label,
  onPress,
  primary,
  destructive,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  onPress: () => void;
  primary?: boolean;
  destructive?: boolean;
}) {
  const { Colors, styles } = useTheme(makeStyles);
  const color = primary ? Colors.textOnPrimary : destructive ? Colors.error : Colors.textSecondary;
  return (
    <Pressable
      style={({ pressed }) => [styles.action, primary && styles.actionPrimary, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={18} color={color} />
      <Text style={[styles.actionText, { color }]}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: Colors.background },
    scroll: { padding: Spacing.xl, gap: Spacing.base },
    lead: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.base, lineHeight: FontSize.base * 1.5, color: Colors.textSecondary },
    card: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.base, paddingLeft: Spacing.lg, gap: Spacing.sm, overflow: "hidden", ...Shadows.xs },
    bar: { position: "absolute", left: 0, top: 0, bottom: 0, width: 4 },
    title: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textPrimary },
    meta: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, color: Colors.textTertiary },
    actions: { flexDirection: "row", gap: Spacing.xs, marginTop: Spacing.xs },
    action: {
      flex: 1,
      alignItems: "center",
      gap: 2,
      minHeight: 52,
      justifyContent: "center",
      borderRadius: Radius.lg,
      backgroundColor: Colors.backgroundSecondary,
    },
    actionPrimary: { backgroundColor: Colors.primary },
    pressed: { opacity: 0.7 },
    actionText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.xs },
    bulk: { minHeight: 48, justifyContent: "center", alignItems: "center" },
    bulkText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.primaryText },
    done: { alignItems: "center", gap: Spacing.sm, paddingTop: Spacing.section },
    doneTitle: { fontFamily: FontFamily.headingSemiBold, fontSize: FontSize.xl, color: Colors.textPrimary },
    doneBody: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.base, color: Colors.textSecondary, textAlign: "center" },
    primary: {
      marginTop: Spacing.lg,
      minHeight: 52,
      paddingHorizontal: Spacing.xl,
      borderRadius: Radius.xl,
      backgroundColor: Colors.primary,
      justifyContent: "center",
    },
    primaryText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textOnPrimary },
  });
