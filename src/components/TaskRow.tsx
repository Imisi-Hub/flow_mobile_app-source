/**
 * TaskRow.tsx
 * The one task row used on Today, Projects, a project and the Matrix.
 *
 *   tap the circle  -> complete (spring + haptic)
 *   tap the row     -> open the task
 *   swipe right     -> Done · Focus
 *   swipe left      -> Tomorrow (with Undo) · Reschedule
 *
 * A thin left-edge bar carries the priority colour instead of a heavy pill;
 * the meta line shows time, estimate, checklist progress, repeat and link.
 */
import React, { useRef } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import ReanimatedSwipeable, { type SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable";
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from "react-native-reanimated";
import { FontFamily, FontSize, Spacing, Radius, Animation, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { DOMAIN_META, QUADRANT_META } from "@/src/constants/taxonomy";
import type { Task } from "@/src/data/model";
import { planTask, snoozeTask } from "@/src/data/repo";
import { showToast } from "./Toast";
import { haptic } from "@/src/lib/haptics";

type Props = {
  task: Task;
  onToggle: (task: Task) => void;
  /** Secondary text, e.g. the project name. */
  meta?: string;
  /** Opens the editor (tap on the row). */
  onEdit?: (task: Task) => void;
  /** Swipe actions (default on). */
  swipe?: boolean;
  /** Rendered at the end of the row, e.g. a drag handle. */
  trailing?: React.ReactNode;
};

export const CHECKBOX_SIZE = 24;
const ACTION_WIDTH = 76;

function formatEstimate(min: number) {
  return min >= 60 ? `${Math.round((min / 60) * 10) / 10}h` : `${min}m`;
}

export function TaskRow({ task, onToggle, meta, onEdit, swipe = true, trailing }: Props) {
  const { Colors, styles } = useTheme(makeStyles);
  const domain = DOMAIN_META[task.domain];
  const quadrant = QUADRANT_META[task.quadrant];
  const scale = useSharedValue(1);
  const swipeRef = useRef<SwipeableMethods>(null);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  function toggle() {
    scale.set(
      withSpring(0.85, Animation.spring.press, () => {
        scale.set(withSpring(1, Animation.spring.press));
      })
    );
    onToggle(task);
  }

  function focus() {
    swipeRef.current?.close();
    haptic.firm();
    router.navigate({ pathname: "/(tabs)/focus", params: { taskId: task.id } });
  }

  function snooze() {
    const previous = task.plannedFor ?? null;
    swipeRef.current?.close();
    haptic.tap();
    snoozeTask(task.id);
    showToast({ message: "Moved to tomorrow", icon: "arrow-forward-circle-outline", action: { label: "Undo", onPress: () => planTask(task.id, previous) } });
  }

  function edit() {
    swipeRef.current?.close();
    onEdit?.(task);
  }

  const checklistDone = task.checklist.filter((c) => c.done).length;
  const metaParts = [
    task.time,
    task.estimateMinutes ? formatEstimate(task.estimateMinutes) : null,
    meta,
  ].filter(Boolean) as string[];

  const row = (
    <Pressable
      id={`task-row-${task.id}`}
      style={styles.row}
      onPress={onEdit ? edit : toggle}
      onLongPress={onEdit ? edit : undefined}
      android_ripple={{ color: Colors.borderLight }}
      accessibilityRole="button"
      accessibilityLabel={[
        task.title,
        task.done ? "done" : null,
        quadrant.label,
        ...metaParts,
        task.checklist.length ? `${checklistDone} of ${task.checklist.length} steps` : null,
      ]
        .filter(Boolean)
        .join(", ")}
      accessibilityHint={onEdit ? "Opens the task. Use actions to complete, focus or snooze." : undefined}
      accessibilityActions={[
        { name: "activate" },
        { name: "toggle", label: task.done ? "Mark not done" : "Complete" },
        ...(task.done ? [] : [{ name: "focus", label: "Start focus" }, { name: "snooze", label: "Move to tomorrow" }]),
      ]}
      onAccessibilityAction={(e) => {
        const a = e.nativeEvent.actionName;
        if (a === "activate") (onEdit ? edit : toggle)();
        if (a === "toggle") toggle();
        if (a === "focus") focus();
        if (a === "snooze") snooze();
      }}
    >
      <View style={[styles.priorityBar, { backgroundColor: quadrant.color }, task.done && styles.faded]} />
      <Pressable
        id={`task-toggle-${task.id}`}
        onPress={toggle}
        hitSlop={12}
        style={styles.checkHit}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: task.done }}
        accessibilityLabel={`Complete ${task.title}`}
      >
        <Animated.View
          style={[styles.checkbox, { borderColor: domain.color }, task.done && { backgroundColor: domain.color }, animStyle]}
        >
          {task.done ? <Ionicons name="checkmark" size={14} color={Colors.textOnDark} /> : null}
        </Animated.View>
      </Pressable>

      <View style={styles.content}>
        <Text style={[styles.title, task.done && styles.titleDone]} numberOfLines={2}>
          {task.title}
        </Text>
        <View style={styles.metaRow}>
          <Text style={[styles.priority, { color: quadrant.color }, task.done && styles.faded]}>{quadrant.label}</Text>
          {metaParts.map((m) => (
            <Text key={m} style={styles.metaText} numberOfLines={1}>
              · {m}
            </Text>
          ))}
          {task.checklist.length ? (
            <View style={styles.metaIcon}>
              <Ionicons name="checkbox-outline" size={12} color={Colors.textTertiary} />
              <Text style={styles.metaText}>
                {checklistDone}/{task.checklist.length}
              </Text>
            </View>
          ) : null}
          {task.recurrence ? <Ionicons name="repeat" size={13} color={Colors.textTertiary} /> : null}
          {task.url ? <Ionicons name="link" size={13} color={Colors.textTertiary} /> : null}
          {task.milestone ? <Ionicons name="flag" size={12} color={Colors.primaryText} /> : null}
        </View>
      </View>
      {trailing}
    </Pressable>
  );

  if (!swipe || !onEdit) return row;

  return (
    <ReanimatedSwipeable
      ref={swipeRef}
      friction={1.6}
      leftThreshold={ACTION_WIDTH * 0.6}
      rightThreshold={ACTION_WIDTH * 0.6}
      overshootLeft={false}
      overshootRight={false}
      onSwipeableWillOpen={() => haptic.select()}
      renderLeftActions={() => (
        <View style={styles.actions}>
          <SwipeAction icon={task.done ? "arrow-undo" : "checkmark"} label={task.done ? "Undo" : "Done"} color={Colors.success} onPress={() => {
            swipeRef.current?.close();
            toggle();
          }} />
          {!task.done ? <SwipeAction icon="play" label="Focus" color={Colors.primary} onPress={focus} /> : null}
        </View>
      )}
      renderRightActions={() =>
        task.done ? null : (
          <View style={styles.actions}>
            <SwipeAction icon="arrow-forward" label="Tomorrow" color={Colors.info} onPress={snooze} />
            <SwipeAction icon="calendar-outline" label="Date" color={Colors.textSecondary} onPress={edit} />
          </View>
        )
      }
    >
      <View style={styles.swipeSurface}>{row}</View>
    </ReanimatedSwipeable>
  );
}

function SwipeAction({
  icon,
  label,
  color,
  onPress,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  color: string;
  onPress: () => void;
}) {
  const { Colors, styles } = useTheme(makeStyles);
  return (
    <Pressable style={[styles.action, { backgroundColor: color }]} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={icon} size={20} color={Colors.textOnDark} />
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}

/** Hairline divider aligned past the checkbox. */
export function TaskDivider() {
  const { styles } = useTheme(makeStyles);
  return <View style={styles.divider} />;
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    swipeSurface: { backgroundColor: Colors.surface },
    row: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: Spacing.base,
      paddingVertical: Spacing.md,
      minHeight: 64,
      gap: Spacing.md,
      backgroundColor: Colors.surface,
    },
    priorityBar: {
      position: "absolute",
      left: 0,
      top: Spacing.md,
      bottom: Spacing.md,
      width: 3,
      borderTopRightRadius: Radius.xs,
      borderBottomRightRadius: Radius.xs,
    },
    faded: { opacity: 0.4 },
    checkHit: { width: 32, height: 44, justifyContent: "center", alignItems: "center" },
    checkbox: {
      width: CHECKBOX_SIZE,
      height: CHECKBOX_SIZE,
      borderRadius: Radius.full,
      borderWidth: 2,
      justifyContent: "center",
      alignItems: "center",
    },
    content: {
      flex: 1,
      gap: Spacing.xs,
    },
    title: {
      fontFamily: FontFamily.bodyMedium,
      fontSize: FontSize.base,
      color: Colors.textPrimary,
      lineHeight: FontSize.base * 1.3,
    },
    titleDone: {
      textDecorationLine: "line-through",
      color: Colors.textTertiary,
    },
    metaRow: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      columnGap: Spacing.xs,
      rowGap: 2,
    },
    priority: {
      fontFamily: FontFamily.bodySemiBold,
      fontSize: FontSize.xs,
      letterSpacing: 0.2,
    },
    metaText: {
      flexShrink: 1,
      fontFamily: FontFamily.bodyRegular,
      fontSize: FontSize.xs,
      color: Colors.textTertiary,
    },
    metaIcon: { flexDirection: "row", alignItems: "center", gap: 2, marginLeft: Spacing.xxs },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: Colors.border,
      marginLeft: Spacing.base + 32 + Spacing.md,
    },
    actions: { flexDirection: "row" },
    action: { width: ACTION_WIDTH, justifyContent: "center", alignItems: "center", gap: 2 },
    actionText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.xs, color: Colors.textOnDark },
  });
