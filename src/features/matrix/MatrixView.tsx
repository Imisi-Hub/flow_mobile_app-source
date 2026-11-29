/**
 * MatrixView.tsx
 * The Eisenhower Priority Matrix, built for phones: four swipeable tabs
 * (Do Now · Schedule · Delegate · Eliminate) instead of a cramped 2x2 grid.
 * Each task has a 1-tap "Move" to another quadrant. Scope: today's tasks or
 * every open task.
 */
import React, { useRef, useState } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { FontFamily, FontSize, Radius, Shadows, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { QUADRANT_META, type Quadrant } from "@/src/constants/taxonomy";
import { TaskRow } from "@/src/components/TaskRow";
import { OptionSheet } from "@/src/components/Sheet";
import { showToast } from "@/src/components/Toast";
import { sortTasks, type Task } from "@/src/data/model";
import { toggleTask } from "@/src/data/actions";
import { updateTask } from "@/src/data/repo";
import { haptic } from "@/src/lib/haptics";

const QUADRANTS: Quadrant[] = ["Q1", "Q2", "Q3", "Q4"];
const GUIDE: Record<Quadrant, string> = {
  Q1: "Urgent and important — do these first.",
  Q2: "Important, not urgent — protect time for these. This is where deep work lives.",
  Q3: "Urgent, not important — hand off or batch quickly.",
  Q4: "Neither — drop them or keep for a slow day.",
};

const editTask = (task: Task) => router.push({ pathname: "/task-editor", params: { id: task.id } });

export function MatrixView({ todayTasks, allOpen }: { todayTasks: Task[]; allOpen: Task[] }) {
  const { Colors, styles } = useTheme(makeStyles);
  const [scope, setScope] = useState<"today" | "all">("all");
  const [page, setPage] = useState(0);
  const [width, setWidth] = useState(0);
  const [moving, setMoving] = useState<Task | null>(null);
  const pager = useRef<ScrollView>(null);

  const source = scope === "today" ? todayTasks.filter((t) => !t.done) : allOpen;
  const byQuadrant = Object.fromEntries(QUADRANTS.map((q) => [q, sortTasks(source.filter((t) => t.quadrant === q))])) as Record<Quadrant, Task[]>;

  function goTo(i: number) {
    haptic.select();
    setPage(i);
    pager.current?.scrollTo({ x: i * width, animated: true });
  }

  function onScrollEnd(e: NativeSyntheticEvent<NativeScrollEvent>) {
    if (!width) return;
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== page) {
      haptic.select();
      setPage(i);
    }
  }

  function move(task: Task, to: Quadrant) {
    const from = task.quadrant;
    if (from === to) return;
    updateTask(task.id, { quadrant: to });
    haptic.success();
    showToast({
      message: `Moved to ${QUADRANT_META[to].label}`,
      icon: "swap-horizontal",
      action: { label: "Undo", onPress: () => updateTask(task.id, { quadrant: from }) },
    });
  }

  return (
    <View style={styles.root}>
      <View style={styles.scopeRow}>
        {(["all", "today"] as const).map((s) => (
          <Pressable
            key={s}
            style={[styles.scope, scope === s && styles.scopeActive]}
            onPress={() => {
              haptic.select();
              setScope(s);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: scope === s }}
          >
            <Text style={[styles.scopeText, scope === s && styles.scopeTextActive]}>{s === "all" ? "All open" : "Today"}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.tabs} accessibilityRole="tablist">
        {QUADRANTS.map((q, i) => {
          const meta = QUADRANT_META[q];
          const active = i === page;
          return (
            <Pressable
              key={q}
              id={`matrix-tab-${q}`}
              style={[styles.tab, active && { backgroundColor: meta.bg, borderColor: meta.color }]}
              onPress={() => goTo(i)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${meta.label}, ${byQuadrant[q].length} tasks`}
            >
              <Text style={[styles.tabCount, { color: meta.color }]}>{byQuadrant[q].length}</Text>
              <Text style={[styles.tabLabel, active && { color: meta.color }]} numberOfLines={1}>
                {meta.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 ? (
          <ScrollView
            ref={pager}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={onScrollEnd}
            nestedScrollEnabled
          >
            {QUADRANTS.map((q) => (
              <View key={q} style={[styles.page, { width }]}>
                <Text style={styles.guide}>{GUIDE[q]}</Text>
                <View style={styles.card}>
                  {byQuadrant[q].map((task, idx) => (
                    <View key={task.id} style={[styles.rowWrap, idx > 0 && styles.rowBorder]}>
                      <View style={styles.flex}>
                        <TaskRow task={task} onToggle={toggleTask} onEdit={editTask} swipe={false} />
                      </View>
                      <Pressable
                        style={styles.moveButton}
                        onPress={() => setMoving(task)}
                        hitSlop={6}
                        accessibilityRole="button"
                        accessibilityLabel={`Move ${task.title} to another quadrant`}
                      >
                        <Ionicons name="swap-horizontal" size={18} color={Colors.textSecondary} />
                      </Pressable>
                    </View>
                  ))}
                  {byQuadrant[q].length === 0 ? (
                    <View style={styles.empty}>
                      <Ionicons name="sparkles-outline" size={24} color={Colors.textTertiary} />
                      <Text style={styles.emptyText}>Nothing here.</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            ))}
          </ScrollView>
        ) : null}
      </View>

      <OptionSheet<Quadrant>
        visible={!!moving}
        title={moving ? `Move "${moving.title}"` : "Move"}
        selected={moving?.quadrant}
        options={QUADRANTS.map((q) => ({ value: q, label: QUADRANT_META[q].label, description: GUIDE[q] }))}
        onSelect={(q) => moving && move(moving, q)}
        onClose={() => setMoving(null)}
      />
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    root: { gap: Spacing.md },
    flex: { flex: 1 },
    scopeRow: { flexDirection: "row", gap: Spacing.sm },
    scope: {
      minHeight: 36,
      paddingHorizontal: Spacing.base,
      borderRadius: Radius.pill,
      borderWidth: 1.5,
      borderColor: Colors.border,
      justifyContent: "center",
    },
    scopeActive: { backgroundColor: Colors.primaryMuted, borderColor: Colors.primary },
    scopeText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.textSecondary },
    scopeTextActive: { color: Colors.primaryText },
    tabs: { flexDirection: "row", gap: Spacing.xs },
    tab: {
      flex: 1,
      alignItems: "center",
      gap: 2,
      paddingVertical: Spacing.sm,
      borderRadius: Radius.lg,
      borderWidth: 1.5,
      borderColor: Colors.border,
      backgroundColor: Colors.surface,
    },
    tabCount: { fontFamily: FontFamily.headingSemiBold, fontSize: FontSize.lg },
    tabLabel: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.xs, color: Colors.textTertiary },
    page: { gap: Spacing.sm },
    guide: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, lineHeight: FontSize.sm * 1.5, color: Colors.textSecondary },
    card: { backgroundColor: Colors.surface, borderRadius: Radius.xl, overflow: "hidden", ...Shadows.xs },
    rowWrap: { flexDirection: "row", alignItems: "center" },
    rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.divider },
    moveButton: { width: 48, minHeight: 64, justifyContent: "center", alignItems: "center" },
    empty: { alignItems: "center", gap: Spacing.xs, padding: Spacing.xl },
    emptyText: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, color: Colors.textTertiary },
  });
