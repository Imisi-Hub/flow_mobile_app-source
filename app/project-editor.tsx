/**
 * project-editor.tsx
 * Modal for creating (no id) or editing (?id=) a project.
 * Due date: quick presets or any date from the native picker.
 * After creating, a sheet offers the obvious next step: add the first task,
 * open the project, or finish.
 */
import React, { useState } from "react";
import { View, Text, TextInput, StyleSheet, ScrollView, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FontFamily, FontSize, Radius, Spacing, Shadows, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { DOMAIN_META } from "@/src/constants/taxonomy";
import { ChipGroup, ChipOption } from "@/src/components/ChipGroup";
import { DateField } from "@/src/components/DateTimeField";
import { OptionSheet } from "@/src/components/Sheet";
import { ScreenLoader } from "@/src/components/ScreenLoader";
import { showToast } from "@/src/components/Toast";
import { useFlowStats } from "@/src/data/queries";
import { domainKeyResolver } from "@/src/data/model";
import { createProject, deleteProject, updateProject } from "@/src/data/repo";
import { addDays, dateKey, formatDayLabel } from "@/src/lib/dates";
import { LIMITS, validate } from "@/src/lib/validation";
import { haptic } from "@/src/lib/haptics";

type DueChoice = "none" | "friday" | "2weeks" | "month" | "date";
type NextStep = "task" | "open" | "done";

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
  const insets = useSafeAreaInsets();
  const today = stats.today;
  const domainOf = domainKeyResolver(stats.domains);

  const presets: Record<Exclude<DueChoice, "none" | "date">, string> = {
    friday: dateKey(addDays(today, ((5 - today.getDay() + 7) % 7) || 7)),
    "2weeks": dateKey(addDays(today, 14)),
    month: dateKey(new Date(today.getFullYear(), today.getMonth() + 1, 0)),
  };
  const presetFor = (day: string | undefined): DueChoice =>
    !day ? "none" : ((Object.keys(presets) as (keyof typeof presets)[]).find((k) => presets[k] === day) ?? "date");

  const [name, setName] = useState(existing?.name ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [domainId, setDomainId] = useState(existing?.domainId ?? stats.domains[0]?.id ?? "");
  const [due, setDue] = useState<DueChoice>(presetFor(existing?.dueDate));
  const [customDue, setCustomDue] = useState(existing?.dueDate ?? dateKey(addDays(today, 7)));
  const [createdId, setCreatedId] = useState<string | null>(null);

  const domainOptions: ChipOption<string>[] = stats.domains.map((d) => {
    const meta = DOMAIN_META[domainOf(d.id)];
    return { value: d.id, label: d.name, dot: meta.color, color: meta.color };
  });

  const dueOptions: ChipOption<DueChoice>[] = [
    { value: "none", label: "No date" },
    { value: "friday", label: "This Friday" },
    { value: "2weeks", label: "In 2 weeks" },
    { value: "month", label: "End of month" },
    { value: "date", label: due === "date" ? formatDayLabel(customDue, today) : "Pick a date" },
  ];

  const dueDate = due === "none" ? null : due === "date" ? customDue : presets[due];

  function handleSave() {
    const n = validate.projectName(name);
    if (!n.ok) {
      setNameError(n.error);
      haptic.warn();
      return;
    }
    const values = { name: n.value, domain_id: domainId || null, due_date: dueDate };
    haptic.success();
    if (existing) {
      updateProject(existing.id, values);
      showToast("Project saved");
      router.back();
    } else {
      setCreatedId(createProject(values));
    }
  }

  function afterCreate(step: NextStep) {
    const id = createdId;
    if (!id) return;
    showToast(`Project "${name.trim()}" created`);
    if (step === "task") router.replace({ pathname: "/task-editor", params: { projectId: id } });
    else if (step === "open") router.replace({ pathname: "/project/[id]", params: { id } });
    else router.back();
  }

  function handleArchive() {
    if (!existing) return;
    updateProject(existing.id, { status: "archived" });
    showToast({ message: "Project archived", icon: "archive-outline", action: { label: "Undo", onPress: () => updateProject(existing.id, { status: "active" }) } });
    router.dismissTo("/(tabs)/projects");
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
          showToast({ message: "Project deleted", icon: "trash-outline" });
          router.dismissTo("/(tabs)/projects");
        },
      },
    ]);
  }

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.nameWrap}>
          <TextInput
            id="project-name"
            style={[styles.nameInput, nameError ? styles.nameError : null]}
            value={name}
            onChangeText={(v) => {
              setName(v);
              if (nameError) setNameError(null);
            }}
            placeholder="Project name"
            placeholderTextColor={Colors.textTertiary}
            autoFocus={!existing}
            maxLength={LIMITS.projectName}
            returnKeyType="done"
            onSubmitEditing={handleSave}
            accessibilityLabel="Project name"
            accessibilityHint={nameError ?? undefined}
          />
          {nameError ? <Text style={styles.error}>{nameError}</Text> : null}
        </View>
        <ChipGroup label="Domain" options={domainOptions} value={domainId} onChange={setDomainId} />
        <ChipGroup label="Due" options={dueOptions} value={due} onChange={setDue} />
        {due === "date" ? (
          <DateField
            id="project-due"
            label="Due date"
            placeholder="Pick a date"
            value={customDue}
            minimumDate={today}
            onChange={setCustomDue}
          />
        ) : null}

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

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, Spacing.base) }]}>
        <TouchableOpacity id="project-save" style={styles.save} onPress={handleSave} accessibilityRole="button">
          <Text style={styles.saveText}>{existing ? "Save changes" : "Create project"}</Text>
        </TouchableOpacity>
      </View>

      <OptionSheet<NextStep>
        visible={!!createdId}
        title="Project created. What next?"
        options={[
          { value: "task", label: "Add the first task", description: "Start filling it in now", icon: "add-circle-outline" },
          { value: "open", label: "Open the project", description: "See its tasks and progress", icon: "folder-open-outline" },
          { value: "done", label: "Done for now", icon: "checkmark-outline" },
        ]}
        onSelect={afterCreate}
        onClose={(reason) => {
          setCreatedId(null);
          // dismissing the sheet counts as "done"
          if (reason === "dismiss") afterCreate("done");
        }}
      />
    </KeyboardAvoidingView>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: Colors.background },
    scroll: { padding: Spacing.xl, gap: Spacing.xl, paddingBottom: Spacing.xxxl },
    nameWrap: { gap: Spacing.xs },
    nameInput: {
      fontFamily: FontFamily.headingMedium,
      fontSize: FontSize.xl,
      color: Colors.textPrimary,
      minHeight: 56,
      borderBottomWidth: 1.5,
      borderBottomColor: Colors.border,
    },
    nameError: { borderBottomColor: Colors.error },
    error: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.sm, color: Colors.error },
    footer: {
      paddingHorizontal: Spacing.xl,
      paddingTop: Spacing.md,
      backgroundColor: Colors.background,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: Colors.border,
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
