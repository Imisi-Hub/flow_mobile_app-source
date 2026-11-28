/**
 * QuickCapture.tsx
 * Two-second capture from the thumb zone. A floating "+" opens a sheet with a
 * single line that understands natural language (see lib/quickAdd), shows
 * what it recognised as chips, and adds the task on Enter.
 *
 *   <QuickCaptureProvider> at the root, <CaptureButton /> on a screen,
 *   useQuickCapture().open() from anywhere (e.g. the empty state).
 */
import React, { createContext, useContext, useMemo, useRef, useState } from "react";
import { View, Text, TextInput, StyleSheet, Pressable, TouchableOpacity } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { Animation, FontFamily, FontSize, Radius, Shadows, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { Sheet } from "@/src/components/Sheet";
import { showToast } from "@/src/components/Toast";
import { TAB_BAR_BASE_HEIGHT } from "@/src/hooks/useTabBarHeight";
import { useFlowData } from "@/src/data/queries";
import { createTask } from "@/src/data/repo";
import { parseQuickAdd } from "@/src/lib/quickAdd";
import { ruleForPreset } from "@/src/lib/recurrence";
import { dateKey, formatDayLabel } from "@/src/lib/dates";
import { LIMITS, validate } from "@/src/lib/validation";
import { haptic } from "@/src/lib/haptics";

type Ctx = { open: (opts?: { projectId?: string }) => void };
const CaptureContext = createContext<Ctx | null>(null);

export function useQuickCapture(): Ctx {
  const ctx = useContext(CaptureContext);
  if (!ctx) throw new Error("useQuickCapture must be used inside <QuickCaptureProvider>");
  return ctx;
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

export function QuickCaptureProvider({ children }: { children: React.ReactNode }) {
  const { Colors, styles } = useTheme(makeStyles);
  const { data } = useFlowData();
  const [visible, setVisible] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lastAdded, setLastAdded] = useState<string | null>(null);
  const inputRef = useRef<TextInput>(null);

  const ctx = useMemo<Ctx>(() => ({ open: () => setVisible(true) }), []);
  const parsed = useMemo(() => parseQuickAdd(text), [text]);

  // #tag -> domain name, else a project whose name starts with it
  const tagMatch = useMemo(() => {
    if (!parsed.tag || !data) return null;
    const t = norm(parsed.tag);
    const domain = data.domains.find((d) => norm(d.name) === t);
    if (domain) return { domainId: domain.id, projectId: null as string | null, label: domain.name };
    const project = data.projects.find((p) => p.status === "active" && norm(p.name).startsWith(t));
    if (project) return { domainId: project.domainId, projectId: project.id, label: project.name };
    return null;
  }, [parsed.tag, data]);

  function close() {
    setVisible(false);
    setText("");
    setError(null);
    setLastAdded(null);
  }

  function add(keepOpen: boolean) {
    const title = validate.taskTitle(parsed.title);
    if (!title.ok) {
      setError(parsed.title ? title.error : "Type what you need to do.");
      haptic.warn();
      return;
    }
    const plannedFor = parsed.plannedFor === undefined ? dateKey(new Date()) : parsed.plannedFor;
    const repeat = parsed.repeat;
    const recurrence =
      !repeat || !plannedFor
        ? null
        : typeof repeat === "object"
        ? `FREQ=WEEKLY;BYDAY=${repeat.weekday}`
        : ruleForPreset(repeat, plannedFor);
    createTask({
      title: title.value,
      domain_id: tagMatch?.domainId ?? data?.domains[0]?.id ?? null,
      project_id: tagMatch?.projectId ?? null,
      quadrant: parsed.quadrant ?? "Q2",
      planned_for: plannedFor,
      planned_time: plannedFor ? parsed.time ?? null : null,
      estimate_minutes: parsed.estimateMinutes ?? null,
      recurrence,
    });
    haptic.success();
    const where = plannedFor ? formatDayLabel(plannedFor) : "Someday";
    showToast(`Added to ${where}`);
    setLastAdded(`"${title.value}" added to ${where}`);
    setText("");
    setError(null);
    if (keepOpen) inputRef.current?.focus();
    else close();
  }

  const chips = [...parsed.chips.filter((c) => !c.startsWith("#")), ...(parsed.tag ? [tagMatch ? tagMatch.label : `#${parsed.tag} (no match)`] : [])];

  return (
    <CaptureContext.Provider value={ctx}>
      {children}
      <Sheet visible={visible} onClose={close} title="Capture a task">
        <View style={styles.inputRow}>
          <TextInput
            ref={inputRef}
            id="capture-input"
            style={[styles.input, error ? styles.inputError : null]}
            value={text}
            onChangeText={(v) => {
              setText(v);
              if (error) setError(null);
            }}
            placeholder="e.g. Email Sam tomorrow 9am #work !1 30m"
            placeholderTextColor={Colors.textTertiary}
            autoFocus
            maxLength={LIMITS.title + 80}
            returnKeyType="done"
            blurOnSubmit={false}
            onSubmitEditing={() => add(true)}
            accessibilityLabel="New task. Dates, #tags, !1 to !4 priority and durations are understood."
          />
          <TouchableOpacity style={styles.add} onPress={() => add(false)} accessibilityRole="button" accessibilityLabel="Add task">
            <Ionicons name="arrow-up" size={22} color={Colors.textOnPrimary} />
          </TouchableOpacity>
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {lastAdded && !text ? (
          <View style={styles.added} accessibilityLiveRegion="polite">
            <Ionicons name="checkmark-circle" size={16} color={Colors.success} />
            <Text style={styles.addedText} numberOfLines={1}>
              {lastAdded}
            </Text>
          </View>
        ) : null}
        {chips.length ? (
          <View style={styles.chips} accessibilityLabel={`Recognised: ${chips.join(", ")}`}>
            {chips.map((c) => (
              <View key={c} style={styles.chip}>
                <Text style={styles.chipText}>{c}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.hint}>
            Dates and times, #domain or #project, !1–!4 priority, 30m or 1h, &quot;every weekday&quot;. Tip: tap your
            keyboard&apos;s mic to dictate.
          </Text>
        )}
        <View style={styles.links}>
          <Pressable
            style={styles.link}
            onPress={() => {
              close();
              router.push({ pathname: "/task-editor", params: { day: "today" } });
            }}
            accessibilityRole="button"
          >
            <Ionicons name="options-outline" size={16} color={Colors.primaryText} />
            <Text style={styles.linkText}>All options</Text>
          </Pressable>
          <Pressable
            style={styles.link}
            onPress={() => {
              close();
              router.push("/brain-dump");
            }}
            accessibilityRole="button"
          >
            <Ionicons name="sparkles-outline" size={16} color={Colors.primaryText} />
            <Text style={styles.linkText}>Brain dump many</Text>
          </Pressable>
        </View>
      </Sheet>
    </CaptureContext.Provider>
  );
}

/** Floating capture button, bottom-right above the tab bar (thumb zone). */
export function CaptureButton() {
  const { Colors, styles } = useTheme(makeStyles);
  const insets = useSafeAreaInsets();
  const capture = useQuickCapture();
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={[styles.fabWrap, { bottom: insets.bottom + TAB_BAR_BASE_HEIGHT + Spacing.base }, anim]}>
      <Pressable
        id="capture-fab"
        style={styles.fab}
        onPressIn={() => scale.set(withSpring(0.92, Animation.spring.press))}
        onPressOut={() => scale.set(withSpring(1, Animation.spring.press))}
        onPress={() => {
          haptic.tap();
          capture.open();
        }}
        accessibilityRole="button"
        accessibilityLabel="Capture a task"
      >
        <Ionicons name="add" size={28} color={Colors.textOnPrimary} />
      </Pressable>
    </Animated.View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    inputRow: { flexDirection: "row", gap: Spacing.sm, alignItems: "center" },
    input: {
      flex: 1,
      minHeight: 52,
      borderRadius: Radius.lg,
      borderWidth: 1.5,
      borderColor: Colors.border,
      backgroundColor: Colors.background,
      paddingHorizontal: Spacing.base,
      fontFamily: FontFamily.bodyMedium,
      fontSize: FontSize.base,
      color: Colors.textPrimary,
    },
    inputError: { borderColor: Colors.error },
    add: { width: 52, height: 52, borderRadius: Radius.full, backgroundColor: Colors.primary, justifyContent: "center", alignItems: "center" },
    error: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.sm, color: Colors.error },
    added: { flexDirection: "row", alignItems: "center", gap: Spacing.xs },
    addedText: { flex: 1, fontFamily: FontFamily.bodyMedium, fontSize: FontSize.sm, color: Colors.success },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.xs },
    chip: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs, borderRadius: Radius.pill, backgroundColor: Colors.primaryMuted },
    chipText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.primaryText },
    hint: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, lineHeight: FontSize.sm * 1.5, color: Colors.textTertiary },
    links: { flexDirection: "row", gap: Spacing.xl },
    link: { flexDirection: "row", alignItems: "center", gap: Spacing.xs, minHeight: 44 },
    linkText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.primaryText },
    fabWrap: { position: "absolute", right: Spacing.xl },
    fab: {
      width: 60,
      height: 60,
      borderRadius: Radius.full,
      backgroundColor: Colors.primary,
      justifyContent: "center",
      alignItems: "center",
      ...Shadows.lg,
    },
  });
