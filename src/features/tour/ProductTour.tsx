/**
 * ProductTour.tsx
 * Step-by-step walkthrough. Each step navigates to the real screen it talks
 * about, and a card at the bottom explains what to try there.
 *
 *   - Starts automatically on first launch, and again for returning users
 *     whenever TOUR_VERSION is bumped (e.g. after shipping new features).
 *   - Can be replayed any time: Settings → Help → Take the tour.
 *   - Completion is stored on the device (kv), so it never nags twice.
 */
import React, { createContext, useCallback, useContext, useState } from "react";
import { Modal, View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { showToast } from "@/src/components/Toast";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { FontFamily, FontSize, Radius, Spacing, Shadows, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { getKv, setKv } from "@/src/lib/sqlite";
import { TAB_BAR_BASE_HEIGHT } from "@/src/hooks/useTabBarHeight";
import { hasAnyTasks, loadDemoData } from "@/src/data/demoSeed";

/** Bump to show the tour again to existing users after a meaningful update. */
export const TOUR_VERSION = "1";
const KV_KEY = "tour.completedVersion";

type Step = {
  route: Href;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  title: string;
  body: string;
  tryIt?: string;
};

const STEPS: Step[] = [
  {
    route: "/(tabs)/dashboard",
    icon: "sparkles-outline",
    title: "Welcome to Flow",
    body: "Your calm space for deep work. This quick tour shows you around — it takes about a minute.",
  },
  {
    route: "/(tabs)/dashboard",
    icon: "today-outline",
    title: "Today",
    body: "Everything planned for today, grouped by Work, Personal and Family. Unfinished tasks roll over to tomorrow.",
    tryIt: "Tap a task's circle to complete it. Long-press a task to edit or delete it.",
  },
  {
    route: "/(tabs)/dashboard",
    icon: "add-circle-outline",
    title: "Add tasks in seconds",
    body: "Use “Add a task to today” at the top. Give each task a priority: Do Now, Schedule, Delegate or Eliminate.",
    tryIt: "The coloured tag on each task shows its priority.",
  },
  {
    route: "/(tabs)/projects",
    icon: "folder-open-outline",
    title: "Projects",
    body: "Group related tasks into projects with due dates. Progress fills in as you finish tasks, and overdue projects turn red.",
    tryIt: "Tap + to create a project, or tap a project card to edit it.",
  },
  {
    route: "/(tabs)/focus",
    icon: "timer-outline",
    title: "Focus sessions",
    body: "Pick 25, 45 or 90 minutes and press play. The timer keeps accurate time even if you leave the app.",
    tryIt: "Every session you finish counts toward your streak and Insights.",
  },
  {
    route: "/(tabs)/insights",
    icon: "bar-chart-outline",
    title: "Insights",
    body: "Your streak, XP, weekly rhythm, activity heatmap and work-style archetype — all calculated from what you actually do.",
  },
  {
    route: "/(tabs)/dashboard",
    icon: "cloud-done-outline",
    title: "Works offline, syncs when you’re ready",
    body: "Flow works without an account. Sign in from Settings (tap your avatar, top right) to back up and use Flow on other devices.",
    tryIt: "New here? Load a month of demo data to explore everything right away.",
  },
];

type TourContextValue = { start: () => void; active: boolean };
const TourContext = createContext<TourContextValue | null>(null);

function shouldAutoStart(): boolean {
  return getKv(KV_KEY) !== TOUR_VERSION;
}

export function TourProvider({ children }: { children: React.ReactNode }) {
  const { Colors, styles } = useTheme(makeStyles);
  const [step, setStep] = useState<number | null>(() => (shouldAutoStart() ? 0 : null));
  const insets = useSafeAreaInsets();

  const goTo = useCallback((index: number) => {
    setStep(index);
    router.navigate(STEPS[index].route);
  }, []);

  const finish = useCallback(() => {
    setKv(KV_KEY, TOUR_VERSION);
    setStep(null);
    router.navigate("/(tabs)/dashboard");
  }, []);

  const start = useCallback(() => goTo(0), [goTo]);

  const current = step === null ? null : STEPS[step];
  const isLast = step === STEPS.length - 1;
  const showDemoButton = isLast && !hasAnyTasks();

  return (
    <TourContext.Provider value={{ start, active: step !== null }}>
      {children}
      <Modal
        visible={current !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={finish}
      >
        {current && step !== null ? (
          <View style={styles.backdrop}>
            <View
              style={[styles.card, { marginBottom: TAB_BAR_BASE_HEIGHT + insets.bottom + Spacing.base }]}
              accessibilityViewIsModal
              accessibilityLiveRegion="polite"
            >
              <View style={styles.headerRow}>
                <View style={styles.iconWrap}>
                  <Ionicons name={current.icon} size={22} color={Colors.primaryText} />
                </View>
                <Text style={styles.counter}>
                  {step + 1} of {STEPS.length}
                </Text>
                <TouchableOpacity
                  id="tour-skip"
                  onPress={finish}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  accessibilityRole="button"
                  accessibilityLabel="Skip tour"
                >
                  <Text style={styles.skip}>Skip</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.title} accessibilityRole="header">{current.title}</Text>
              <Text style={styles.body}>{current.body}</Text>
              {current.tryIt ? (
                <View style={styles.tryRow}>
                  <Ionicons name="hand-left-outline" size={16} color={Colors.primaryText} />
                  <Text style={styles.tryText}>{current.tryIt}</Text>
                </View>
              ) : null}

              {/* Progress dots */}
              <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                {STEPS.map((_, i) => (
                  <View key={i} style={[styles.dot, i === step && styles.dotActive]} />
                ))}
              </View>

              <View style={styles.buttons}>
                {step > 0 ? (
                  <TouchableOpacity
                    id="tour-back"
                    style={styles.secondary}
                    onPress={() => goTo(step - 1)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.secondaryText}>Back</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.spacer} />
                )}
                {showDemoButton ? (
                  <TouchableOpacity
                    id="tour-demo"
                    style={styles.secondary}
                    onPress={() => {
                      loadDemoData();
                      finish();
                      showToast("Demo data loaded · explore Today, Projects and Insights");
                    }}
                    accessibilityRole="button"
                  >
                    <Text style={styles.secondaryText}>Load demo</Text>
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity
                  id="tour-next"
                  style={styles.primary}
                  onPress={() => (isLast ? finish() : goTo(step + 1))}
                  accessibilityRole="button"
                >
                  <Text style={styles.primaryText}>
                    {step === 0 ? "Show me" : isLast ? "Get started" : "Next"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : null}
      </Modal>
    </TourContext.Provider>
  );
}

export function useTour(): TourContextValue {
  const ctx = useContext(TourContext);
  if (!ctx) throw new Error("useTour must be used inside <TourProvider>");
  return ctx;
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: Colors.overlay,
    paddingHorizontal: Spacing.base,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xxl,
    padding: Spacing.xl,
    gap: Spacing.md,
    ...Shadows.lg,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: Radius.lg,
    backgroundColor: Colors.primaryMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  counter: {
    flex: 1,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.xs,
    letterSpacing: 1,
    color: Colors.textTertiary,
  },
  skip: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  title: {
    fontFamily: FontFamily.headingSemiBold,
    fontSize: FontSize.lg,
    color: Colors.textPrimary,
  },
  body: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.base,
    lineHeight: FontSize.base * 1.5,
    color: Colors.textSecondary,
  },
  tryRow: {
    flexDirection: "row",
    gap: Spacing.sm,
    backgroundColor: Colors.primaryMuted,
    borderRadius: Radius.lg,
    padding: Spacing.md,
  },
  tryText: {
    flex: 1,
    fontFamily: FontFamily.bodyMedium,
    fontSize: FontSize.sm,
    lineHeight: FontSize.sm * 1.5,
    color: Colors.textPrimary,
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: Spacing.xs,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.border,
  },
  dotActive: {
    width: 18,
    backgroundColor: Colors.primary,
  },
  buttons: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  spacer: { flex: 1 },
  secondary: {
    flex: 1,
    minHeight: 48,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    borderColor: Colors.border,
    justifyContent: "center",
    alignItems: "center",
  },
  secondaryText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  primary: {
    flex: 1.4,
    minHeight: 48,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  primaryText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.base,
    color: Colors.textOnPrimary,
  },
});
