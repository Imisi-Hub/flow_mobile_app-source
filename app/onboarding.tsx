/**
 * onboarding.tsx
 * Three interactive steps instead of a slideshow:
 *   1. When do you think best?  (energy peak -> briefing and Up next)
 *   2. Add one real task         (natural language, or load demo data)
 *   3. You're in                 (three hints, then Today)
 * Every step can be skipped. The full tour stays in Settings -> Help.
 */
import React, { useState } from "react";
import { View, Text, TextInput, StyleSheet, Pressable, TouchableOpacity, KeyboardAvoidingView, Platform, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInRight, FadeOutLeft } from "react-native-reanimated";
import { FontFamily, FontSize, Radius, Shadows, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { preferences, type EnergyPeak } from "@/src/features/settings/preferences";
import { finishOnboarding } from "@/src/features/onboarding/state";
import { useFlowData } from "@/src/data/queries";
import { createTask } from "@/src/data/repo";
import { loadDemoData } from "@/src/data/demoSeed";
import { parseQuickAdd } from "@/src/lib/quickAdd";
import { dateKey, formatDayLabel } from "@/src/lib/dates";
import { LIMITS, validate } from "@/src/lib/validation";
import { haptic } from "@/src/lib/haptics";

const PEAKS: { value: EnergyPeak; label: string; hint: string; icon: React.ComponentProps<typeof Ionicons>["name"] }[] = [
  { value: "morning", label: "Morning", hint: "Sharpest before noon", icon: "sunny-outline" },
  { value: "afternoon", label: "Afternoon", hint: "Warm up, then go deep", icon: "partly-sunny-outline" },
  { value: "evening", label: "Evening", hint: "Best work after dark", icon: "moon-outline" },
];

const HINTS: { icon: React.ComponentProps<typeof Ionicons>["name"]; text: string }[] = [
  { icon: "add-circle-outline", text: "The + button captures anything in two seconds — dates and priorities included." },
  { icon: "swap-horizontal-outline", text: "Swipe a task right to finish or focus, left to push it to tomorrow." },
  { icon: "play-circle-outline", text: "Up next shows the one thing to do now. Tap Start focus and go." },
];

export default function OnboardingScreen() {
  const { Colors, styles } = useTheme(makeStyles);
  const { data } = useFlowData();
  const [step, setStep] = useState(0);
  const [peak, setPeak] = useState<EnergyPeak | null>(preferences.energyPeak());
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);

  function next() {
    haptic.tap();
    setStep((s) => s + 1);
  }

  function choosePeak(p: EnergyPeak) {
    haptic.select();
    setPeak(p);
    preferences.setEnergyPeak(p);
  }

  function addTask() {
    const parsed = parseQuickAdd(text);
    const title = validate.taskTitle(parsed.title);
    if (!title.ok) {
      setError(text.trim() ? title.error : "Type one thing you need to do.");
      haptic.warn();
      return;
    }
    const plannedFor = parsed.plannedFor === undefined ? dateKey(new Date()) : parsed.plannedFor;
    createTask({
      title: title.value,
      domain_id: data?.domains[0]?.id ?? null,
      quadrant: parsed.quadrant ?? "Q1",
      planned_for: plannedFor,
      planned_time: plannedFor ? parsed.time ?? null : null,
      estimate_minutes: parsed.estimateMinutes ?? null,
    });
    haptic.success();
    setAdded(`"${title.value}" is on ${plannedFor ? formatDayLabel(plannedFor) : "your Someday list"}.`);
    setStep(2);
  }

  function finish() {
    finishOnboarding(step + 1);
    haptic.success();
    router.replace("/(tabs)/dashboard");
  }

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <View style={styles.top}>
          <View style={styles.dots} accessibilityLabel={`Step ${step + 1} of 3`}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={[styles.dot, i === step && styles.dotActive, i < step && styles.dotDone]} />
            ))}
          </View>
          {step < 2 ? (
            <Pressable onPress={finish} hitSlop={12} accessibilityRole="button">
              <Text style={styles.skip}>Skip setup</Text>
            </Pressable>
          ) : null}
        </View>

        {step === 0 ? (
          <Animated.View key="s0" entering={FadeInRight} exiting={FadeOutLeft} style={styles.body}>
            <Image source={require("@/assets/logo.png")} style={styles.logo} accessible={false} />
            <Text style={styles.title} accessibilityRole="header">
              When do you think best?
            </Text>
            <Text style={styles.lead}>Flow protects those hours for your hardest work.</Text>
            <View style={styles.options}>
              {PEAKS.map((p) => {
                const active = peak === p.value;
                return (
                  <Pressable
                    key={p.value}
                    id={`onboarding-peak-${p.value}`}
                    style={[styles.option, active && styles.optionActive]}
                    onPress={() => choosePeak(p.value)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                  >
                    <Ionicons name={p.icon} size={24} color={active ? Colors.primaryText : Colors.textSecondary} />
                    <View style={styles.flex}>
                      <Text style={styles.optionLabel}>{p.label}</Text>
                      <Text style={styles.optionHint}>{p.hint}</Text>
                    </View>
                    {active ? <Ionicons name="checkmark-circle" size={22} color={Colors.primaryText} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </Animated.View>
        ) : step === 1 ? (
          <Animated.View key="s1" entering={FadeInRight} exiting={FadeOutLeft} style={styles.body}>
            <Text style={styles.title} accessibilityRole="header">
              What&apos;s one thing on your mind?
            </Text>
            <Text style={styles.lead}>Write it the way you&apos;d say it. Try &quot;Ship the release notes tomorrow 10am !1 45m&quot;.</Text>
            <TextInput
              id="onboarding-task"
              style={[styles.input, error ? styles.inputError : null]}
              value={text}
              onChangeText={(v) => {
                setText(v);
                if (error) setError(null);
              }}
              placeholder="Your first task"
              placeholderTextColor={Colors.textTertiary}
              autoFocus
              maxLength={LIMITS.title + 80}
              returnKeyType="done"
              onSubmitEditing={addTask}
              accessibilityLabel="Your first task"
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <TouchableOpacity
              style={styles.link}
              onPress={() => {
                loadDemoData();
                setAdded("A month of sample data is loaded so you can explore.");
                setStep(2);
              }}
              accessibilityRole="button"
            >
              <Ionicons name="sparkles-outline" size={16} color={Colors.primaryText} />
              <Text style={styles.linkText}>Just exploring? Load demo data instead</Text>
            </TouchableOpacity>
          </Animated.View>
        ) : (
          <Animated.View key="s2" entering={FadeInRight} style={styles.body}>
            <Text style={styles.title} accessibilityRole="header">
              You&apos;re in.
            </Text>
            {added ? <Text style={styles.lead}>{added}</Text> : null}
            <View style={styles.hints}>
              {HINTS.map((h) => (
                <View key={h.icon} style={styles.hint}>
                  <Ionicons name={h.icon} size={22} color={Colors.primaryText} />
                  <Text style={styles.hintText}>{h.text}</Text>
                </View>
              ))}
            </View>
          </Animated.View>
        )}

        <View style={styles.footer}>
          {step === 0 ? (
            <TouchableOpacity id="onboarding-next" style={styles.primary} onPress={next} accessibilityRole="button">
              <Text style={styles.primaryText}>{peak ? "Continue" : "Skip this"}</Text>
            </TouchableOpacity>
          ) : step === 1 ? (
            <View style={styles.row}>
              <TouchableOpacity style={styles.secondary} onPress={next} accessibilityRole="button">
                <Text style={styles.secondaryText}>Later</Text>
              </TouchableOpacity>
              <TouchableOpacity id="onboarding-add" style={[styles.primary, styles.flex]} onPress={addTask} accessibilityRole="button">
                <Text style={styles.primaryText}>Add it</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity id="onboarding-finish" style={styles.primary} onPress={finish} accessibilityRole="button">
              <Text style={styles.primaryText}>Open my day</Text>
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: Colors.background },
    flex: { flex: 1 },
    top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: Spacing.xl, paddingTop: Spacing.base, minHeight: 48 },
    dots: { flexDirection: "row", gap: Spacing.xs },
    dot: { width: 8, height: 8, borderRadius: Radius.full, backgroundColor: Colors.border },
    dotActive: { width: 24, backgroundColor: Colors.primary },
    dotDone: { backgroundColor: Colors.primaryLight },
    skip: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.textSecondary },
    body: { flex: 1, paddingHorizontal: Spacing.xl, paddingTop: Spacing.xxl, gap: Spacing.base },
    logo: { width: 64, height: 64, borderRadius: Radius.xl, marginBottom: Spacing.sm },
    title: { fontFamily: FontFamily.headingSemiBold, fontSize: FontSize.xxl, lineHeight: FontSize.xxl * 1.2, color: Colors.textPrimary, letterSpacing: -0.5 },
    lead: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.base, lineHeight: FontSize.base * 1.5, color: Colors.textSecondary },
    options: { gap: Spacing.sm, marginTop: Spacing.sm },
    option: {
      flexDirection: "row",
      alignItems: "center",
      gap: Spacing.md,
      minHeight: 64,
      paddingHorizontal: Spacing.base,
      borderRadius: Radius.xl,
      borderWidth: 1.5,
      borderColor: Colors.border,
      backgroundColor: Colors.surface,
    },
    optionActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryMuted },
    optionLabel: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textPrimary },
    optionHint: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, color: Colors.textSecondary },
    input: {
      minHeight: 56,
      borderRadius: Radius.xl,
      borderWidth: 1.5,
      borderColor: Colors.border,
      backgroundColor: Colors.surface,
      paddingHorizontal: Spacing.base,
      fontFamily: FontFamily.bodyMedium,
      fontSize: FontSize.md,
      color: Colors.textPrimary,
      ...Shadows.xs,
    },
    inputError: { borderColor: Colors.error },
    error: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.sm, color: Colors.error },
    link: { flexDirection: "row", alignItems: "center", gap: Spacing.xs, minHeight: 44 },
    linkText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.primaryText },
    hints: { gap: Spacing.base, marginTop: Spacing.sm },
    hint: { flexDirection: "row", gap: Spacing.md, alignItems: "flex-start", padding: Spacing.base, borderRadius: Radius.xl, backgroundColor: Colors.surface, ...Shadows.xs },
    hintText: { flex: 1, fontFamily: FontFamily.bodyMedium, fontSize: FontSize.base, lineHeight: FontSize.base * 1.45, color: Colors.textPrimary },
    footer: { paddingHorizontal: Spacing.xl, paddingVertical: Spacing.base },
    row: { flexDirection: "row", gap: Spacing.sm },
    primary: { minHeight: 56, borderRadius: Radius.xl, backgroundColor: Colors.primary, justifyContent: "center", alignItems: "center", ...Shadows.sm },
    primaryText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textOnPrimary },
    secondary: { minHeight: 56, paddingHorizontal: Spacing.xl, borderRadius: Radius.xl, borderWidth: 1.5, borderColor: Colors.border, justifyContent: "center" },
    secondaryText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textSecondary },
  });
