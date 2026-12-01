/**
 * shutdown.tsx -- the 2-minute evening shutdown (all on the phone, no AI).
 *   1. What you shipped today (tasks, focus time, crisis vs deep work)
 *   2. A clean rollover: each unfinished task goes to tomorrow or someday
 *   3. Tomorrow's anchor: the one task Up next will lead with
 *   4. "Shut down" -- logged so the shutdown streak rewards stopping on time
 */
import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, TouchableOpacity } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { FontFamily, FontSize, Radius, Shadows, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { QUADRANT_META } from "@/src/constants/taxonomy";
import { ScreenLoader } from "@/src/components/ScreenLoader";
import { showToast } from "@/src/components/Toast";
import { useFlowStats } from "@/src/data/queries";
import { planTask } from "@/src/data/repo";
import { crisisVsDeep, markRitual, shutdownStreak } from "@/src/features/rituals/state";
import { setAnchor } from "@/src/features/rituals/anchor";
import { formatMinutes } from "@/src/features/today/capacity";
import { addDays, dateKey, pluralize } from "@/src/lib/dates";
import { haptic } from "@/src/lib/haptics";

export default function ShutdownScreen() {
  const { Colors, styles } = useTheme(makeStyles);
  const insets = useSafeAreaInsets();
  const stats = useFlowStats();
  const [anchorId, setAnchorId] = useState<string | null>(null);
  if (!stats) return <ScreenLoader />;

  const tomorrow = dateKey(addDays(stats.today, 1));
  const shipped = stats.tasks.filter((t) => t.doneToday);
  const unfinished = stats.todayTasks.filter((t) => !t.done);
  const tomorrowTasks = stats.tasks.filter((t) => !t.done && t.plannedFor === tomorrow);
  const anchorChoices = [...tomorrowTasks, ...unfinished.filter((t) => !tomorrowTasks.includes(t))].slice(0, 8);
  const split = crisisVsDeep(shipped);

  function move(id: string, day: string | null) {
    haptic.tap();
    planTask(id, day);
  }

  function shutDown() {
    // Anything still open for today rolls to tomorrow on purpose, not silently
    unfinished.forEach((t) => planTask(t.id, tomorrow));
    if (anchorId) {
      planTask(anchorId, tomorrow);
      setAnchor(tomorrow, anchorId);
    }
    markRitual("shutdown");
    haptic.success();
    const streak = shutdownStreak();
    showToast({ message: `Shut down · ${pluralize(streak, "evening")} in a row. Enjoy your night.`, icon: "moon" });
    router.back();
  }

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: Spacing.section }]}>
        {/* 1 · Shipped */}
        <Text style={styles.step}>1 · WHAT YOU SHIPPED</Text>
        <View style={[styles.card, styles.pad]}>
          <View style={styles.statsRow}>
            <Stat value={String(shipped.length)} label={shipped.length === 1 ? "task done" : "tasks done"} />
            <Stat value={formatMinutes(stats.focusMinutesToday)} label="focused" />
            <Stat value={`${split.q2}%`} label="deep work" />
          </View>
          {shipped.length ? (
            <>
              <View style={styles.split} accessibilityLabel={`${split.q1}% crisis work, ${split.q2}% deep work`}>
                <View style={[styles.splitPart, { flex: Math.max(split.q1, 1), backgroundColor: QUADRANT_META.Q1.color }]} />
                <View style={[styles.splitPart, { flex: Math.max(split.q2, 1), backgroundColor: QUADRANT_META.Q2.color }]} />
                <View style={[styles.splitPart, { flex: Math.max(100 - split.q1 - split.q2, 1), backgroundColor: Colors.chartTrack }]} />
              </View>
              {shipped.slice(0, 8).map((t) => (
                <View key={t.id} style={styles.shippedRow}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.success} />
                  <Text style={styles.shippedText} numberOfLines={1}>
                    {t.title}
                  </Text>
                </View>
              ))}
            </>
          ) : (
            <Text style={styles.muted}>Nothing ticked off today — rest counts too. Tomorrow is a fresh start.</Text>
          )}
        </View>

        {/* 2 · Rollover */}
        <Text style={styles.step}>2 · CLEAR THE DECK</Text>
        <View style={styles.card}>
          {unfinished.length ? (
            unfinished.map((t, i) => (
              <View key={t.id} style={[styles.row, i > 0 && styles.divider]}>
                <Text style={styles.rowTitle} numberOfLines={2}>
                  {t.title}
                </Text>
                <Pressable style={styles.chip} onPress={() => move(t.id, tomorrow)} accessibilityRole="button" accessibilityLabel={`Move ${t.title} to tomorrow`}>
                  <Text style={styles.chipText}>Tomorrow</Text>
                </Pressable>
                <Pressable style={styles.chip} onPress={() => move(t.id, null)} accessibilityRole="button" accessibilityLabel={`Move ${t.title} to someday`}>
                  <Text style={styles.chipText}>Someday</Text>
                </Pressable>
              </View>
            ))
          ) : (
            <Text style={[styles.muted, styles.pad]}>Today&apos;s list is clear.</Text>
          )}
        </View>
        {unfinished.length ? <Text style={styles.muted}>Anything left here moves to tomorrow when you shut down.</Text> : null}

        {/* 3 · Anchor */}
        <Text style={styles.step}>3 · TOMORROW&apos;S ANCHOR</Text>
        <View style={styles.card}>
          {anchorChoices.length ? (
            anchorChoices.map((t, i) => {
              const active = anchorId === t.id;
              return (
                <Pressable
                  key={t.id}
                  style={[styles.row, i > 0 && styles.divider, active && styles.rowActive]}
                  onPress={() => {
                    haptic.select();
                    setAnchorId(active ? null : t.id);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                >
                  <Ionicons name={active ? "radio-button-on" : "radio-button-off"} size={20} color={active ? Colors.primaryText : Colors.textTertiary} />
                  <Text style={styles.rowTitle} numberOfLines={2}>
                    {t.title}
                  </Text>
                </Pressable>
              );
            })
          ) : (
            <Text style={[styles.muted, styles.pad]}>Nothing planned for tomorrow yet — capture it in the morning.</Text>
          )}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, Spacing.base) }]}>
        <TouchableOpacity id="shutdown-done" style={styles.primary} onPress={shutDown} accessibilityRole="button">
          <Ionicons name="moon" size={18} color={Colors.textOnPrimary} />
          <Text style={styles.primaryText}>Shut down</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  const { styles } = useTheme(makeStyles);
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: Colors.background },
    scroll: { padding: Spacing.xl, gap: Spacing.md },
    step: { marginTop: Spacing.sm, fontFamily: FontFamily.bodyBold, fontSize: FontSize.xs, letterSpacing: 1.5, color: Colors.textTertiary },
    card: { backgroundColor: Colors.surface, borderRadius: Radius.xl, overflow: "hidden", ...Shadows.xs },
    pad: { padding: Spacing.base, gap: Spacing.sm },
    statsRow: { flexDirection: "row" },
    stat: { flex: 1, alignItems: "center", gap: 2 },
    statValue: { fontFamily: FontFamily.headingSemiBold, fontSize: FontSize.xl, color: Colors.textPrimary },
    statLabel: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.xs, color: Colors.textTertiary },
    split: { flexDirection: "row", height: 8, borderRadius: Radius.pill, overflow: "hidden", gap: 2, marginVertical: Spacing.xs },
    splitPart: { height: 8 },
    shippedRow: { flexDirection: "row", alignItems: "center", gap: Spacing.sm },
    shippedText: { flex: 1, fontFamily: FontFamily.bodyMedium, fontSize: FontSize.sm, color: Colors.textSecondary },
    muted: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, lineHeight: FontSize.sm * 1.5, color: Colors.textTertiary },
    row: { flexDirection: "row", alignItems: "center", gap: Spacing.sm, minHeight: 56, paddingHorizontal: Spacing.base },
    rowActive: { backgroundColor: Colors.primaryMuted },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.divider },
    rowTitle: { flex: 1, fontFamily: FontFamily.bodyMedium, fontSize: FontSize.base, color: Colors.textPrimary },
    chip: { minHeight: 36, paddingHorizontal: Spacing.md, borderRadius: Radius.pill, backgroundColor: Colors.backgroundSecondary, justifyContent: "center" },
    chipText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.xs, color: Colors.textSecondary },
    footer: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border, backgroundColor: Colors.background },
    primary: { flexDirection: "row", gap: Spacing.sm, minHeight: 52, borderRadius: Radius.xl, backgroundColor: Colors.primary, justifyContent: "center", alignItems: "center", ...Shadows.sm },
    primaryText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textOnPrimary },
  });
