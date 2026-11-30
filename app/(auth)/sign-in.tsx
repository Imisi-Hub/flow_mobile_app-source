/**
 * sign-in.tsx
 *
 * Layout family: EDITORIAL BRAND + FORM CARD
 * Warm-cream background, terracotta brand mark with the "F" wordmark.
 * Form card on warm white surface with generous internal padding.
 * Primary CTA: tall, confident terracotta button (min 56pt).
 * No emoji, no cartoon illustration -- brand identity through typography alone.
 */
import React, { useState, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
  ActivityIndicator,
  TextInput as TextInputType,
} from "react-native";
import { router, Link } from "expo-router";
import { FontFamily, FontSize, Spacing, Radius, Shadows, TextStyles, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { signInWithEmail } from "@/src/lib/supabase";
import { SocialButtons, OrDivider } from "@/src/features/auth/SocialButtons";
import { validate } from "@/src/lib/validation";

/** Supabase auth errors in plain language. */
function friendlyAuthError(err: unknown, fallback: string): string {
  const msg = err instanceof Error ? err.message : "";
  if (/invalid login credentials/i.test(msg)) return "That email and password don't match.";
  if (/email not confirmed/i.test(msg)) return "Confirm your email first — check your inbox for the link.";
  if (/already registered|already exists/i.test(msg)) return "An account with this email already exists. Sign in instead.";
  if (/rate limit|too many/i.test(msg)) return "Too many attempts. Wait a minute and try again.";
  if (/network|fetch/i.test(msg)) return "No connection. Check your internet and try again.";
  return msg || fallback;
}


export default function SignInScreen() {
  const { Colors, styles } = useTheme(makeStyles);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const passwordRef = useRef<TextInputType>(null);

  async function handleSignIn() {
    const e = validate.email(email);
    const pw = validate.password(password);
    setErrors({ email: e.ok ? undefined : e.error, password: pw.ok ? undefined : pw.error });
    if (!e.ok || !pw.ok) return;

    try {
      setIsLoading(true);
      await signInWithEmail(e.value, password);
      // Guest-first: sign-in is opened from inside the app, so return there
      if (router.canGoBack()) router.back();
      else router.replace("/(tabs)/dashboard");
    } catch (err: unknown) {
      setErrors({ form: friendlyAuthError(err, "Sign in failed. Please try again.") });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* ── Brand ── */}
        <View style={styles.brand}>
          {/* Wordmark circle */}
          <Image source={require("@/assets/logo.png")} style={styles.logoImage} accessibilityIgnoresInvertColors accessible={false} />
          <Text style={styles.appName}>Flow</Text>
          <Text style={styles.tagline}>Your tactile sanctuary for deep work</Text>
        </View>

        {/* ── Form card ── */}
        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <Text style={styles.cardTitle}>Welcome back</Text>
            <Text style={styles.cardSubtitle}>Continue where you left off</Text>
          </View>

          <SocialButtons />
          <OrDivider label="or with email" />

          {/* Email field */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>EMAIL</Text>
            <TextInput
              id="sign-in-email"
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={Colors.textTertiary}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              accessibilityLabel="Email"
            />
            {errors.email ? <Text style={styles.fieldError}>{errors.email}</Text> : null}
          </View>

          {/* Password field */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>PASSWORD</Text>
            <View style={styles.inputWrapper}>
              <TextInput
                id="sign-in-password"
                ref={passwordRef}
                style={[styles.input, styles.inputWithAction]}
                value={password}
                onChangeText={setPassword}
                placeholder="Min. 8 characters"
                placeholderTextColor={Colors.textTertiary}
                secureTextEntry={!showPassword}
                autoComplete="current-password"
                returnKeyType="done"
                onSubmitEditing={handleSignIn}
              />
              <TouchableOpacity
                id="sign-in-toggle-password"
                style={styles.inputAction}
                onPress={() => setShowPassword((v) => !v)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.inputActionText}>
                  {showPassword ? "Hide" : "Show"}
                </Text>
              </TouchableOpacity>
            </View>
            {errors.password ? <Text style={styles.fieldError}>{errors.password}</Text> : null}
          </View>

          {/* Forgot password */}
          <TouchableOpacity
            id="sign-in-forgot"
            style={styles.forgotRow}
            activeOpacity={0.7}
            onPress={() => router.push("/(auth)/forgot-password")}
            accessibilityRole="link"
          >
            <Text style={styles.forgotText}>Forgot password?</Text>
          </TouchableOpacity>

          {errors.form ? (
            <Text style={styles.formError} accessibilityLiveRegion="polite">
              {errors.form}
            </Text>
          ) : null}

          {/* Primary CTA */}
          <TouchableOpacity
            id="sign-in-button"
            style={[styles.primaryButton, isLoading && styles.buttonDisabled]}
            onPress={handleSignIn}
            disabled={isLoading}
            activeOpacity={0.88}
          >
            {isLoading ? (
              <ActivityIndicator color={Colors.textOnDark} />
            ) : (
              <Text style={styles.primaryButtonText}>Sign In</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* ── Footer ── */}
        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Don&apos;t have an account?  </Text>
          <Link href="/(auth)/sign-up" asChild>
            <TouchableOpacity id="go-to-sign-up" accessibilityRole="link">
              <Text style={styles.footerLink}>Sign up</Text>
            </TouchableOpacity>
          </Link>
        </View>
        <TouchableOpacity
          id="sign-in-continue-guest"
          style={styles.guestRow}
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/(tabs)/dashboard")
          }
          accessibilityRole="button"
          accessibilityLabel="Continue without an account"
        >
          <Text style={styles.guestText}>Continue without an account</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
  guestRow: {
    alignSelf: "center",
    minHeight: 44,
    justifyContent: "center",
    marginTop: -Spacing.lg,
  },
  guestText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    textDecorationLine: "underline",
  },
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.page,
    gap: Spacing.xxl,
  },

  // Brand
  brand: {
    alignItems: "center",
    gap: Spacing.sm,
  },
  logoImage: {
    width: 80,
    height: 80,
    borderRadius: Radius.xxl,
  },
  fieldError: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: FontSize.sm,
    color: Colors.error,
  },
  formError: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: FontSize.sm,
    color: Colors.error,
    textAlign: "center",
  },
  logoMark: {
    width: 80,
    height: 80,
    borderRadius: Radius.xxl,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
    ...Shadows.md,
  },
  logoLetter: {
    fontFamily: FontFamily.headingBold,
    fontSize: 40,
    color: Colors.textOnDark,
    letterSpacing: -1,
  },
  appName: {
    fontFamily: FontFamily.headingBold,
    fontSize: FontSize.xxxl,
    color: Colors.textPrimary,
    letterSpacing: -1,
  },
  tagline: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.sm,
    color: Colors.textTertiary,
    textAlign: "center",
    lineHeight: FontSize.sm * 1.5,
  },

  // Card
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xxl,
    padding: Spacing.xl,
    gap: Spacing.base,
    ...Shadows.sm,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  cardHeading: {
    gap: 4,
    marginBottom: Spacing.xs,
  },
  cardTitle: {
    ...TextStyles.h3,
  },
  cardSubtitle: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.sm,
    color: Colors.textTertiary,
  },

  // Form
  fieldGroup: {
    gap: Spacing.xs,
  },
  fieldLabel: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
    letterSpacing: 1.5,
  },
  input: {
    height: 52,
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.base,
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.base,
    color: Colors.textPrimary,
    borderWidth: 1.5,
    borderColor: Colors.borderLight,
  },
  inputWrapper: {
    position: "relative",
  },
  inputWithAction: {
    paddingRight: 60,
  },
  inputAction: {
    position: "absolute",
    right: Spacing.base,
    top: 0,
    bottom: 0,
    justifyContent: "center",
  },
  inputActionText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.sm,
    color: Colors.primary,
  },

  forgotRow: {
    alignSelf: "flex-end",
    marginTop: -Spacing.xs,
  },
  forgotText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.sm,
    color: Colors.primary,
  },

  // Buttons
  primaryButton: {
    height: 56,
    backgroundColor: Colors.primary,
    borderRadius: Radius.xl,
    justifyContent: "center",
    alignItems: "center",
    marginTop: Spacing.xs,
    ...Shadows.sm,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    fontFamily: FontFamily.headingSemiBold,
    fontSize: FontSize.base,
    color: Colors.textOnDark,
    letterSpacing: 0.5,
  },

  // Footer
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  footerText: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  footerLink: {
    fontFamily: FontFamily.headingMedium,
    fontSize: FontSize.sm,
    color: Colors.primary,
  },
});
