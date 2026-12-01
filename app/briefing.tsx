/**
 * briefing.tsx -- the 2-minute morning briefing.
 *   1. Energy check-in
 *   2. What to protect in your peak hours (deterministic pick)
 *   3. Reality check: planned work vs free time (calendar-aware)
 *   4. Optional: a 3-line plan from Flow's Chief of Staff (AI, on request --
 *      titles, priorities and estimates only; meeting titles stay on the phone)
 */
import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, TouchableOpacity, ActivityIndicator } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { FontFamily, FontSize, Radius, Shadows, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { QUADRANT_META } from "@/src/constants/taxonomy";
import { ScreenLoader } from "@/src/components/ScreenLoader";
import { showToast } from "@/src/components/Toast";
import { useFlowStats } from "@/src/data/queries";
import { setHealthValue } from "@/src/data/repo";
import { preferences } from "@/src/features/settings/preferences";
import { computeCapacity, formatMinutes } from "@/src/features/today/capacity";
import { useCalendarEvents } from "@/src/features/today/useCalendarEvents";
import { markRitual, protectedTasks } from "@/src/features/rituals/state";
import { api, ApiRequestError } from "@/src/lib/api";
import { dateKey } from "@/src/lib/dates";
import { haptic } from "@/src/lib/haptics";
import { useAuth } from "@/src/features/auth/AuthProvider";

const ENERGY = ["", "Drained", "Low", "Okay", "Good", "Charged"];
const PEAK_TEXT = { morning: "before noon", afternoon: "early afternoon", evening: "this evening" } as const;

type Plan = { protect: string; defer: string; reality: string };

export default function BriefingScreen() {
  const { Colors, styles } = useTheme(makeStyles);
  const insets = useSafeAreaInsets();
  const stats = useFlowStats();
  const auth = useAuth();
  const today = stats?.today ?? new Date();
  const { data: events = [] } = useCalendarEvents(today, preferences.calendar());
  const [plan, setPlan] = useState<Plan | null>(null);
  const [planBusy, setPlanBusy] = useState(false);
  const [planNote, setPlanNote] = useState<string | null>(null);

  if (!stats) return <ScreenLoader />;

  const peak = preferences.energyPeak();
  const meetings = events.filter((e) => !e.allDay);
  const capacity = computeCapacity(stats.tasks, meetings.map((e) => ({ start: e.start, end: e.end })), new Date(), preferences.workdayEnd());
  const protect = protectedTasks(stats.tasks);
  const energy = stats.energyToday;

  async function askPlan() {
    setPlanBusy(true);
    setPlanNote(null);
    try {
      const result = await api.briefing({
        today: dateKey(today),
        energy: energy || null,
        energyPeak: peak,
        freeMinutes: Math.min(1440, capacity.freeMinutes),
        meetingMinutes: Math.min(1440, capacity.meetingMinutes),
        tasks: stats!.todayTasks
          .filter((t) => !t.done)
          .slice(0, 40)
          .map((t) => ({ title: t.title, quadrant: t.quadrant, estimateMinutes: t.estimateMinutes ?? null, time: t.time ?? null })),
      });
      setPlan(result);
      haptic.success();
    } catch (err) {
      setPlanNote(err instanceof ApiRequestError ? err.message : "Couldn't get a plan right now.");
    } finally {
      setPlanBusy(false);
    }
  }

  function startDay() {
    markRitual("briefing");
    haptic.success();
    showToast("Briefing done · have a focused day");
    router.back();
  }

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: Spacing.section }]}>
        {/* 1 · Energy */}
        <Text style={styles.step}>1 · HOW&apos;S YOUR ENERGY?</Text>
        <View style={styles.energyRow}>
          {[1, 2, 3, 4, 5].map((v) => (
            <Pressable
              key={v}
              style={[styles.energy, energy === v && styles.energyActive]}
              onPress={() => {
                haptic.select();
                setHealthValue("energy", v);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: energy === v }}
              accessibilityLabel={ENERGY[v]}
            >
              <Text style={[styles.energyNum, energy === v && styles.energyNumActive]}>{v}</Text>
              <Text style={[styles.energyLabel, energy === v && styles.energyNumActive]} numberOfLines={1}>
                {ENERGY[v]}
              </Text>
            </Pressable>
          ))}
        </View>
        {energy > 0 && energy <= 2 ? (
          <Text style={styles.note}>Low energy day: pick one important thing, keep the rest small, and rest early.</Text>
        ) : null}

        {/* 2 · Protect */}
        <Text style={styles.step}>2 · PROTECT {peak ? PEAK_TEXT[peak].toUpperCase() : "YOUR BEST HOURS"}</Text>
        <View style={styles.card}>
          {protect.length ? (
            protect.map((t, i) => (
              <View key={t.id} style={[styles.protectRow, i > 0 && styles.divider]}>
                <View style={[styles.bar, { backgroundColor: QUADRANT_META[t.quadrant].color }]} />
                <View style={styles.flex}>
                  <Text style={styles.protectTitle} numberOfLines={2}>
                    {t.title}
                  </Text>
                  <Text style={styles.protectMeta}>
                    {QUADRANT_META[t.quadrant].label}
                    {t.estimateMinutes ? ` · ${formatMinutes(t.estimateMinutes)}` : ""}
                    {t.time ? ` · ${t.time}` : ""}
                  </Text>
                </View>
                {i === 0 ? (
                  <TouchableOpacity
                    style={styles.focus}
                    onPress={() => {
                      markRitual("briefing");
                      router.dismissAll();
                      router.navigate({ pathname: "/(tabs)/focus", params: { taskId: t.id } });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Start focus on ${t.title}`}
                  >
                    <Ionicons name="play" size={16} color={Colors.textOnPrimary} />
                  </TouchableOpacity>
                ) : null}
              </View>
            ))
          ) : (
            <Text style={styles.empty}>No Do Now or Schedule tasks today. Capture the one thing that matters most.</Text>
          )}
        </View>

        {/* 3 · Reality check */}
        <Text style={styles.step}>3 · REALITY CHECK</Text>
        <View style={[styles.card, styles.pad, capacity.overloadMinutes > 0 && styles.over]}>
          <Text style={styles.realityTitle}>
            {capacity.overloadMinutes > 0
              ? `${formatMinutes(capacity.overloadMinutes)} more than you have time for`
              : capacity.plannedMinutes
              ? "Today's plan fits"
              : "Nothing planned yet"}
          </Text>
          <Text style={styles.realityBody}>
            {formatMinutes(capacity.plannedMinutes)} planned · {formatMinutes(capacity.freeMinutes)} free until {preferences.workdayEnd()}
            {meetings.length ? ` · ${meetings.length} meeting${meetings.length === 1 ? "" : "s"}` : ""}
          </Text>
          {capacity.overloadMinutes > 0 ? (
            <Text style={styles.realityBody}>
              Back on Today, Flow can move {capacity.deferSuggestions.length} lower-priority task
              {capacity.deferSuggestions.length === 1 ? "" : "s"} to tomorrow in one tap.
            </Text>
          ) : null}
        </View>

        {/* 4 · Chief of Staff (AI, optional) */}
        <Text style={styles.step}>4 · CHIEF OF STAFF (OPTIONAL)</Text>
        <View style={[styles.card, styles.pad]}>
          {plan ? (
            <View style={styles.plan}>
              <PlanLine icon="shield-checkmark-outline" label="Protect" text={plan.protect} />
              <PlanLine icon="arrow-forward-circle-outline" label="Defer" text={plan.defer} />
              <PlanLine icon="speedometer-outline" label="Reality" text={plan.reality} />
            </View>
          ) : (
            <>
              <Text style={styles.realityBody}>
                {auth.status === "signedIn"
                  ? "Get a three-line plan for today from your task titles, priorities and estimates. Meeting details stay on your phone."
                  : "Sign in to get an AI plan for your day."}
              </Text>
              {auth.status === "signedIn" ? (
                <TouchableOpacity style={styles.ask} onPress={askPlan} disabled={planBusy} accessibilityRole="button">
                  {planBusy ? (
                    <ActivityIndicator color={Colors.primaryText} />
                  ) : (
                    <>
                      <Ionicons name="sparkles" size={16} color={Colors.primaryText} />
                      <Text style={styles.askText}>Plan my day</Text>
                    </>
                  )}
                </TouchableOpacity>
              ) : null}
              {planNote ? <Text style={styles.note}>{planNote}</Text> : null}
            </>
          )}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, Spacing.base) }]}>
        <TouchableOpacity id="briefing-done" style={styles.primary} onPress={startDay} accessibilityRole="button">
          <Text style={styles.primaryText}>Start my day</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function PlanLine({ icon, label, text }: { icon: React.ComponentProps<typeof Ionicons>["name"]; label: string; text: string }) {
  const { Colors, styles } = useTheme(makeStyles);
  return (
    <View style={styles.planLine}>
      <Ionicons name={icon} size={18} color={Colors.primaryText} />
      <Text style={styles.planText}>
        <Text style={styles.planLabel}>{label}: </Text>
        {text}
      </Text>
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: Colors.background },
    flex: { flex: 1 },
    scroll: { padding: Spacing.xl, gap: Spacing.md },
    step: { marginTop: Spacing.sm, fontFamily: FontFamily.bodyBold, fontSize: FontSize.xs, letterSpacing: 1.5, color: Colors.textTertiary },
    energyRow: { flexDirection: "row", gap: Spacing.xs },
    energy: {
      flex: 1,
      alignItems: "center",
      gap: 2,
      paddingVertical: Spacing.sm,
      borderRadius: Radius.lg,
      borderWidth: 1.5,
      borderColor: Colors.border,
      backgroundColor: Colors.surface,
    },
    energyActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
    energyNum: { fontFamily: FontFamily.headingSemiBold, fontSize: FontSize.lg, color: Colors.textPrimary },
    energyLabel: { fontFamily: FontFamily.bodyMedium, fontSize: 10, color: Colors.textTertiary },
    energyNumActive: { color: Colors.textOnPrimary },
    note: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.sm, lineHeight: FontSize.sm * 1.5, color: Colors.textSecondary },
    card: { backgroundColor: Colors.surface, borderRadius: Radius.xl, overflow: "hidden", ...Shadows.xs },
    pad: { padding: Spacing.base, gap: Spacing.sm },
    over: { borderWidth: 1.5, borderColor: Colors.error },
    protectRow: { flexDirection: "row", alignItems: "center", gap: Spacing.md, padding: Spacing.base, paddingLeft: Spacing.lg },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.divider },
    bar: { position: "absolute", left: 0, top: Spacing.md, bottom: Spacing.md, width: 3 },
    protectTitle: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textPrimary },
    protectMeta: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.xs, color: Colors.textTertiary },
    focus: { width: 40, height: 40, borderRadius: Radius.full, backgroundColor: Colors.primary, justifyContent: "center", alignItems: "center" },
    empty: { padding: Spacing.base, fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, color: Colors.textSecondary },
    realityTitle: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textPrimary },
    realityBody: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, lineHeight: FontSize.sm * 1.5, color: Colors.textSecondary },
    ask: {
      flexDirection: "row",
      gap: Spacing.xs,
      alignSelf: "flex-start",
      alignItems: "center",
      minHeight: 44,
      paddingHorizontal: Spacing.lg,
      borderRadius: Radius.pill,
      backgroundColor: Colors.primaryMuted,
    },
    askText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.primaryText },
    plan: { gap: Spacing.md },
    planLine: { flexDirection: "row", gap: Spacing.sm, alignItems: "flex-start" },
    planText: { flex: 1, fontFamily: FontFamily.bodyRegular, fontSize: FontSize.base, lineHeight: FontSize.base * 1.45, color: Colors.textPrimary },
    planLabel: { fontFamily: FontFamily.bodyBold },
    footer: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border, backgroundColor: Colors.background },
    primary: { minHeight: 52, borderRadius: Radius.xl, backgroundColor: Colors.primary, justifyContent: "center", alignItems: "center", ...Shadows.sm },
    primaryText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textOnPrimary },
  });
