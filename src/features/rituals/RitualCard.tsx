/**
 * RitualCard.tsx
 * The right ritual at the right time on Today: the morning briefing until
 * noon, the evening shutdown from an hour before the workday ends.
 * Each disappears once done for the day.
 */
import React from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { FontFamily, FontSize, Radius, Shadows, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { preferences } from "@/src/features/settings/preferences";
import { ritualDone } from "./state";

export function RitualCard({ now }: { now: Date }) {
  const { Colors, styles } = useTheme(makeStyles);
  const [endH] = preferences.workdayEnd().split(":").map(Number);
  const hour = now.getHours();
  const morning = hour >= 4 && hour < 12 && !ritualDone("briefing");
  const evening = hour >= endH - 1 && !ritualDone("shutdown");
  if (!morning && !evening) return null;

  const cfg = morning
    ? { icon: "sunny-outline" as const, title: "Start your day", body: "2-minute briefing: energy, what to protect, what fits.", route: "/briefing" as const }
    : { icon: "moon-outline" as const, title: "Shut down for the day", body: "2 minutes: see what you shipped, clear tomorrow, switch off.", route: "/shutdown" as const };

  return (
    <Pressable
      id={morning ? "ritual-briefing" : "ritual-shutdown"}
      style={styles.card}
      onPress={() => router.push(cfg.route)}
      accessibilityRole="button"
      accessibilityLabel={`${cfg.title}. ${cfg.body}`}
    >
      <View style={styles.icon}>
        <Ionicons name={cfg.icon} size={22} color={Colors.primaryText} />
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>{cfg.title}</Text>
        <Text style={styles.body}>{cfg.body}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
    </Pressable>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    card: { flexDirection: "row", alignItems: "center", gap: Spacing.md, padding: Spacing.base, borderRadius: Radius.xl, backgroundColor: Colors.surface, ...Shadows.xs },
    icon: { width: 44, height: 44, borderRadius: Radius.lg, backgroundColor: Colors.primaryMuted, justifyContent: "center", alignItems: "center" },
    text: { flex: 1, gap: 2 },
    title: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base, color: Colors.textPrimary },
    body: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, color: Colors.textSecondary },
  });
