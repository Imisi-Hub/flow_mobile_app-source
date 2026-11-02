/**
 * focus.tsx
 *
 * Layout family: FULL-SCREEN HERO TIMER
 * Radically different from the other screens:
 * - Dark cream-paper-on-terracotta atmosphere (focus-mode dark surface)
 *   so the screen signals "different mode, pay attention"
 * - Single oversized animated timer as the hero element -- the Pomodoro
 *   ring breathes with a spring pulse when active
 * - Session preset selector: large confident tap targets (Streaks-style)
 * - Ambient toggles (switch-style, visible on/off) and next-task preview
 * - Today's focus total at bottom
 * - Up next + today's total come from the local database (same as Today)
 *
 * Motion: Reanimated spring breath on the ring, withTiming for start/pause.
 * No emoji as primary iconography. No decorative animations -- all motion
 * serves the interaction or communicates session state.
 */
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Platform,
 ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withRepeat,
  withTiming,
  withSequence,
  cancelAnimation,
  Easing,
  interpolate,
} from "react-native-reanimated";
import {
  Colors,
  FontFamily,
  FontSize,
  Spacing,
  Radius,
  Shadows,
  Animation,
} from "@/src/constants/theme";
import { ProgressRing } from "@/src/components/ProgressRing";
import { QuadrantTag } from "@/src/components/QuadrantTag";
import { useTabBarHeight } from "@/src/hooks/useTabBarHeight";
import { DOMAIN_META } from "@/src/constants/taxonomy";
import { useFlowStats } from "@/src/data/queries";

// ---------------------------------------------------------------------------
// Types + data
// ---------------------------------------------------------------------------

type Preset = {
  id: string;
  label: string;
  minutes: number;
  description: string;
};

const PRESETS: Preset[] = [
  { id: "25", label: "25 min", minutes: 25, description: "Classic Pomodoro" },
  { id: "45", label: "45 min", minutes: 45, description: "Deep work block" },
  { id: "90", label: "90 min", minutes: 90, description: "Ultradian rhythm" },
];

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
// Ambient toggle button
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
      <Ionicons
        name={icon}
        size={18}
        color={active ? Colors.textOnDark : Colors.focusTextSecondary}
      />
      <Text
        style={[styles.ambientLabel, active && styles.ambientLabelActive]}
        numberOfLines={1}
      >
        {label}
      </Text>
      {/* Mini switch: track + knob, knob slides right when on */}
      <View style={[styles.switchTrack, active && styles.switchTrackOn]}>
        <View style={[styles.switchKnob, active && styles.switchKnobOn]} />
      </View>
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// Main screen
// ---------------------------------------------------------------------------

export default function FocusScreen() {
  const [selectedPreset, setSelectedPreset] = useState<Preset>(PRESETS[0]);
  const [isRunning, setIsRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(PRESETS[0].minutes * 60);
  const [ambientSound, setAmbientSound] = useState(false);
  const [doNotDisturb, setDoNotDisturb] = useState(false);

  const { contentPaddingBottom } = useTabBarHeight();
  const stats = useFlowStats();
  const upNext = stats?.upNext ?? null;
  const focusMinutesToday = stats?.focusMinutesToday ?? 0;
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Reanimated ring breath
  const ringScale = useSharedValue(1);
  const ringOpacity = useSharedValue(1);
  const startButtonScale = useSharedValue(1);

  const totalSeconds = selectedPreset.minutes * 60;
  const progress = 1 - secondsLeft / totalSeconds;

  // Start/stop breath animation
  useEffect(() => {
    if (isRunning) {
      ringScale.value = withRepeat(
        withSequence(
          withSpring(1.03, Animation.spring.breath),
          withSpring(1.0, Animation.spring.breath)
        ),
        -1,
        true
      );
    } else {
      cancelAnimation(ringScale);
      ringScale.value = withSpring(1, Animation.spring.gentle);
    }
  }, [isRunning]);

  // Countdown
  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        setSecondsLeft((s) => {
          if (s <= 1) {
            setIsRunning(false);
            return 0;
          }
          return s - 1;
        });
      }, 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning]);

  function handlePresetSelect(preset: Preset) {
    if (isRunning) return;
    setSelectedPreset(preset);
    setSecondsLeft(preset.minutes * 60);
  }

  function handleStartPause() {
    startButtonScale.value = withSpring(0.92, Animation.spring.press, () => {
      startButtonScale.value = withSpring(1, Animation.spring.press);
    });
    setIsRunning((r) => !r);
  }

  function handleReset() {
    setIsRunning(false);
    setSecondsLeft(selectedPreset.minutes * 60);
  }

  // Skip ends the current session early
  function handleSkip() {
    setIsRunning(false);
    setSecondsLeft(0);
  }

  const sessionStarted = isRunning || (secondsLeft > 0 && secondsLeft < totalSeconds);

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ringScale.value }],
  }));

  const startButtonStyle = useAnimatedStyle(() => ({
    transform: [{ scale: startButtonScale.value }],
  }));

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: contentPaddingBottom }]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* ── Header ── */}
        <View style={styles.header}>
          <Text style={styles.headerTitle} accessibilityRole="header">Focus</Text>
          {isRunning ? (
            <View style={styles.runningBadge}>
              <View style={styles.runningDot} />
              <Text style={styles.runningLabel}>In session</Text>
            </View>
          ) : (
            <Text style={styles.headerSubtitle}>Enter your flow state</Text>
          )}
        </View>

        {/* ── Timer hero ── */}
        <View style={styles.timerHero}>
          {/* Ring + display */}
          <Animated.View style={[styles.ringWrap, ringStyle]}>
            <ProgressRing
              size={224}
              strokeWidth={12}
              progress={progress}
              trackColor={Colors.focusDarkMuted}
              fillColor={Colors.primaryLight}
              accessibilityLabel={`${formatTime(secondsLeft)} remaining`}
            />
            {/* Timer face overlaid on ring */}
            <View style={styles.timerFace}>
              <Text style={styles.timerDisplay}>{formatTime(secondsLeft)}</Text>
              <Text style={styles.timerPhase}>
                {isRunning ? "Deep work" : secondsLeft === 0 ? "Session complete" : "Ready to begin"}
              </Text>
            </View>
          </Animated.View>

          {/* Controls */}
          <View style={styles.controls}>
            {/* Reset */}
            <TouchableOpacity
              id="focus-reset"
              style={styles.secondaryButton}
              onPress={handleReset}
              activeOpacity={0.75}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Reset timer"
            >
              <Ionicons name="refresh" size={22} color={Colors.focusTextSecondary} />
            </TouchableOpacity>

            {/* Start / Pause -- oversized confident tap target */}
            <Animated.View style={startButtonStyle}>
              <TouchableOpacity
                id="focus-start-button"
                style={styles.startButton}
                onPress={handleStartPause}
                activeOpacity={0.9}
                accessibilityRole="button"
                accessibilityLabel={isRunning ? "Pause session" : "Start session"}
              >
                <Ionicons
                  name={isRunning ? "pause" : "play"}
                  size={32}
                  color={Colors.primary}
                />
              </TouchableOpacity>
            </Animated.View>

            {/* Skip -- only meaningful mid-session; hidden (but space kept) otherwise */}
            <TouchableOpacity
              id="focus-skip"
              style={[styles.secondaryButton, !sessionStarted && styles.hidden]}
              onPress={handleSkip}
              activeOpacity={0.75}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              disabled={!sessionStarted}
              accessibilityElementsHidden={!sessionStarted}
              importantForAccessibility={sessionStarted ? "auto" : "no-hide-descendants"}
              accessibilityRole="button"
              accessibilityLabel="End session early"
            >
              <Ionicons name="play-skip-forward" size={22} color={Colors.focusTextSecondary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Preset selector ── */}
        <View style={styles.presetsRow}>
          {PRESETS.map((preset) => {
            const active = selectedPreset.id === preset.id;
            return (
              <TouchableOpacity
                key={preset.id}
                id={`focus-preset-${preset.id}`}
                style={[styles.presetCard, active && styles.presetCardActive]}
                onPress={() => handlePresetSelect(preset)}
                activeOpacity={0.8}
                disabled={isRunning}
                accessibilityRole="radio"
                accessibilityState={{ checked: active, disabled: isRunning }}
                accessibilityLabel={`${preset.label}, ${preset.description}`}
              >
                <Text style={[styles.presetLabel, active && styles.presetLabelActive]}>
                  {preset.label}
                </Text>
                <Text style={[styles.presetDesc, active && styles.presetDescActive]}>
                  {preset.description}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ── Ambient toggles ── */}
        <View style={styles.ambientRow}>
          <AmbientToggle
            id="focus-ambient-sound"
            icon="musical-notes-outline"
            label="Ambient sound"
            active={ambientSound}
            onPress={() => setAmbientSound((v) => !v)}
          />
          <AmbientToggle
            id="focus-dnd"
            icon="moon-outline"
            label="Do not disturb"
            active={doNotDisturb}
            onPress={() => setDoNotDisturb((v) => !v)}
          />
        </View>

        {/* ── Next task preview ── */}
        <View style={styles.nextTaskCard}>
          <Text style={styles.nextTaskOverline}>UP NEXT</Text>
          {upNext ? (
            <View style={styles.nextTaskRow}>
              <View
                style={[styles.nextTaskDot, { backgroundColor: DOMAIN_META[upNext.domain].color }]}
              />
              <View style={styles.nextTaskBody}>
                <Text style={styles.nextTaskTitle} numberOfLines={2}>
                  {upNext.title}
                </Text>
                <QuadrantTag quadrant={upNext.quadrant} onDark />
              </View>
            </View>
          ) : (
            <Text style={styles.nextTaskTitle}>Everything planned for today is done.</Text>
          )}
        </View>

        {/* ── Today's focus total ── */}
        <View style={styles.focusTotalRow}>
          <Ionicons name="time-outline" size={16} color={Colors.focusTextMuted} />
          <Text style={styles.focusTotalText}>
            Today&apos;s focus:{" "}
            <Text style={styles.focusTotalValue}>
              {formatFocusTotal(focusMinutesToday)}
            </Text>
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// Styles -- dark terracotta atmosphere for focus mode
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.focusDark,
  },
  scroll: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    gap: Spacing.xl,
    flexGrow: 1,
  },

  // Title with the tagline / running badge stacked underneath
  header: {
    alignItems: "flex-start",
    gap: Spacing.xs,
  },
  headerTitle: {
    fontFamily: FontFamily.headingSemiBold,
    fontSize: FontSize.xxl,
    color: Colors.textOnDark,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.sm,
    lineHeight: FontSize.sm * 1.6,
    color: Colors.focusTextSecondary,
  },
  runningBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    backgroundColor: Colors.success + "33",
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  runningDot: {
    width: 6,
    height: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.success,
  },
  runningLabel: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.xs,
    color: Colors.sageLight,
    letterSpacing: 0.5,
  },

  // Timer hero
  timerHero: {
    alignItems: "center",
    gap: Spacing.xl,
    paddingVertical: Spacing.lg,
  },
  ringWrap: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  timerFace: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.xs,
  },
  timerDisplay: {
    fontFamily: FontFamily.headingBold,
    fontSize: FontSize.hero,
    color: Colors.textOnDark,
    letterSpacing: -2,
  },
  timerPhase: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: FontSize.xs,
    color: Colors.focusTextSecondary,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xl,
  },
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
    borderRadius: Radius.full,
    backgroundColor: Colors.focusDarkMuted,
    borderWidth: 1,
    borderColor: Colors.focusTextMuted + "55",
    justifyContent: "center",
    alignItems: "center",
  },
  hidden: {
    opacity: 0,
  },

  // Presets
  presetsRow: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  presetCard: {
    flex: 1,
    backgroundColor: Colors.focusDarkSurface,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    alignItems: "center",
    gap: Spacing.xxs,
    borderWidth: 1.5,
    borderColor: Colors.focusDarkMuted,
    minHeight: 64,
    justifyContent: "center",
  },
  presetCardActive: {
    borderColor: Colors.primaryLight,
    backgroundColor: Colors.primaryDark,
  },
  presetLabel: {
    fontFamily: FontFamily.headingSemiBold,
    fontSize: FontSize.md,
    color: Colors.focusTextSecondary,
  },
  presetLabelActive: {
    color: Colors.textOnDark,
  },
  presetDesc: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.xs,
    color: Colors.focusTextMuted,
    textAlign: "center",
  },
  presetDescActive: {
    color: Colors.textOnDark,
  },

  // Ambient
  ambientRow: {
    flexDirection: "row",
    gap: Spacing.md,
  },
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
  ambientToggleActive: {
    backgroundColor: Colors.primaryDark,
    borderColor: Colors.primaryLight,
  },
  ambientLabel: {
    flex: 1,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.xs,
    color: Colors.focusTextSecondary,
    letterSpacing: 0.3,
  },
  ambientLabelActive: {
    color: Colors.textOnDark,
  },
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
  switchTrackOn: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primaryLight,
  },
  switchKnob: {
    width: 12,
    height: 12,
    borderRadius: Radius.full,
    backgroundColor: Colors.focusTextMuted,
  },
  switchKnobOn: {
    alignSelf: "flex-end",
    backgroundColor: Colors.textOnDark,
  },

  // Next task
  nextTaskCard: {
    backgroundColor: Colors.focusDarkSurface,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.focusDarkMuted,
  },
  nextTaskOverline: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.xs,
    color: Colors.focusTextMuted,
    letterSpacing: 1.5,
  },
  nextTaskRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: Spacing.sm,
  },
  nextTaskDot: {
    width: 8,
    height: 8,
    borderRadius: Radius.full,
    flexShrink: 0,
    // centre on the first line of the title
    marginTop: (FontSize.base * 1.35 - 8) / 2,
  },
  nextTaskBody: {
    flex: 1,
    gap: Spacing.sm,
  },
  nextTaskTitle: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: FontSize.base,
    lineHeight: FontSize.base * 1.35,
    color: Colors.textOnDark,
  },

  // Focus total
  focusTotalRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.xs,
  },
  focusTotalText: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.sm,
    color: Colors.focusTextMuted,
  },
  focusTotalValue: {
    fontFamily: FontFamily.headingMedium,
    color: Colors.textOnDark,
  },
});
