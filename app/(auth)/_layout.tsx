import React from "react";
import { Stack } from "expo-router";
import { type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";

// ─── Auth Stack Layout ────────────────────────────────────────────────────────
// Wraps the sign-in and sign-up screens.
// No header shown - each screen manages its own visual header.

export default function AuthLayout() {
  const { Colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.background },
        animation: "fade_from_bottom",
      }}
    >
      <Stack.Screen name="sign-in" />
      <Stack.Screen name="sign-up" />
    </Stack>
  );
}
