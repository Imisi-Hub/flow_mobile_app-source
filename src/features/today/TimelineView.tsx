/**
 * TimelineView.tsx
 * Today as a timeline (Structured / Sunsama style): calendar meetings and
 * timed tasks in order, free gaps called out, a "now" marker, and clashes
 * flagged -- so overcommitment is visible at a glance.
 * Untimed tasks sit in an "Anytime" group on top.
 */
import React from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { FontFamily, FontSize, Radius, Shadows, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { QUADRANT_META } from "@/src/constants/taxonomy";
import { TaskRow, TaskDivider } from "@/src/components/TaskRow";
import type { Task } from "@/src/data/model";
import { toggleTask } from "@/src/data/actions";
import type { CalendarEvent } from "@/src/lib/calendar";
import { DEFAULT_ESTIMATE, formatMinutes } from "./capacity";

type Item =
  | { kind: "event"; start: Date; end: Date; event: CalendarEvent }
  | { kind: "task"; start: Date; end: Date; task: Task; clash?: string };

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
const editTask = (task: Task) => router.push({ pathname: "/task-editor", params: { id: task.id } });

export function TimelineView({
  tasks,
  events,
  now,
  calendarOn,
  onConnectCalendar,
}: {
  tasks: Task[];
  events: CalendarEvent[];
  now: Date;
  calendarOn: boolean;
  onConnectCalendar: () => void;
}) {
  const { Colors, styles } = useTheme(makeStyles);
  const anytime = tasks.filter((t) => !t.time);
  const allDay = events.filter((e) => e.allDay);

  const items: Item[] = [
    ...events
      .filter((e) => !e.allDay)
      .map((e) => ({ kind: "event" as const, start: e.start, end: e.end, event: e })),
    ...tasks
      .filter((t) => t.time)
      .map((t) => {
        const [h, m] = t.time!.split(":").map(Number);
        const start = new Date(now);
        start.setHours(h, m, 0, 0);
        return { kind: "task" as const, start, end: new Date(start.getTime() + (t.estimateMinutes ?? DEFAULT_ESTIMATE) * 60000), task: t };
      }),
  ].sort((a, b) => a.start.getTime() - b.start.getTime());

  // Flag tasks that overlap a meeting
  for (const it of items) {
    if (it.kind !== "task" || it.task.done) continue;
    const clash = items.find((o) => o.kind === "event" && o.start < it.end && o.end > it.start);
    if (clash && clash.kind === "event") it.clash = clash.event.title;
  }

  const rows: React.ReactNode[] = [];
  let cursor: Date | null = null;
  let nowShown = false;
  items.forEach((it, i) => {
    if (!nowShown && it.start > now) {
      rows.push(<NowMarker key="now" time={hhmm(now)} />);
      nowShown = true;
    }
    if (cursor && it.start.getTime() - cursor.getTime() >= 15 * 60000) {
      rows.push(
        <View key={`gap-${i}`} style={styles.gap}>
          <View style={styles.gapLine} />
          <Text style={styles.gapText}>{formatMinutes((it.start.getTime() - cursor.getTime()) / 60000)} free</Text>
        </View>
      );
    }
    rows.push(
      <View key={`${it.kind}-${i}`} style={styles.slot}>
        <View style={styles.timeCol}>
          <Text style={styles.time}>{hhmm(it.start)}</Text>
          <Text style={styles.timeEnd}>{hhmm(it.end)}</Text>
        </View>
        {it.kind === "event" ? (
          <View style={[styles.event, { borderLeftColor: it.event.color ?? Colors.textTertiary }]}>
            <Ionicons name="calendar-outline" size={14} color={Colors.textTertiary} />
            <Text style={styles.eventTitle} numberOfLines={2}>
              {it.event.title}
            </Text>
          </View>
        ) : (
          <Pressable
            style={[styles.taskBlock, { borderLeftColor: QUADRANT_META[it.task.quadrant].color }, it.task.done && styles.taskDone]}
            onPress={() => editTask(it.task)}
            accessibilityRole="button"
            accessibilityLabel={`${it.task.title} at ${hhmm(it.start)}${it.clash ? `, clashes with ${it.clash}` : ""}`}
          >
            <Pressable onPress={() => toggleTask(it.task)} hitSlop={10} accessibilityRole="checkbox" accessibilityState={{ checked: it.task.done }}>
              <Ionicons
                name={it.task.done ? "checkmark-circle" : "ellipse-outline"}
                size={20}
                color={it.task.done ? Colors.success : QUADRANT_META[it.task.quadrant].color}
              />
            </Pressable>
            <View style={styles.flex}>
              <Text style={[styles.taskTitle, it.task.done && styles.taskTitleDone]} numberOfLines={2}>
                {it.task.title}
              </Text>
              {it.clash ? (
                <Text style={styles.clash}>
                  <Ionicons name="warning-outline" size={12} color={Colors.error} /> Clashes with {it.clash}
                </Text>
              ) : null}
            </View>
          </Pressable>
        )}
      </View>
    );
    cursor = cursor && cursor > it.end ? cursor : it.end;
  });
  if (!nowShown) rows.push(<NowMarker key="now" time={hhmm(now)} />);

  return (
    <View style={styles.root}>
      {!calendarOn ? (
        <Pressable style={styles.connect} onPress={onConnectCalendar} accessibilityRole="button">
          <Ionicons name="calendar" size={18} color={Colors.primaryText} />
          <Text style={styles.connectText}>Show your calendar here to see meetings next to tasks</Text>
          <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
        </Pressable>
      ) : null}

      {allDay.length ? (
        <View style={styles.allDay}>
          {allDay.map((e) => (
            <Text key={e.id} style={styles.allDayText} numberOfLines={1}>
              All day · {e.title}
            </Text>
          ))}
        </View>
      ) : null}

      {anytime.length ? (
        <View style={styles.anytime}>
          <Text style={styles.groupLabel}>ANYTIME</Text>
          <View style={styles.card}>
            {anytime.map((t, idx) => (
              <React.Fragment key={t.id}>
                <TaskRow task={t} onToggle={toggleTask} onEdit={editTask} />
                {idx < anytime.length - 1 && <TaskDivider />}
              </React.Fragment>
            ))}
          </View>
        </View>
      ) : null}

      <Text style={styles.groupLabel}>SCHEDULE</Text>
      {items.length === 0 ? (
        <Text style={styles.empty}>Nothing scheduled. Give a task a time to see it here.</Text>
      ) : null}
      <View style={styles.timeline}>{rows}</View>
    </View>
  );
}

function NowMarker({ time }: { time: string }) {
  const { styles } = useTheme(makeStyles);
  return (
    <View style={styles.now} accessibilityLabel={`Now, ${time}`}>
      <Text style={styles.nowText}>{time}</Text>
      <View style={styles.nowDot} />
      <View style={styles.nowLine} />
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    root: { gap: Spacing.md },
    flex: { flex: 1 },
    connect: {
      flexDirection: "row",
      alignItems: "center",
      gap: Spacing.sm,
      padding: Spacing.base,
      borderRadius: Radius.xl,
      backgroundColor: Colors.primaryMuted,
    },
    connectText: { flex: 1, fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.primaryText },
    allDay: { gap: Spacing.xs },
    allDayText: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.sm, color: Colors.textSecondary },
    anytime: { gap: Spacing.sm },
    groupLabel: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.xs, letterSpacing: 1.5, color: Colors.textTertiary },
    card: { backgroundColor: Colors.surface, borderRadius: Radius.xl, overflow: "hidden", ...Shadows.xs },
    empty: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, color: Colors.textTertiary },
    timeline: { gap: Spacing.sm },
    slot: { flexDirection: "row", gap: Spacing.md, alignItems: "stretch" },
    timeCol: { width: 48, paddingTop: Spacing.sm },
    time: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.textPrimary },
    timeEnd: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.xs, color: Colors.textTertiary },
    event: {
      flex: 1,
      flexDirection: "row",
      gap: Spacing.sm,
      alignItems: "center",
      minHeight: 52,
      padding: Spacing.md,
      borderRadius: Radius.lg,
      borderLeftWidth: 4,
      backgroundColor: Colors.backgroundSecondary,
    },
    eventTitle: { flex: 1, fontFamily: FontFamily.bodyMedium, fontSize: FontSize.sm, color: Colors.textSecondary },
    taskBlock: {
      flex: 1,
      flexDirection: "row",
      gap: Spacing.sm,
      alignItems: "center",
      minHeight: 52,
      padding: Spacing.md,
      borderRadius: Radius.lg,
      borderLeftWidth: 4,
      backgroundColor: Colors.surface,
      ...Shadows.xs,
    },
    taskDone: { opacity: 0.6 },
    taskTitle: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textPrimary },
    taskTitleDone: { textDecorationLine: "line-through", color: Colors.textTertiary },
    clash: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.xs, color: Colors.error },
    gap: { flexDirection: "row", alignItems: "center", gap: Spacing.sm, paddingLeft: 48 + Spacing.md },
    gapLine: { width: 2, height: 18, borderRadius: 1, backgroundColor: Colors.border },
    gapText: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.xs, color: Colors.success },
    now: { flexDirection: "row", alignItems: "center", gap: Spacing.xs },
    nowText: { width: 48, fontFamily: FontFamily.bodyBold, fontSize: FontSize.xs, color: Colors.error },
    nowDot: { width: 8, height: 8, borderRadius: Radius.full, backgroundColor: Colors.error, marginLeft: Spacing.xs },
    nowLine: { flex: 1, height: 2, backgroundColor: Colors.error, opacity: 0.6 },
  });
