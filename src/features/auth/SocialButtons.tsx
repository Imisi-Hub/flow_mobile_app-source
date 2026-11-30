/**
 * SocialButtons.tsx
 * "Continue with Google" / "Continue with Apple" -- the primary way in.
 * Apple is listed first on iOS (App Store guideline 4.8), Google first on
 * Android. Errors appear inline under the buttons.
 */
import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Platform } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { FontFamily, FontSize, Radius, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { showToast } from "@/src/components/Toast";
import { oauthErrorMessage, signInWithProvider, type OAuthProvider } from "@/src/lib/supabase";
import { haptic } from "@/src/lib/haptics";

const ORDER: OAuthProvider[] = Platform.OS === "ios" ? ["apple", "google"] : ["google", "apple"];

export function SocialButtons({ verb = "Continue" }: { verb?: string }) {
  const { Colors, styles, scheme } = useTheme(makeStyles);
  const [busy, setBusy] = useState<OAuthProvider | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function go(provider: OAuthProvider) {
    haptic.tap();
    setBusy(provider);
    setError(null);
    try {
      if ((await signInWithProvider(provider)) === "ok") {
        haptic.success();
        showToast("Signed in · your data now syncs");
        if (router.canGoBack()) router.back();
        else router.replace("/(tabs)/dashboard");
      }
    } catch (err) {
      haptic.warn();
      setError(oauthErrorMessage(provider, err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <View style={styles.wrap}>
      {ORDER.map((p) => {
        const apple = p === "apple";
        // Apple's button is black in light mode and white in dark mode
        const solid = apple ? (scheme === "dark" ? styles.appleDark : styles.appleLight) : styles.google;
        const fg = apple ? (scheme === "dark" ? "#000000" : "#FFFFFF") : Colors.textPrimary;
        return (
          <TouchableOpacity
            key={p}
            id={`auth-${p}`}
            style={[styles.button, solid, busy && styles.disabled]}
            onPress={() => go(p)}
            disabled={!!busy}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={`${verb} with ${apple ? "Apple" : "Google"}`}
            accessibilityState={{ busy: busy === p }}
          >
            {busy === p ? (
              <ActivityIndicator color={fg} />
            ) : (
              <>
                <Ionicons name={apple ? "logo-apple" : "logo-google"} size={20} color={apple ? fg : "#4285F4"} />
                <Text style={[styles.label, { color: fg }]}>
                  {verb} with {apple ? "Apple" : "Google"}
                </Text>
              </>
            )}
          </TouchableOpacity>
        );
      })}
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function OrDivider({ label = "or" }: { label?: string }) {
  const { styles } = useTheme(makeStyles);
  return (
    <View style={styles.divider} accessible={false}>
      <View style={styles.line} />
      <Text style={styles.dividerText}>{label}</Text>
      <View style={styles.line} />
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    wrap: { gap: Spacing.md },
    button: {
      flexDirection: "row",
      gap: Spacing.sm,
      minHeight: 52,
      borderRadius: Radius.xl,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: Spacing.base,
    },
    google: { backgroundColor: Colors.surface, borderWidth: 1.5, borderColor: Colors.border },
    appleLight: { backgroundColor: "#000000" },
    appleDark: { backgroundColor: "#FFFFFF" },
    disabled: { opacity: 0.6 },
    label: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base },
    error: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.sm, color: Colors.error, textAlign: "center" },
    divider: { flexDirection: "row", alignItems: "center", gap: Spacing.md },
    line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: Colors.border },
    dividerText: { fontFamily: FontFamily.bodyMedium, fontSize: FontSize.sm, color: Colors.textTertiary },
  });
