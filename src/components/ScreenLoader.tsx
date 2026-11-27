import React from "react";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";

/** Full-screen spinner while local data loads (usually a single frame). */
export function ScreenLoader({ dark = false }: { dark?: boolean }) {
  const { Colors, styles } = useTheme(makeStyles);
  return (
    <View style={[styles.root, { backgroundColor: dark ? Colors.focusDark : Colors.background }]}>
      <ActivityIndicator color={dark ? Colors.textOnDark : Colors.primary} />
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
  root: { flex: 1, justifyContent: "center", alignItems: "center" },
});
