/**
 * project-editor.tsx
 * Modal for creating (no id) or editing (?id=) a project.
 * Due dates are picked from quick presets -- no free-form date typing.
 */
import React, { useState } from "react";
import { View, Text, TextInput, StyleSheet, ScrollView, TouchableOpacity, Alert } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { FontFamily, FontSize, Radius, Spacing, Shadows, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { DOMAIN_META } from "@/src/constants/taxonomy";
import { ChipGroup, ChipOption } from "@/src/components/ChipGroup";
import { ScreenLoader } from "@/src/components/ScreenLoader";
import { useFlowStats } from "@/src/data/queries";
import { domainKeyResolver } from "@/src/data/model";
import { createProject, deleteProject, updateProject } from "@/src/data/repo";
import { addDays, dateKey, formatDueDate, parseDay } from "@/src/lib/dates";

type DueChoice = "none" | "friday" | "2weeks" | "month" | "keep";

export default function ProjectEditorScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const stats = useFlowStats();
  if (!stats) return <ScreenLoader />;
  const existing = params.id ? stats.projects.find((p) => p.id === params.id) : undefined;
  return <ProjectForm key={existing?.id ?? "new"} stats={stats} existing={existing} />;
}

type Stats = NonNullable<ReturnType<typeof useFlowStats>>;

function ProjectForm({ stats, existing }: { stats: Stats; existing?: Stats["projects"][number] }) {
  const { Colors, styles } = useTheme(makeStyles);
  const today = stats.today;
  const domainOf = domainKeyResolver(stats.domains);

  const presets: Record<Exclude<DueChoice, "none" | "keep">, Date> = {
    friday: addDays(today, ((5 - today.getDay() + 7) % 7) || 7),
    "2weeks": addDays(today, 14),
    month: new Date(today.getFullYear(), today.getMonth() + 1, 0),
  };

  const [name, setName] = useState(existing?.name ?? "");
  const [domainId, setDomainId] = useState(existing?.domainId ?? stats.domains[0]?.id ?? "");
  const [due, setDue] = useState<DueChoice>(existing?.dueDate ? "keep" : "none");

  const domainOptions: ChipOption<string>[] = stats.domains.map((d) => {
    const meta = DOMAIN_META[domainOf(d.id)];
    return { value: d.id, label: d.name, dot: meta.color, color: meta.color };
  });

  const dueOptions: ChipOption<DueChoice>[] = [
    { value: "none", label: "No date" },
    ...(existing?.dueDate
      ? [{ value: "keep" as const, label: formatDueDate(parseDay(existing.dueDate), today).label }]
      : []),
    { value: "friday", label: "This Friday" },
    { value: "2weeks", label: "In 2 weeks" },
    { value: "month", label: "End of month" },
  ];

  function dueDate(): string | null {
    if (due === "none") return null;
    if (due === "keep") return existing?.dueDate ?? null;
    return dateKey(presets[due]);
  }

  function handleSave() {
    if (!name.trim()) {
      Alert.alert("Name your project", "Give it a short, recognisable name.");
      return;
    }
    const values = { name, domain_id: domainId || null, due_date: dueDate() };
    if (existing) updateProject(existing.id, values);
    else createProject(values);
    router.back();
  }

  function handleArchive() {
    if (!existing) return;
    updateProject(existing.id, { status: "archived" });
    router.back();
  }

  function handleDelete() {
    if (!existing) return;
    Alert.alert("Delete project?", "Its tasks are kept and simply lose the project label.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          deleteProject(existing.id);
          router.back();
        },
      },
    ]);
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <TextInput
        id="project-name"
        style={styles.nameInput}
        value={name}
        onChangeText={setName}
        placeholder="Project name"
        placeholderTextColor={Colors.textDisabled}
        autoFocus={!existing}
        maxLength={120}
        accessibilityLabel="Project name"
      />
      <ChipGroup label="Domain" options={domainOptions} value={domainId} onChange={setDomainId} />
      <ChipGroup label="Due" options={dueOptions} value={due} onChange={setDue} />

      <TouchableOpacity id="project-save" style={styles.save} onPress={handleSave} accessibilityRole="button">
        <Text style={styles.saveText}>{existing ? "Save changes" : "Create project"}</Text>
      </TouchableOpacity>

      {existing && (
        <View style={styles.secondaryRow}>
          <TouchableOpacity id="project-archive" style={styles.secondary} onPress={handleArchive} accessibilityRole="button">
            <Text style={styles.archiveText}>Archive</Text>
          </TouchableOpacity>
          <TouchableOpacity id="project-delete" style={styles.secondary} onPress={handleDelete} accessibilityRole="button">
            <Text style={styles.deleteText}>Delete</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: Spacing.xl, gap: Spacing.xl },
  nameInput: {
    fontFamily: FontFamily.headingMedium,
    fontSize: FontSize.xl,
    color: Colors.textPrimary,
    minHeight: 56,
    borderBottomWidth: 1.5,
    borderBottomColor: Colors.border,
  },
  save: {
    minHeight: 52,
    borderRadius: Radius.xl,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
    ...Shadows.sm,
  },
  saveText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textOnPrimary },
  secondaryRow: { flexDirection: "row", justifyContent: "center", gap: Spacing.xl },
  secondary: { minHeight: 48, justifyContent: "center", paddingHorizontal: Spacing.base },
  archiveText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.textSecondary },
  deleteText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.sm, color: Colors.error },
});
