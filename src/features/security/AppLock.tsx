/**
 * AppLock.tsx
 * Optional biometric lock (Settings → Security). When on, the app asks for
 * Face ID / fingerprint / device PIN at launch and after 30 s in the
 * background. Content stays mounted underneath so timers keep their state.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, View, Text, StyleSheet, TouchableOpacity } from "react-native";
import * as LocalAuthentication from "expo-local-authentication";
import { Ionicons } from "@expo/vector-icons";
import { FontFamily, FontSize, Radius, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { preferences } from "@/src/features/settings/preferences";

const RELOCK_AFTER_MS = 30_000;

export async function canUseBiometrics(): Promise<boolean> {
  const [hardware, enrolled] = await Promise.all([
    LocalAuthentication.hasHardwareAsync(),
    LocalAuthentication.isEnrolledAsync(),
  ]);
  return hardware && enrolled;
}

export async function authenticate(prompt = "Unlock Flow"): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: prompt,
    // device PIN/pattern as a fallback so nobody is locked out
    disableDeviceFallback: false,
  });
  return result.success;
}

export function AppLock({ children }: { children: React.ReactNode }) {
  const { Colors, styles } = useTheme(makeStyles);
  const [locked, setLocked] = useState(() => preferences.biometricLock());
  const backgroundedAt = useRef<number | null>(null);

  const unlock = useCallback(async () => {
    if (await authenticate()) setLocked(false);
  }, []);

  // Prompt straight away whenever we become locked
  useEffect(() => {
    if (!locked) return;
    authenticate().then((ok) => {
      if (ok) setLocked(false);
    });
  }, [locked]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") backgroundedAt.current = Date.now();
      if (state === "active" && backgroundedAt.current !== null) {
        const away = Date.now() - backgroundedAt.current;
        backgroundedAt.current = null;
        if (preferences.biometricLock() && away > RELOCK_AFTER_MS) setLocked(true);
      }
    });
    return () => sub.remove();
  }, []);

  return (
    <View style={styles.root}>
      {children}
      {locked && (
        <View style={styles.overlay} accessibilityViewIsModal>
          <Ionicons name="lock-closed-outline" size={40} color={Colors.textOnDark} />
          <Text style={styles.title}>Flow is locked</Text>
          <TouchableOpacity
            id="app-unlock"
            style={styles.button}
            onPress={unlock}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>Unlock</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
  root: { flex: 1 },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Colors.focusDark,
    justifyContent: "center",
    alignItems: "center",
    gap: Spacing.lg,
  },
  title: {
    fontFamily: FontFamily.headingSemiBold,
    fontSize: FontSize.xl,
    color: Colors.textOnDark,
  },
  button: {
    minHeight: 48,
    paddingHorizontal: Spacing.xxl,
    borderRadius: Radius.pill,
    backgroundColor: Colors.textOnDark,
    justifyContent: "center",
  },
  buttonText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.base,
    color: Colors.primaryText,
  },
});
