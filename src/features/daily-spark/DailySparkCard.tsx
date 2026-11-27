/**
 * DailySparkCard.tsx
 * Morning intention prompt on Today (before noon, when Daily Spark is on).
 * "Plan it" opens the task editor; dismissing hides it until tomorrow.
 */
import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { FontFamily, FontSize, Radius, Spacing, Shadows, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { getKv, setKv } from "@/src/lib/sqlite";
import { dateKey } from "@/src/lib/dates";
import { preferences } from "@/src/features/settings/preferences";

const DISMISSED_KEY = "spark.dismissedOn";

export function DailySparkCard({ today }: { today: Date }) {
  const { Colors, styles } = useTheme(makeStyles);
  const todayKey = dateKey(today);
  const [visible, setVisible] = useState(
    () => preferences.dailySpark() && today.getHours() < 12 && getKv(DISMISSED_KEY) !== todayKey
  );
  if (!visible) return null;

  function dismiss() {
    setKv(DISMISSED_KEY, todayKey);
    setVisible(false);
  }

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Ionicons name="sunny-outline" size={18} color={Colors.primaryText} />
        <Text style={styles.overline}>DAILY SPARK</Text>
        <TouchableOpacity
          id="spark-dismiss"
          onPress={dismiss}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityRole="button"
          accessibilityLabel="Dismiss Daily Spark for today"
          style={styles.close}
        >
          <Ionicons name="close" size={18} color={Colors.textSecondary} />
        </TouchableOpacity>
      </View>
      <Text style={styles.prompt}>What&apos;s the one thing that would make today a win?</Text>
      <TouchableOpacity
        id="spark-plan"
        style={styles.button}
        onPress={() => {
          dismiss();
          router.push({ pathname: "/task-editor", params: { day: "today" } });
        }}
        accessibilityRole="button"
      >
        <Text style={styles.buttonText}>Plan it</Text>
      </TouchableOpacity>
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    gap: Spacing.md,
    borderWidth: 1.5,
    borderColor: Colors.primaryMuted,
    ...Shadows.xs,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  overline: {
    flex: 1,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.xs,
    letterSpacing: 1.5,
    color: Colors.primaryText,
  },
  close: {
    minWidth: 32,
    minHeight: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  prompt: {
    fontFamily: FontFamily.headingMedium,
    fontSize: FontSize.md,
    lineHeight: FontSize.md * 1.35,
    color: Colors.textPrimary,
  },
  button: {
    alignSelf: "flex-start",
    minHeight: 44,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
    justifyContent: "center",
  },
  buttonText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.sm,
    color: Colors.textOnPrimary,
  },
});
