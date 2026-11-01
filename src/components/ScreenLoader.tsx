import React from "react";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { Colors } from "@/src/constants/theme";

/** Full-screen spinner while local data loads (usually a single frame). */
export function ScreenLoader({ dark = false }: { dark?: boolean }) {
  return (
    <View style={[styles.root, { backgroundColor: dark ? Colors.focusDark : Colors.background }]}>
      <ActivityIndicator color={dark ? Colors.textOnDark : Colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "center", alignItems: "center" },
});
