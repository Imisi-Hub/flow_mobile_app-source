/**
 * DateTimeField.tsx
 * Native date and time pickers behind a tappable field -- no typing dates or
 * times by hand. Android opens the system dialog; iOS shows the picker in a
 * bottom sheet. Values use the app's storage formats:
 *   DateField -> "YYYY-MM-DD" | null      TimeField -> "HH:MM" (24h) | null
 */
import React, { useState } from "react";
import { View, Text, StyleSheet, Pressable, Platform } from "react-native";
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { FontFamily, FontSize, Radius, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { Sheet } from "./Sheet";
import { dateKey, formatShortDate, parseDay } from "@/src/lib/dates";
import { haptic } from "@/src/lib/haptics";

type BaseProps = {
  id: string;
  label: string;
  placeholder: string;
  onClear?: () => void;
  error?: string;
};

export function DateField({
  value,
  onChange,
  minimumDate,
  ...base
}: BaseProps & { value: string | null; onChange: (day: string) => void; minimumDate?: Date }) {
  const current = value ? parseDay(value) : (minimumDate ?? new Date());
  return (
    <PickerField
      {...base}
      icon="calendar-outline"
      display={value ? formatDayLabel(value) : null}
      mode="date"
      current={current}
      minimumDate={minimumDate}
      onPick={(d) => onChange(dateKey(d))}
    />
  );
}

export function TimeField({
  value,
  onChange,
  ...base
}: BaseProps & { value: string | null; onChange: (time: string) => void }) {
  const current = new Date();
  if (value) {
    const [h, m] = value.split(":").map(Number);
    current.setHours(h, m, 0, 0);
  } else {
    // next round half hour
    current.setMinutes(current.getMinutes() < 30 ? 30 : 60, 0, 0);
  }
  return (
    <PickerField
      {...base}
      icon="time-outline"
      display={value}
      mode="time"
      current={current}
      onPick={(d) => onChange(`${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`)}
    />
  );
}

/** "Today", "Tomorrow", "Fri 4 Dec" */
export function formatDayLabel(day: string, today = new Date()): string {
  const d = parseDay(day);
  const t = dateKey(today);
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  if (day === t) return "Today";
  if (day === dateKey(tomorrow)) return "Tomorrow";
  return `${d.toLocaleDateString("en-GB", { weekday: "short" })} ${formatShortDate(d, today)}`;
}

function PickerField({
  id,
  label,
  placeholder,
  onClear,
  error,
  icon,
  display,
  mode,
  current,
  minimumDate,
  onPick,
}: BaseProps & {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  display: string | null;
  mode: "date" | "time";
  current: Date;
  minimumDate?: Date;
  onPick: (d: Date) => void;
}) {
  const { Colors, scheme, styles } = useTheme(makeStyles);
  const [iosOpen, setIosOpen] = useState(false);
  const [draft, setDraft] = useState(current);

  function open() {
    haptic.select();
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: current,
        mode,
        is24Hour: true,
        minimumDate,
        onChange: (e: DateTimePickerEvent, d?: Date) => {
          if (e.type === "set" && d) onPick(d);
        },
      });
    } else {
      setDraft(current);
      setIosOpen(true);
    }
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label.toUpperCase()}</Text>
      <View style={[styles.box, error ? styles.boxError : null]}>
        <Pressable
          id={id}
          style={styles.press}
          onPress={open}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${display ?? placeholder}. Double tap to change.`}
        >
          <Ionicons name={icon} size={18} color={display ? Colors.primaryText : Colors.textTertiary} />
          <Text style={[styles.value, !display && styles.placeholder]}>{display ?? placeholder}</Text>
        </Pressable>
        {display && onClear ? (
          <Pressable
            onPress={onClear}
            hitSlop={10}
            style={styles.clear}
            accessibilityRole="button"
            accessibilityLabel={`Clear ${label.toLowerCase()}`}
          >
            <Ionicons name="close-circle" size={20} color={Colors.textTertiary} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {Platform.OS === "ios" ? (
        <Sheet visible={iosOpen} onClose={() => setIosOpen(false)} title={label}>
          <DateTimePicker
            value={draft}
            mode={mode}
            display={mode === "date" ? "inline" : "spinner"}
            minimumDate={minimumDate}
            themeVariant={scheme}
            accentColor={Colors.primary}
            onChange={(_e, d) => d && setDraft(d)}
          />
          <Pressable
            style={styles.done}
            onPress={() => {
              onPick(draft);
              setIosOpen(false);
            }}
            accessibilityRole="button"
          >
            <Text style={styles.doneText}>Done</Text>
          </Pressable>
        </Sheet>
      ) : null}
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    field: { gap: Spacing.sm, flex: 1 },
    label: {
      fontFamily: FontFamily.bodySemiBold,
      fontSize: FontSize.xs,
      letterSpacing: 1.5,
      color: Colors.textTertiary,
    },
    box: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: 48,
      borderRadius: Radius.lg,
      borderWidth: 1.5,
      borderColor: Colors.border,
      backgroundColor: Colors.surface,
    },
    boxError: { borderColor: Colors.error },
    press: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: Spacing.sm,
      minHeight: 48,
      paddingHorizontal: Spacing.base,
    },
    value: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textPrimary },
    placeholder: { fontFamily: FontFamily.bodyRegular, color: Colors.textTertiary },
    clear: { paddingHorizontal: Spacing.md, minHeight: 48, justifyContent: "center" },
    error: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.sm, color: Colors.error },
    done: {
      minHeight: 48,
      borderRadius: Radius.xl,
      backgroundColor: Colors.primary,
      justifyContent: "center",
      alignItems: "center",
    },
    doneText: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textOnPrimary },
  });
