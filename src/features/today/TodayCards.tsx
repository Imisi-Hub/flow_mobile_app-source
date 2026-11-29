/**
 * TodayCards.tsx
 * The building blocks at the top of Today:
 *
 *   ReadinessBar   -- water (1-tap log, undo, goal), energy check-in, streak
 *   UpNextCard     -- the one thing to do now, with Start focus / Done
 *   TriageBanner   -- "3 tasks rolled over" -> 60-second triage
 *   CapacityBanner -- overcommitment warning with a 1-tap fix
 *   ViewSwitcher   -- List · Timeline · Matrix
 */
import React, { useState } from "react";
import { View, Text, StyleSheet, Pressable, TouchableOpacity } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";
import { FontFamily, FontSize, Radius, Shadows, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { QUADRANT_META } from "@/src/constants/taxonomy";
import { OptionSheet } from "@/src/components/Sheet";
import { showToast } from "@/src/components/Toast";
import type { Task } from "@/src/data/model";
import { toggleTask } from "@/src/data/actions";
import { incrementHealth, planTask, setHealthValue } from "@/src/data/repo";
import { haptic } from "@/src/lib/haptics";
import { addDays, dateKey, pluralize } from "@/src/lib/dates";
import type { TodayView } from "@/src/features/settings/preferences";
import { formatMinutes, type Capacity } from "./capacity";

// ─── Readiness & recovery ─────────────────────────────────────────────────────

const ENERGY_LABELS = ["", "Drained", "Low", "Okay", "Good", "Charged"];

export function ReadinessBar({
  water,
  waterGoal,
  energy,
  streak,
}: {
  water: number;
  waterGoal: number;
  energy: number;
  streak: number;
}) {
  const { Colors, styles } = useTheme(makeStyles);
  const [energyOpen, setEnergyOpen] = useState(false);

  function logWater() {
    haptic.tap();
    incrementHealth("water_glasses", 1);
    const next = water + 1;
    showToast({
      message: next >= waterGoal ? `Hydration goal reached · ${next}/${waterGoal}` : `Glass logged · ${next}/${waterGoal}`,
      icon: "water",
      action: { label: "Undo", onPress: () => incrementHealth("water_glasses", -1) },
    });
    if (next === waterGoal) haptic.success();
  }

  return (
    <View style={styles.readiness} accessibilityLabel="Readiness and recovery">
      <Pressable
        id="readiness-water"
        style={styles.pill}
        onPress={logWater}
        onLongPress={() => {
          if (water > 0) {
            haptic.tap();
            incrementHealth("water_glasses", -1);
            showToast({ message: `Removed a glass · ${water - 1}/${waterGoal}`, icon: "water-outline" });
          }
        }}
        accessibilityRole="button"
        accessibilityLabel={`Water ${water} of ${waterGoal} glasses. Tap to log a glass, hold to remove one.`}
      >
        <Ionicons name={water >= waterGoal ? "water" : "water-outline"} size={16} color={Colors.info} />
        <View style={styles.drops}>
          {Array.from({ length: Math.min(waterGoal, 12) }, (_, i) => (
            <View key={i} style={[styles.drop, i < water && { backgroundColor: Colors.info }]} />
          ))}
        </View>
        <Text style={styles.pillValue}>
          {water}/{waterGoal}
        </Text>
        <Ionicons name="add" size={16} color={Colors.info} />
      </Pressable>

      <Pressable
        id="readiness-energy"
        style={styles.pill}
        onPress={() => setEnergyOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={energy ? `Energy: ${ENERGY_LABELS[energy]}. Tap to change.` : "Check in your energy"}
      >
        <Ionicons name="flash" size={16} color={energy ? Colors.warning : Colors.textTertiary} />
        <Text style={[styles.pillValue, !energy && styles.pillMuted]}>{energy ? ENERGY_LABELS[energy] : "Energy?"}</Text>
      </Pressable>

      <View style={styles.pill} accessible accessibilityLabel={`${streak} day streak`}>
        <Ionicons name="flame" size={16} color={Colors.primary} />
        <Text style={styles.pillValue}>{streak}</Text>
      </View>

      <OptionSheet
        visible={energyOpen}
        title="How's your energy right now?"
        selected={energy ? String(energy) : undefined}
        options={[5, 4, 3, 2, 1].map((v) => ({
          value: String(v),
          label: ENERGY_LABELS[v],
          description:
            v >= 4 ? "Protect it for your hardest task" : v === 3 ? "Steady work, take breaks" : "Go easy: small tasks, rest early",
        }))}
        onSelect={(v) => {
          setHealthValue("energy", Number(v));
          showToast(`Energy: ${ENERGY_LABELS[Number(v)]}`);
        }}
        onClose={() => setEnergyOpen(false)}
      />
    </View>
  );
}

// ─── Up next ──────────────────────────────────────────────────────────────────

export function UpNextCard({ task }: { task: Task | null }) {
  const { Colors, styles } = useTheme(makeStyles);
  if (!task) return null;
  const q = QUADRANT_META[task.quadrant];
  const meta = [task.time, task.estimateMinutes ? formatMinutes(task.estimateMinutes) : null].filter(Boolean).join(" · ");
  return (
    <Animated.View entering={FadeIn} layout={LinearTransition} style={styles.upNext}>
      <View style={styles.upNextTop}>
        <Text style={styles.upNextOverline}>UP NEXT</Text>
        <Text style={styles.upNextQuadrant}>{q.label}</Text>
      </View>
      <Pressable
        onPress={() => router.push({ pathname: "/task-editor", params: { id: task.id } })}
        accessibilityRole="button"
        accessibilityHint="Opens the task"
      >
        <Text style={styles.upNextTitle} numberOfLines={3}>
          {task.title}
        </Text>
        {meta ? <Text style={styles.upNextMeta}>{meta}</Text> : null}
      </Pressable>
      <View style={styles.upNextActions}>
        <TouchableOpacity
          id="upnext-focus"
          style={styles.upNextPrimary}
          onPress={() => {
            haptic.firm();
            router.navigate({ pathname: "/(tabs)/focus", params: { taskId: task.id } });
          }}
          accessibilityRole="button"
          accessibilityLabel={`Start focus on ${task.title}`}
        >
          <Ionicons name="play" size={18} color={Colors.primarySurface} />
          <Text style={styles.upNextPrimaryText}>Start focus</Text>
        </TouchableOpacity>
        <TouchableOpacity
          id="upnext-done"
          style={styles.upNextSecondary}
          onPress={() => toggleTask(task)}
          accessibilityRole="button"
          accessibilityLabel={`Mark ${task.title} done`}
        >
          <Ionicons name="checkmark" size={20} color={Colors.textOnPrimary} />
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

// ─── Triage ───────────────────────────────────────────────────────────────────

export function TriageBanner({ count }: { count: number }) {
  const { Colors, styles } = useTheme(makeStyles);
  if (count === 0) return null;
  return (
    <Animated.View entering={FadeIn} exiting={FadeOut}>
      <Pressable
        id="triage-banner"
        style={styles.banner}
        onPress={() => router.push("/triage")}
        accessibilityRole="button"
        accessibilityLabel={`${pluralize(count, "task")} rolled over from earlier. Triage them.`}
      >
        <Ionicons name="time-outline" size={20} color={Colors.warning} />
        <View style={styles.flex}>
          <Text style={styles.bannerTitle}>{pluralize(count, "task")} rolled over</Text>
          <Text style={styles.bannerBody}>Take a minute: do today, schedule, delegate or drop.</Text>
        </View>
        <Text style={styles.bannerAction}>Triage</Text>
      </Pressable>
    </Animated.View>
  );
}

// ─── Capacity ─────────────────────────────────────────────────────────────────

export function CapacityBanner({ capacity }: { capacity: Capacity }) {
  const { Colors, styles } = useTheme(makeStyles);
  if (capacity.plannedMinutes === 0) return null;
  const over = capacity.overloadMinutes > 0;

  function deferSuggested() {
    const moved = capacity.deferSuggestions.map((t) => ({ id: t.id, day: t.plannedFor ?? null }));
    const key = dateKey(addDays(new Date(), 1));
    moved.forEach((m) => planTask(m.id, key));
    haptic.success();
    showToast({
      message: `${pluralize(moved.length, "task")} moved to tomorrow`,
      icon: "arrow-forward-circle-outline",
      action: { label: "Undo", onPress: () => moved.forEach((m) => planTask(m.id, m.day)) },
    });
  }

  return (
    <View style={[styles.capacity, over && styles.capacityOver]} accessibilityLiveRegion="polite">
      <View style={styles.capacityRow}>
        <Ionicons name={over ? "warning-outline" : "speedometer-outline"} size={18} color={over ? Colors.error : Colors.success} />
        <Text style={styles.capacityTitle}>
          {over ? `Overcommitted by ${formatMinutes(capacity.overloadMinutes)}` : "Your plan fits today"}
        </Text>
      </View>
      <Text style={styles.capacityBody}>
        {formatMinutes(capacity.plannedMinutes)} planned · {formatMinutes(capacity.freeMinutes)} free
        {capacity.meetingMinutes ? ` (after ${formatMinutes(capacity.meetingMinutes)} of meetings)` : ""}
        {capacity.unestimated ? ` · ${capacity.unestimated} without estimates counted as 30m` : ""}
      </Text>
      {over && capacity.deferSuggestions.length ? (
        <TouchableOpacity id="capacity-defer" style={styles.capacityButton} onPress={deferSuggested} accessibilityRole="button">
          <Text style={styles.capacityButtonText}>
            Move {pluralize(capacity.deferSuggestions.length, "lower-priority task")} to tomorrow
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

// ─── View switcher ────────────────────────────────────────────────────────────

const VIEWS: { key: TodayView; label: string; icon: React.ComponentProps<typeof Ionicons>["name"] }[] = [
  { key: "list", label: "List", icon: "list" },
  { key: "timeline", label: "Timeline", icon: "time-outline" },
  { key: "matrix", label: "Matrix", icon: "grid-outline" },
];

export function ViewSwitcher({ value, onChange }: { value: TodayView; onChange: (v: TodayView) => void }) {
  const { Colors, styles } = useTheme(makeStyles);
  return (
    <View style={styles.switcher} accessibilityRole="tablist">
      {VIEWS.map((v) => {
        const active = v.key === value;
        return (
          <Pressable
            key={v.key}
            id={`today-view-${v.key}`}
            style={[styles.switchItem, active && styles.switchItemActive]}
            onPress={() => {
              haptic.select();
              onChange(v.key);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <Ionicons name={v.icon} size={15} color={active ? Colors.primaryText : Colors.textTertiary} />
            <Text style={[styles.switchText, active && styles.switchTextActive]}>{v.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    flex: { flex: 1 },

    readiness: { flexDirection: "row", gap: Spacing.sm },
    pill: {
      flexDirection: "row",
      alignItems: "center",
      gap: Spacing.xs,
      minHeight: 40,
      paddingHorizontal: Spacing.md,
      borderRadius: Radius.pill,
      backgroundColor: Colors.surface,
      ...Shadows.xs,
    },
    drops: { flexDirection: "row", gap: 2 },
    drop: { width: 5, height: 12, borderRadius: Radius.pill, backgroundColor: Colors.chartTrack },
    pillValue: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.textPrimary },
    pillMuted: { color: Colors.textTertiary },

    upNext: {
      backgroundColor: Colors.primarySurface,
      borderRadius: Radius.xxl,
      padding: Spacing.lg,
      gap: Spacing.md,
      ...Shadows.md,
    },
    upNextTop: { flexDirection: "row", justifyContent: "space-between" },
    upNextOverline: { fontFamily: FontFamily.bodyBold, fontSize: FontSize.xs, letterSpacing: 1.5, color: Colors.textOnPrimary, opacity: 0.85 },
    upNextQuadrant: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.xs, color: Colors.textOnPrimary, opacity: 0.85 },
    upNextTitle: { fontFamily: FontFamily.headingSemiBold, fontSize: FontSize.lg, lineHeight: FontSize.lg * 1.3, color: Colors.textOnPrimary },
    upNextMeta: { marginTop: Spacing.xxs, fontFamily: FontFamily.bodyMedium, fontSize: FontSize.sm, color: Colors.textOnPrimary, opacity: 0.85 },
    upNextActions: { flexDirection: "row", gap: Spacing.sm },
    upNextPrimary: {
      flex: 1,
      flexDirection: "row",
      gap: Spacing.sm,
      minHeight: 48,
      borderRadius: Radius.pill,
      backgroundColor: Colors.textOnPrimary,
      justifyContent: "center",
      alignItems: "center",
    },
    upNextPrimaryText: { fontFamily: FontFamily.bodyBold, fontSize: FontSize.base, color: Colors.primarySurface },
    upNextSecondary: {
      width: 48,
      height: 48,
      borderRadius: Radius.full,
      borderWidth: 1.5,
      borderColor: Colors.textOnPrimary,
      justifyContent: "center",
      alignItems: "center",
    },

    banner: {
      flexDirection: "row",
      alignItems: "center",
      gap: Spacing.md,
      padding: Spacing.base,
      borderRadius: Radius.xl,
      backgroundColor: Colors.surface,
      borderWidth: 1.5,
      borderColor: Colors.warning,
    },
    bannerTitle: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textPrimary },
    bannerBody: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, color: Colors.textSecondary },
    bannerAction: { fontFamily: FontFamily.bodyBold, fontSize: FontSize.sm, color: Colors.primaryText },

    capacity: { gap: Spacing.xs, padding: Spacing.base, borderRadius: Radius.xl, backgroundColor: Colors.surface, ...Shadows.xs },
    capacityOver: { borderWidth: 1.5, borderColor: Colors.error },
    capacityRow: { flexDirection: "row", alignItems: "center", gap: Spacing.sm },
    capacityTitle: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textPrimary },
    capacityBody: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, lineHeight: FontSize.sm * 1.5, color: Colors.textSecondary },
    capacityButton: {
      marginTop: Spacing.xs,
      alignSelf: "flex-start",
      minHeight: 40,
      paddingHorizontal: Spacing.base,
      borderRadius: Radius.pill,
      backgroundColor: Colors.primaryMuted,
      justifyContent: "center",
    },
    capacityButtonText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.primaryText },

    switcher: { flexDirection: "row", padding: Spacing.xxs, borderRadius: Radius.pill, backgroundColor: Colors.backgroundSecondary },
    switchItem: {
      flex: 1,
      flexDirection: "row",
      gap: Spacing.xs,
      minHeight: 40,
      borderRadius: Radius.pill,
      justifyContent: "center",
      alignItems: "center",
    },
    switchItemActive: { backgroundColor: Colors.surface, ...Shadows.xs },
    switchText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.textTertiary },
    switchTextActive: { color: Colors.primaryText },
  });
