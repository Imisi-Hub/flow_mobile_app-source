/**
 * focus.tsx
 *
 * Layout family: FULL-SCREEN HERO TIMER (focus mode is always dark)
 *   - The task you're focusing on sits at the top; pick another or none.
 *     Opened from a task (swipe / Up next) it arrives pre-selected.
 *   - Oversized ring timer that breathes while running.
 *   - Labelled controls: Reset · Start/Pause · End early (hold 2s -- a little
 *     friction against quitting on impulse).
 *   - 25 / 45 / 90 presets plus any custom length (1-180 min).
 *   - After a session: a suggested recovery break; after a 90-minute block
 *     Flow asks you to rest before starting another.
 *   - While running, an ongoing notification shows the task and end time.
 *
 * Every session is logged against its task, so Insights can show where deep
 * work actually went.
 */
import React, { useState, useEffect, useRef } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Pressable, TextInput, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withRepeat,
  withSequence,
  withTiming,
  cancelAnimation,
  Easing,
} from "react-native-reanimated";
import { FontFamily, FontSize, Spacing, Radius, Shadows, Animation, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { ProgressRing } from "@/src/components/ProgressRing";
import { QuadrantTag } from "@/src/components/QuadrantTag";
import { Sheet } from "@/src/components/Sheet";
import { showToast } from "@/src/components/Toast";
import { useTabBarHeight } from "@/src/hooks/useTabBarHeight";
import { DOMAIN_META } from "@/src/constants/taxonomy";
import { useFlowStats } from "@/src/data/queries";
import { useFocusTimer } from "@/src/features/focus/useFocusTimer";
import { suggestedBreakMinutes, useBreak } from "@/src/features/focus/useBreak";
import { preferences } from "@/src/features/settings/preferences";
import { getKv, setKv } from "@/src/lib/sqlite";
import { LIMITS, validate } from "@/src/lib/validation";
import { haptic } from "@/src/lib/haptics";

type Preset = { minutes: number; label: string; description: string };

const PRESETS: Preset[] = [
  { minutes: 25, label: "25 min", description: "Classic Pomodoro" },
  { minutes: 45, label: "45 min", description: "Deep work block" },
  { minutes: 90, label: "90 min", description: "Ultradian rhythm" },
];
const CUSTOM_CHIPS = [10, 15, 20, 30, 50, 60, 120];
const HOLD_MS = 2000;

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatFocusTotal(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
}

// ---------------------------------------------------------------------------
// Ambient toggle (switch-style)
// ---------------------------------------------------------------------------

function AmbientToggle({
  icon,
  label,
  active,
  onPress,
  id,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  active: boolean;
  onPress: () => void;
  id: string;
}) {
  const { Colors, styles } = useTheme(makeStyles);
  return (
    <TouchableOpacity
      id={id}
      style={[styles.ambientToggle, active && styles.ambientToggleActive]}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="switch"
      accessibilityState={{ checked: active }}
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={18} color={active ? Colors.textOnDark : Colors.focusTextSecondary} />
      <Text style={[styles.ambientLabel, active && styles.ambientLabelActive]} numberOfLines={1}>
        {label}
      </Text>
      <View style={[styles.switchTrack, active && styles.switchTrackOn]}>
        <View style={[styles.switchKnob, active && styles.switchKnobOn]} />
      </View>
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// Control with a visible label
// ---------------------------------------------------------------------------

function LabelledControl({ label, children }: { label: string; children: React.ReactNode }) {
  const { styles } = useTheme(makeStyles);
  return (
    <View style={styles.control}>
      {children}
      <Text style={styles.controlLabel}>{label}</Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Main screen
// ---------------------------------------------------------------------------

export default function FocusScreen() {
  const { Colors, styles } = useTheme(makeStyles);
  const params = useLocalSearchParams<{ taskId?: string }>();
  const [silentAlerts, setSilentAlerts] = useState(() => getKv("focus.silent") === "1");
  const stats = useFlowStats();
  const titleOf = (id: string | null) => (id ? stats?.tasks.find((t) => t.id === id)?.title ?? null : null);
  const timer = useFocusTimer(preferences.sessionMinutes(), { silent: silentAlerts, taskTitle: titleOf });
  const recovery = useBreak();
  const isRunning = timer.phase === "running";
  const { secondsLeft, progress, sessionStarted } = timer;
  const [pickerOpen, setPickerOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customText, setCustomText] = useState("");
  const [customError, setCustomError] = useState<string | null>(null);

  const { contentPaddingBottom } = useTabBarHeight();
  const upNext = stats?.upNext ?? null;
  const focusMinutesToday = stats?.focusMinutesToday ?? 0;
  const openToday = (stats?.todayTasks ?? []).filter((t) => !t.done);
  const otherOpen = (stats?.tasks ?? []).filter((t) => !t.done && !t.today).slice(0, 20);

  // The task param ("none" = just focus) drives the selection until a session
  // starts; a running session keeps its own task.
  const selectedId =
    sessionStarted || timer.phase === "complete"
      ? timer.taskId
      : params.taskId === "none"
      ? null
      : params.taskId ?? upNext?.id ?? null;
  const selected = selectedId ? stats?.tasks.find((t) => t.id === selectedId) ?? null : null;
  const isPreset = PRESETS.some((p) => p.minutes === timer.presetMinutes);

  // Ring breath while running
  const ringScale = useSharedValue(1);
  const startButtonScale = useSharedValue(1);
  const holdProgress = useSharedValue(0);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isRunning) {
      ringScale.set(
        withRepeat(withSequence(withSpring(1.03, Animation.spring.breath), withSpring(1.0, Animation.spring.breath)), -1, true)
      );
    } else {
      cancelAnimation(ringScale);
      ringScale.set(withSpring(1, Animation.spring.gentle));
    }
  }, [isRunning, ringScale]);

  function chooseTask(id: string | null) {
    haptic.select();
    router.setParams({ taskId: id ?? "none" });
    setPickerOpen(false);
  }

  function startBreak() {
    const minutes = suggestedBreakMinutes(timer.presetMinutes);
    timer.reset();
    recovery.start(minutes);
  }

  function handleStartPause() {
    startButtonScale.set(
      withSpring(0.92, Animation.spring.press, () => {
        startButtonScale.set(withSpring(1, Animation.spring.press));
      })
    );
    if (isRunning) {
      timer.pause();
      return;
    }
    // After an ultradian block, recovery comes first (you can still override)
    if (timer.phase === "complete" && timer.presetMinutes >= 90) {
      Alert.alert("Rest first?", "You just finished a 90-minute block. A 20-minute recovery break keeps the next one sharp.", [
        { text: "Start anyway", style: "destructive", onPress: () => timer.start(selectedId) },
        { text: "Take a break", onPress: startBreak },
      ]);
      return;
    }
    if (recovery.active) recovery.stop();
    timer.start(selectedId);
  }

  // End early: press and hold for 2 seconds
  function holdStart() {
    haptic.tap();
    holdProgress.set(withTiming(1, { duration: HOLD_MS, easing: Easing.linear }));
    holdTimer.current = setTimeout(() => {
      holdTimer.current = null;
      holdProgress.set(0);
      haptic.firm();
      timer.skip();
      showToast({ message: "Session ended early · what you focused is logged", icon: "stop-circle-outline" });
    }, HOLD_MS);
  }
  function holdEnd() {
    if (holdTimer.current) {
      clearTimeout(holdTimer.current);
      holdTimer.current = null;
      cancelAnimation(holdProgress);
      holdProgress.set(withTiming(0, { duration: 150 }));
      showToast({ tone: "info", message: "Hold for 2 seconds to end early", icon: "hand-left-outline" });
    }
  }

  function applyCustom(minutes: number) {
    const r = validate.focusMinutes(minutes);
    if (!r.ok) {
      setCustomError(r.error);
      haptic.warn();
      return;
    }
    haptic.select();
    timer.setPreset(r.value);
    setCustomOpen(false);
    setCustomText("");
    setCustomError(null);
  }

  function toggleSilent() {
    setSilentAlerts((v) => {
      setKv("focus.silent", v ? "0" : "1");
      return !v;
    });
  }

  const ringStyle = useAnimatedStyle(() => ({ transform: [{ scale: ringScale.value }] }));
  const startButtonStyle = useAnimatedStyle(() => ({ transform: [{ scale: startButtonScale.value }] }));
  const holdFill = useAnimatedStyle(() => ({ transform: [{ scaleY: holdProgress.value }] }));

  const phaseLabel = isRunning
    ? "Deep work"
    : timer.phase === "paused"
    ? "Paused"
    : timer.phase === "complete"
    ? "Session complete"
    : "Ready to begin";

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: contentPaddingBottom }]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* ── Header ── */}
        <View style={styles.header}>
          <Text style={styles.headerTitle} accessibilityRole="header">
            Focus
          </Text>
          {isRunning ? (
            <View style={styles.runningBadge}>
              <View style={styles.runningDot} />
              <Text style={styles.runningLabel}>In session</Text>
            </View>
          ) : (
            <Text style={styles.headerSubtitle}>Enter your flow state</Text>
          )}
        </View>

        {/* ── The task in focus ── */}
        <Pressable
          id="focus-task"
          style={styles.taskCard}
          onPress={() => setPickerOpen(true)}
          disabled={sessionStarted}
          accessibilityRole="button"
          accessibilityLabel={selected ? `Focusing on ${selected.title}` : "No task selected"}
          accessibilityHint={sessionStarted ? undefined : "Choose a task to focus on"}
        >
          <Text style={styles.taskOverline}>{sessionStarted ? "FOCUSING ON" : "FOCUS ON"}</Text>
          {selected ? (
            <View style={styles.taskRow}>
              <View style={[styles.taskDot, { backgroundColor: DOMAIN_META[selected.domain].color }]} />
              <View style={styles.taskBody}>
                <Text style={styles.taskTitle} numberOfLines={2}>
                  {selected.title}
                </Text>
                <QuadrantTag quadrant={selected.quadrant} onDark />
              </View>
            </View>
          ) : (
            <Text style={styles.taskTitle}>Just focus — no task</Text>
          )}
          {!sessionStarted ? (
            <View style={styles.changeRow}>
              <Ionicons name="swap-horizontal" size={14} color={Colors.focusTextSecondary} />
              <Text style={styles.changeText}>Change</Text>
            </View>
          ) : null}
        </Pressable>

        {/* ── Break in progress ── */}
        {recovery.active ? (
          <View style={styles.breakCard} accessibilityLiveRegion="polite">
            <Ionicons name="cafe-outline" size={22} color={Colors.sageLight} />
            <View style={styles.flex}>
              <Text style={styles.breakTitle}>On a break · {formatTime(recovery.secondsLeft)}</Text>
              <Text style={styles.breakBody}>Stand up, look far away, drink water.</Text>
            </View>
            <TouchableOpacity onPress={recovery.stop} hitSlop={10} accessibilityRole="button" accessibilityLabel="End break">
              <Text style={styles.breakAction}>End</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* ── Timer hero ── */}
        <View style={styles.timerHero}>
          <Animated.View style={[styles.ringWrap, ringStyle]}>
            <ProgressRing
              size={224}
              strokeWidth={12}
              progress={progress}
              trackColor={Colors.focusDarkMuted}
              fillColor={Colors.primaryLight}
              accessibilityLabel={`${formatTime(secondsLeft)} remaining`}
            />
            <View style={styles.timerFace}>
              <Text style={styles.timerDisplay}>{formatTime(secondsLeft)}</Text>
              <Text style={styles.timerPhase}>{phaseLabel}</Text>
            </View>
          </Animated.View>

          <View style={styles.controls}>
            <LabelledControl label="Reset">
              <TouchableOpacity
                id="focus-reset"
                style={styles.secondaryButton}
                onPress={() => {
                  haptic.tap();
                  timer.reset();
                }}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Reset timer"
              >
                <Ionicons name="refresh" size={22} color={Colors.focusTextSecondary} />
              </TouchableOpacity>
            </LabelledControl>

            <LabelledControl label={isRunning ? "Pause" : timer.phase === "paused" ? "Resume" : "Start"}>
              <Animated.View style={startButtonStyle}>
                <TouchableOpacity
                  id="focus-start-button"
                  style={styles.startButton}
                  onPress={handleStartPause}
                  activeOpacity={0.9}
                  accessibilityRole="button"
                  accessibilityLabel={isRunning ? "Pause session" : "Start session"}
                >
                  <Ionicons name={isRunning ? "pause" : "play"} size={32} color={Colors.primary} />
                </TouchableOpacity>
              </Animated.View>
            </LabelledControl>

            <LabelledControl label={sessionStarted ? "Hold to end" : " "}>
              <Pressable
                id="focus-end-early"
                style={[styles.secondaryButton, !sessionStarted && styles.hidden]}
                onPressIn={holdStart}
                onPressOut={holdEnd}
                disabled={!sessionStarted}
                accessibilityElementsHidden={!sessionStarted}
                importantForAccessibility={sessionStarted ? "auto" : "no-hide-descendants"}
                accessibilityRole="button"
                accessibilityLabel="End session early"
                accessibilityHint="Press and hold for two seconds"
                accessibilityActions={[{ name: "activate" }]}
                onAccessibilityAction={() => timer.skip()}
              >
                <Animated.View style={[styles.holdFill, holdFill]} />
                <Ionicons name="stop" size={20} color={Colors.focusTextSecondary} />
              </Pressable>
            </LabelledControl>
          </View>
        </View>

        {/* ── After a session: recovery ── */}
        {timer.phase === "complete" && !recovery.active ? (
          <View style={styles.suggestCard}>
            <Text style={styles.suggestTitle}>
              {timer.presetMinutes >= 90 ? "Time to recover" : "Nice work. Take a breather?"}
            </Text>
            <Text style={styles.suggestBody}>
              A {suggestedBreakMinutes(timer.presetMinutes)}-minute break before the next block keeps focus fresh.
            </Text>
            <View style={styles.suggestRow}>
              <TouchableOpacity style={styles.suggestPrimary} onPress={startBreak} accessibilityRole="button">
                <Ionicons name="cafe-outline" size={18} color={Colors.textOnDark} />
                <Text style={styles.suggestPrimaryText}>Start {suggestedBreakMinutes(timer.presetMinutes)}-min break</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.suggestSecondary} onPress={() => timer.reset()} accessibilityRole="button">
                <Text style={styles.suggestSecondaryText}>Skip</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {/* ── Length ── */}
        <View style={styles.presetsRow}>
          {PRESETS.map((preset) => {
            const active = timer.presetMinutes === preset.minutes;
            return (
              <TouchableOpacity
                key={preset.minutes}
                id={`focus-preset-${preset.minutes}`}
                style={[styles.presetCard, active && styles.presetCardActive]}
                onPress={() => {
                  haptic.select();
                  timer.setPreset(preset.minutes);
                }}
                activeOpacity={0.8}
                disabled={sessionStarted}
                accessibilityRole="radio"
                accessibilityState={{ checked: active, disabled: sessionStarted }}
                accessibilityLabel={`${preset.label}, ${preset.description}`}
              >
                <Text style={[styles.presetLabel, active && styles.presetLabelActive]}>{preset.label}</Text>
                <Text style={[styles.presetDesc, active && styles.presetDescActive]}>{preset.description}</Text>
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity
            id="focus-preset-custom"
            style={[styles.presetCard, !isPreset && styles.presetCardActive]}
            onPress={() => setCustomOpen(true)}
            activeOpacity={0.8}
            disabled={sessionStarted}
            accessibilityRole="radio"
            accessibilityState={{ checked: !isPreset, disabled: sessionStarted }}
            accessibilityLabel={!isPreset ? `Custom, ${timer.presetMinutes} minutes` : "Custom length"}
          >
            <Text style={[styles.presetLabel, !isPreset && styles.presetLabelActive]}>
              {!isPreset ? `${timer.presetMinutes} min` : "Custom"}
            </Text>
            <Text style={[styles.presetDesc, !isPreset && styles.presetDescActive]}>Your length</Text>
          </TouchableOpacity>
        </View>

        {/* ── Ambient ── */}
        <View style={styles.ambientRow}>
          <AmbientToggle
            id="focus-silent-alerts"
            icon="notifications-off-outline"
            label="Silent end alert"
            active={silentAlerts}
            onPress={toggleSilent}
          />
        </View>

        {/* ── Today's total ── */}
        <View style={styles.focusTotalRow}>
          <Ionicons name="time-outline" size={16} color={Colors.focusTextMuted} />
          <Text style={styles.focusTotalText}>
            Today&apos;s focus: <Text style={styles.focusTotalValue}>{formatFocusTotal(focusMinutesToday)}</Text>
          </Text>
        </View>
      </ScrollView>

      {/* ── Task picker ── */}
      <Sheet visible={pickerOpen} onClose={() => setPickerOpen(false)} title="Focus on">
        <ScrollView style={styles.pickerList} contentContainerStyle={styles.pickerContent}>
          <PickerRow label="Just focus — no task" active={!selectedId} onPress={() => chooseTask(null)} />
          {openToday.length ? <Text style={styles.pickerGroup}>TODAY</Text> : null}
          {openToday.map((t) => (
            <PickerRow key={t.id} label={t.title} active={t.id === selectedId} onPress={() => chooseTask(t.id)} />
          ))}
          {otherOpen.length ? <Text style={styles.pickerGroup}>OTHER OPEN TASKS</Text> : null}
          {otherOpen.map((t) => (
            <PickerRow key={t.id} label={t.title} active={t.id === selectedId} onPress={() => chooseTask(t.id)} />
          ))}
        </ScrollView>
      </Sheet>

      {/* ── Custom length ── */}
      <Sheet visible={customOpen} onClose={() => setCustomOpen(false)} title="Custom session length">
        <View style={styles.customChips}>
          {CUSTOM_CHIPS.map((m) => (
            <Pressable key={m} style={styles.customChip} onPress={() => applyCustom(m)} accessibilityRole="button">
              <Text style={styles.customChipText}>{m} min</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.customRow}>
          <TextInput
            id="focus-custom-minutes"
            style={[styles.customInput, customError ? styles.customInputError : null]}
            value={customText}
            onChangeText={(v) => {
              setCustomText(v.replace(/[^0-9]/g, ""));
              if (customError) setCustomError(null);
            }}
            placeholder={`Minutes (${LIMITS.focusMin}–${LIMITS.focusMax})`}
            placeholderTextColor={Colors.textTertiary}
            keyboardType="number-pad"
            maxLength={3}
            returnKeyType="done"
            onSubmitEditing={() => applyCustom(Number(customText))}
            accessibilityLabel="Session length in minutes"
          />
          <TouchableOpacity style={styles.customSet} onPress={() => applyCustom(Number(customText))} accessibilityRole="button">
            <Text style={styles.customSetText}>Set</Text>
          </TouchableOpacity>
        </View>
        {customError ? <Text style={styles.customError}>{customError}</Text> : null}
      </Sheet>
    </SafeAreaView>
  );
}

function PickerRow({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { Colors, styles } = useTheme(makeStyles);
  return (
    <Pressable
      style={[styles.pickerRow, active && styles.pickerRowActive]}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: active }}
    >
      <Ionicons name={active ? "radio-button-on" : "radio-button-off"} size={20} color={active ? Colors.primaryText : Colors.textTertiary} />
      <Text style={styles.pickerText} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Styles -- focus mode is always dark
// ---------------------------------------------------------------------------

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: Colors.focusDark },
    flex: { flex: 1 },
    scroll: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.lg, gap: Spacing.xl, flexGrow: 1 },

    header: { alignItems: "flex-start", gap: Spacing.xs },
    headerTitle: { fontFamily: FontFamily.headingSemiBold, fontSize: FontSize.xxl, color: Colors.textOnDark, letterSpacing: -0.5 },
    headerSubtitle: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, lineHeight: FontSize.sm * 1.6, color: Colors.focusTextSecondary },
    runningBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: Spacing.xs,
      backgroundColor: Colors.success + "33",
      borderRadius: Radius.pill,
      paddingHorizontal: Spacing.md,
      paddingVertical: Spacing.xs,
    },
    runningDot: { width: 6, height: 6, borderRadius: Radius.full, backgroundColor: Colors.success },
    runningLabel: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.xs, color: Colors.sageLight, letterSpacing: 0.5 },

    taskCard: {
      backgroundColor: Colors.focusDarkSurface,
      borderRadius: Radius.xl,
      padding: Spacing.base,
      gap: Spacing.sm,
      borderWidth: 1,
      borderColor: Colors.focusDarkMuted,
    },
    taskOverline: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.xs, color: Colors.focusTextMuted, letterSpacing: 1.5 },
    taskRow: { flexDirection: "row", alignItems: "flex-start", gap: Spacing.sm },
    taskDot: { width: 8, height: 8, borderRadius: Radius.full, marginTop: (FontSize.base * 1.35 - 8) / 2 },
    taskBody: { flex: 1, gap: Spacing.sm },
    taskTitle: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, lineHeight: FontSize.base * 1.35, color: Colors.textOnDark },
    changeRow: { flexDirection: "row", alignItems: "center", gap: Spacing.xs, alignSelf: "flex-end" },
    changeText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.xs, color: Colors.focusTextSecondary },

    breakCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: Spacing.md,
      padding: Spacing.base,
      borderRadius: Radius.xl,
      backgroundColor: Colors.focusDarkSurface,
      borderWidth: 1,
      borderColor: Colors.sage,
    },
    breakTitle: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textOnDark },
    breakBody: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, color: Colors.focusTextSecondary },
    breakAction: { fontFamily: FontFamily.bodyBold, fontSize: FontSize.sm, color: Colors.sageLight },

    timerHero: { alignItems: "center", gap: Spacing.xl, paddingVertical: Spacing.sm },
    ringWrap: { position: "relative", alignItems: "center", justifyContent: "center" },
    timerFace: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", gap: Spacing.xs },
    timerDisplay: { fontFamily: FontFamily.headingBold, fontSize: FontSize.hero, color: Colors.textOnDark, letterSpacing: -2 },
    timerPhase: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.xs, color: Colors.focusTextSecondary, letterSpacing: 1, textTransform: "uppercase" },
    controls: { flexDirection: "row", alignItems: "flex-start", gap: Spacing.xl },
    control: { alignItems: "center", gap: Spacing.sm, minWidth: 72 },
    controlLabel: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.xs, color: Colors.focusTextSecondary, letterSpacing: 0.3 },
    startButton: {
      width: 80,
      height: 80,
      borderRadius: Radius.full,
      backgroundColor: Colors.textOnDark,
      justifyContent: "center",
      alignItems: "center",
      ...Shadows.xl,
    },
    secondaryButton: {
      width: 52,
      height: 52,
      marginTop: 14,
      borderRadius: Radius.full,
      backgroundColor: Colors.focusDarkMuted,
      borderWidth: 1,
      borderColor: Colors.focusTextMuted + "55",
      justifyContent: "center",
      alignItems: "center",
      overflow: "hidden",
    },
    holdFill: { ...StyleSheet.absoluteFill, backgroundColor: Colors.error + "88", transformOrigin: "bottom" },
    hidden: { opacity: 0 },

    suggestCard: { backgroundColor: Colors.focusDarkSurface, borderRadius: Radius.xl, padding: Spacing.base, gap: Spacing.sm },
    suggestTitle: { fontFamily: FontFamily.headingSemiBold, fontSize: FontSize.md, color: Colors.textOnDark },
    suggestBody: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, lineHeight: FontSize.sm * 1.5, color: Colors.focusTextSecondary },
    suggestRow: { flexDirection: "row", gap: Spacing.sm, marginTop: Spacing.xs },
    suggestPrimary: {
      flex: 1,
      flexDirection: "row",
      gap: Spacing.sm,
      minHeight: 44,
      borderRadius: Radius.pill,
      backgroundColor: Colors.sageDark,
      justifyContent: "center",
      alignItems: "center",
    },
    suggestPrimaryText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.textOnDark },
    suggestSecondary: { minHeight: 44, paddingHorizontal: Spacing.lg, justifyContent: "center" },
    suggestSecondaryText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.focusTextSecondary },

    presetsRow: { flexDirection: "row", gap: Spacing.sm },
    presetCard: {
      flex: 1,
      backgroundColor: Colors.focusDarkSurface,
      borderRadius: Radius.xl,
      paddingVertical: Spacing.md,
      paddingHorizontal: Spacing.xs,
      alignItems: "center",
      gap: Spacing.xxs,
      borderWidth: 1.5,
      borderColor: Colors.focusDarkMuted,
      minHeight: 64,
      justifyContent: "center",
    },
    presetCardActive: { borderColor: Colors.primaryLight, backgroundColor: Colors.primaryDark },
    presetLabel: { fontFamily: FontFamily.headingSemiBold, fontSize: FontSize.base, color: Colors.focusTextSecondary },
    presetLabelActive: { color: Colors.textOnDark },
    presetDesc: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.xs, color: Colors.focusTextMuted, textAlign: "center" },
    presetDescActive: { color: Colors.textOnDark },

    ambientRow: { flexDirection: "row", gap: Spacing.md },
    ambientToggle: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: Spacing.sm,
      backgroundColor: Colors.focusDarkSurface,
      borderRadius: Radius.xl,
      paddingVertical: Spacing.md,
      paddingHorizontal: Spacing.md,
      borderWidth: 1,
      borderColor: Colors.focusDarkMuted,
      minHeight: 48,
    },
    ambientToggleActive: { backgroundColor: Colors.primaryDark, borderColor: Colors.primaryLight },
    ambientLabel: { flex: 1, fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.xs, color: Colors.focusTextSecondary, letterSpacing: 0.3 },
    ambientLabelActive: { color: Colors.textOnDark },
    switchTrack: {
      width: 30,
      height: 18,
      borderRadius: Radius.pill,
      backgroundColor: Colors.focusDarkMuted,
      borderWidth: 1,
      borderColor: Colors.focusTextMuted,
      padding: 2,
      justifyContent: "center",
    },
    switchTrackOn: { backgroundColor: Colors.primaryLight, borderColor: Colors.primaryLight },
    switchKnob: { width: 12, height: 12, borderRadius: Radius.full, backgroundColor: Colors.focusTextMuted },
    switchKnobOn: { alignSelf: "flex-end", backgroundColor: Colors.textOnDark },

    focusTotalRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: Spacing.xs },
    focusTotalText: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, color: Colors.focusTextMuted },
    focusTotalValue: { fontFamily: FontFamily.headingMedium, color: Colors.textOnDark },

    pickerList: { maxHeight: 420 },
    pickerContent: { gap: Spacing.xs, paddingBottom: Spacing.sm },
    pickerGroup: { marginTop: Spacing.sm, fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.xs, letterSpacing: 1.5, color: Colors.textTertiary },
    pickerRow: { flexDirection: "row", alignItems: "center", gap: Spacing.md, minHeight: 52, paddingHorizontal: Spacing.md, borderRadius: Radius.lg },
    pickerRowActive: { backgroundColor: Colors.primaryMuted },
    pickerText: { flex: 1, fontFamily: FontFamily.bodyMedium, fontSize: FontSize.base, color: Colors.textPrimary },

    customChips: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.sm },
    customChip: {
      minHeight: 44,
      paddingHorizontal: Spacing.base,
      borderRadius: Radius.pill,
      borderWidth: 1.5,
      borderColor: Colors.border,
      justifyContent: "center",
    },
    customChipText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.textSecondary },
    customRow: { flexDirection: "row", gap: Spacing.sm },
    customInput: {
      flex: 1,
      minHeight: 48,
      borderRadius: Radius.lg,
      borderWidth: 1.5,
      borderColor: Colors.border,
      backgroundColor: Colors.background,
      paddingHorizontal: Spacing.base,
      fontFamily: FontFamily.bodyMedium,
      fontSize: FontSize.base,
      color: Colors.textPrimary,
    },
    customInputError: { borderColor: Colors.error },
    customSet: { minHeight: 48, paddingHorizontal: Spacing.xl, borderRadius: Radius.lg, backgroundColor: Colors.primary, justifyContent: "center" },
    customSetText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textOnPrimary },
    customError: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.sm, color: Colors.error },
  });
