/**
 * brain-dump.tsx
 * "Get it all out of your head": type or dictate (keyboard mic) a messy list,
 * Flow splits it into tasks with dates, times, priorities and estimates,
 * you untick anything that isn't a task, then add them all at once.
 */
import React, { useState } from "react";
import { View, Text, TextInput, StyleSheet, ScrollView, TouchableOpacity, Pressable, ActivityIndicator, KeyboardAvoidingView, Platform } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { FontFamily, FontSize, Radius, Shadows, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { QUADRANT_META } from "@/src/constants/taxonomy";
import { showToast } from "@/src/components/Toast";
import { useFlowData } from "@/src/data/queries";
import { createTask } from "@/src/data/repo";
import { organiseDump } from "@/src/features/ai/organise";
import type { DumpItem } from "@/src/lib/brainDump";
import { dateKey, formatDayLabel, pluralize } from "@/src/lib/dates";
import { ruleForPreset } from "@/src/lib/recurrence";
import { LIMITS, validate } from "@/src/lib/validation";
import { haptic } from "@/src/lib/haptics";

export default function BrainDumpScreen() {
  const { Colors, styles } = useTheme(makeStyles);
  const insets = useSafeAreaInsets();
  const { data } = useFlowData();
  const [text, setText] = useState("");
  const [items, setItems] = useState<DumpItem[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function organise() {
    if (!text.trim()) {
      setError("Write or dictate a few things first.");
      haptic.warn();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await organiseDump(text);
      setItems(result.items);
      setNote(result.note ?? (result.source === "ai" ? "Organised with AI" : null));
      haptic.success();
    } finally {
      setBusy(false);
    }
  }

  function addAll() {
    const chosen = (items ?? []).filter((i) => i.include);
    let added = 0;
    for (const item of chosen) {
      const title = validate.taskTitle(item.title);
      if (!title.ok) continue;
      const plannedFor = item.plannedFor === undefined ? dateKey(new Date()) : item.plannedFor;
      const recurrence =
        !item.repeat || !plannedFor
          ? null
          : typeof item.repeat === "object"
          ? `FREQ=WEEKLY;BYDAY=${item.repeat.weekday}`
          : ruleForPreset(item.repeat, plannedFor);
      const domain = data?.domains.find((d) => d.name.toLowerCase() === item.tag?.toLowerCase());
      createTask({
        title: title.value,
        domain_id: domain?.id ?? data?.domains[0]?.id ?? null,
        checklist: (item.subtasks ?? []).slice(0, 10).map((s, n) => ({ id: `${Date.now()}-${n}`, title: s.slice(0, 200), done: false })),
        quadrant: item.quadrant ?? "Q2",
        planned_for: plannedFor,
        planned_time: plannedFor ? item.time ?? null : null,
        estimate_minutes: item.estimateMinutes ?? null,
        recurrence,
      });
      added++;
    }
    haptic.success();
    showToast(`${pluralize(added, "task")} added`);
    router.back();
  }

  const included = items?.filter((i) => i.include).length ?? 0;

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {!items ? (
          <>
            <Text style={styles.lead}>
              Get everything out of your head. One thought per line or separated by commas — dates, times and
              priorities are picked up automatically.
            </Text>
            <TextInput
              id="dump-input"
              style={[styles.input, error ? styles.inputError : null]}
              value={text}
              onChangeText={(v) => {
                setText(v);
                if (error) setError(null);
              }}
              placeholder={"fix stripe webhook before 2pm\nreview Alex's PR\nbuy groceries\nprep Friday deck !1 1h"}
              placeholderTextColor={Colors.textTertiary}
              multiline
              autoFocus
              maxLength={LIMITS.brainDump}
              accessibilityLabel="Brain dump"
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <View style={styles.tipRow}>
              <Ionicons name="mic-outline" size={16} color={Colors.textTertiary} />
              <Text style={styles.tip}>Tip: tap the microphone on your keyboard to speak instead of typing.</Text>
            </View>
          </>
        ) : (
          <>
            <Text style={styles.lead}>
              {items.length ? `Found ${pluralize(items.length, "task")}. Untick anything you don't want.` : "Nothing to add."}
            </Text>
            {note ? <Text style={styles.note}>{note}</Text> : null}
            <View style={styles.list}>
              {items.map((item) => {
                const q = QUADRANT_META[item.quadrant ?? "Q2"];
                const when =
                  item.plannedFor === null ? "Someday" : item.plannedFor ? formatDayLabel(item.plannedFor) : "Today";
                return (
                  <Pressable
                    key={item.id}
                    style={styles.item}
                    onPress={() => {
                      haptic.select();
                      setItems((all) => all!.map((x) => (x.id === item.id ? { ...x, include: !x.include } : x)));
                    }}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: item.include }}
                    accessibilityLabel={`${item.title}, ${when}, ${q.label}`}
                  >
                    <Ionicons
                      name={item.include ? "checkbox" : "square-outline"}
                      size={22}
                      color={item.include ? Colors.primary : Colors.textTertiary}
                    />
                    <View style={styles.itemBody}>
                      <Text style={[styles.itemTitle, !item.include && styles.itemOff]}>{item.title || "(empty)"}</Text>
                      <Text style={styles.itemMeta}>
                        <Text style={{ color: q.color }}>{q.label}</Text>
                        {` · ${when}`}
                        {item.time ? ` ${item.time}` : ""}
                        {item.estimateMinutes ? ` · ${item.estimateMinutes}m` : ""}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <TouchableOpacity style={styles.back} onPress={() => setItems(null)} accessibilityRole="button">
              <Ionicons name="create-outline" size={16} color={Colors.primaryText} />
              <Text style={styles.backText}>Edit the dump</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, Spacing.base) }]}>
        {!items ? (
          <TouchableOpacity id="dump-organise" style={styles.primary} onPress={organise} disabled={busy} accessibilityRole="button">
            {busy ? (
              <ActivityIndicator color={Colors.textOnPrimary} />
            ) : (
              <>
                <Ionicons name="sparkles" size={18} color={Colors.textOnPrimary} />
                <Text style={styles.primaryText}>Organise</Text>
              </>
            )}
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            id="dump-add"
            style={[styles.primary, included === 0 && styles.disabled]}
            onPress={addAll}
            disabled={included === 0}
            accessibilityRole="button"
          >
            <Text style={styles.primaryText}>Add {pluralize(included, "task")}</Text>
          </TouchableOpacity>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: Colors.background },
    scroll: { padding: Spacing.xl, gap: Spacing.base },
    lead: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.base, lineHeight: FontSize.base * 1.5, color: Colors.textSecondary },
    note: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.primaryText },
    input: {
      minHeight: 220,
      borderRadius: Radius.xl,
      borderWidth: 1.5,
      borderColor: Colors.border,
      backgroundColor: Colors.surface,
      padding: Spacing.base,
      textAlignVertical: "top",
      fontFamily: FontFamily.bodyRegular,
      fontSize: FontSize.base,
      lineHeight: FontSize.base * 1.5,
      color: Colors.textPrimary,
    },
    inputError: { borderColor: Colors.error },
    error: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.sm, color: Colors.error },
    tipRow: { flexDirection: "row", gap: Spacing.xs, alignItems: "flex-start" },
    tip: { flex: 1, fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, color: Colors.textTertiary },
    list: { backgroundColor: Colors.surface, borderRadius: Radius.xl, overflow: "hidden", ...Shadows.xs },
    item: {
      flexDirection: "row",
      gap: Spacing.md,
      alignItems: "center",
      padding: Spacing.base,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: Colors.divider,
    },
    itemBody: { flex: 1, gap: 2 },
    itemTitle: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.base, color: Colors.textPrimary },
    itemOff: { color: Colors.textTertiary, textDecorationLine: "line-through" },
    itemMeta: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.xs, color: Colors.textTertiary },
    back: { flexDirection: "row", gap: Spacing.xs, alignItems: "center", minHeight: 44 },
    backText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.primaryText },
    footer: {
      paddingHorizontal: Spacing.xl,
      paddingTop: Spacing.md,
      backgroundColor: Colors.background,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: Colors.border,
    },
    primary: {
      flexDirection: "row",
      gap: Spacing.sm,
      minHeight: 52,
      borderRadius: Radius.xl,
      backgroundColor: Colors.primary,
      justifyContent: "center",
      alignItems: "center",
      ...Shadows.sm,
    },
    disabled: { opacity: 0.5 },
    primaryText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textOnPrimary },
  });
