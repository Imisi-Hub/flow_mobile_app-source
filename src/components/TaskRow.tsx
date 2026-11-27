/**
 * TaskRow.tsx
 * The one task row used on Dashboard and Projects.
 * Domain colour = checkbox accent; quadrant = tag. Tapping toggles completion
 * with a spring check animation (Reanimated).
 */
import React from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";
import { FontFamily, FontSize, Spacing, Radius, Animation, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { DOMAIN_META, QUADRANT_META } from "@/src/constants/taxonomy";
import type { Task } from "@/src/data/model";
import { QuadrantTag } from "./QuadrantTag";

type Props = {
  task: Task;
  onToggle: (task: Task) => void;
  /** Secondary text after the tag, e.g. the project name. Defaults to the time. */
  meta?: string;
  /** Long-press handler (opens the editor). */
  onEdit?: (task: Task) => void;
};

export const CHECKBOX_SIZE = 24;

export function TaskRow({ task, onToggle, meta, onEdit }: Props) {
  const { Colors, styles } = useTheme(makeStyles);
  const domain = DOMAIN_META[task.domain];
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  function handlePress() {
    scale.set(
      withSpring(0.9, Animation.spring.press, () => {
        scale.set(withSpring(1, Animation.spring.press));
      })
    );
    onToggle(task);
  }

  const metaText = meta ?? task.time;

  return (
    <Pressable
      id={`task-toggle-${task.id}`}
      style={styles.row}
      onPress={handlePress}
      onLongPress={onEdit ? () => onEdit(task) : undefined}
      delayLongPress={350}
      android_ripple={{ color: Colors.borderLight }}
      accessibilityHint={onEdit ? "Double tap to toggle done. Use the edit action to change it." : undefined}
      accessibilityActions={onEdit ? [{ name: "edit", label: "Edit task" }] : undefined}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === "edit") onEdit?.(task);
      }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: task.done }}
      accessibilityLabel={[
        task.title,
        QUADRANT_META[task.quadrant].label,
        metaText,
      ].filter(Boolean).join(", ")}
    >
      <Animated.View
        style={[
          styles.checkbox,
          { borderColor: domain.color },
          task.done && { backgroundColor: domain.color },
          animStyle,
        ]}
      >
        {task.done ? (
          <Ionicons name="checkmark" size={14} color={Colors.textOnDark} />
        ) : null}
      </Animated.View>

      <View style={styles.content}>
        <Text style={[styles.title, task.done && styles.titleDone]} numberOfLines={2}>
          {task.title}
        </Text>
        <View style={styles.metaRow}>
          <QuadrantTag quadrant={task.quadrant} muted={task.done} />
          {metaText ? (
            <Text style={styles.metaText} numberOfLines={1}>{metaText}</Text>
          ) : null}
        </View>
      </View>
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
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    minHeight: 60,
    gap: Spacing.md,
  },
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
    gap: Spacing.sm,
  },
  metaText: {
    flexShrink: 1,
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border,
    marginLeft: Spacing.base + CHECKBOX_SIZE + Spacing.md,
  },
});
