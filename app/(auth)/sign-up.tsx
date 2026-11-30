/**
 * sign-up.tsx
 *
 * Layout family: EDITORIAL BRAND + FORM CARD (parallel to sign-in)
 * Warm-cream background, same terracotta brand mark as sign-in.
 * Three-field form (email, password, confirm password) with show/hide toggle.
 * Password strength indicator as a progress bar (data-viz, not color emoji).
 * Primary CTA: tall, confident terracotta button.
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
import { signUpWithEmail } from "@/src/lib/supabase";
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


// ---------------------------------------------------------------------------
// Password strength (data-viz bar, no emoji)
// ---------------------------------------------------------------------------

function getPasswordStrength(password: string): number {
  if (password.length === 0) return 0;
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  return score; // 0..5
}

const STRENGTH_LABELS = ["", "Weak", "Fair", "Good", "Strong", "Excellent"];
const strengthColors = (Colors: Palette) => [
  Colors.chartGrid,
  Colors.error,
  Colors.warning,
  Colors.domainFamily,
  Colors.sage,
  Colors.success,
];

function PasswordStrengthBar({ password }: { password: string }) {
  const { Colors } = useTheme();
  const strength = getPasswordStrength(password);
  if (!password) return null;
  const color = strengthColors(Colors)[strength];
  const label = STRENGTH_LABELS[strength];
  return (
    <View style={strengthStyles.container}>
      <View style={strengthStyles.trackRow}>
        {[1, 2, 3, 4, 5].map((seg) => (
          <View
            key={seg}
            style={[
              strengthStyles.segment,
              { backgroundColor: seg <= strength ? color : Colors.chartGrid },
            ]}
          />
        ))}
      </View>
      <Text style={[strengthStyles.label, { color }]}>{label}</Text>
    </View>
  );
}

const strengthStyles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  trackRow: {
    flex: 1,
    flexDirection: "row",
    gap: Spacing.xxs,
  },
  segment: {
    flex: 1,
    height: 3,
    borderRadius: Radius.pill,
  },
  label: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.xs,
    width: 64,
    textAlign: "right",
  },
});

// ---------------------------------------------------------------------------
// Main screen
// ---------------------------------------------------------------------------

export default function SignUpScreen() {
  const { Colors, styles } = useTheme(makeStyles);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  // Social sign-up is the default; email is one tap away
  const [emailOpen, setEmailOpen] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string; confirm?: string; form?: string }>({});

  const passwordRef = useRef<TextInputType>(null);
  const confirmRef = useRef<TextInputType>(null);

  async function handleSignUp() {
    const n = name.trim() ? validate.displayName(name) : null;
    const e = validate.email(email);
    const pw = validate.newPassword(password);
    const confirm = password && confirmPassword !== password ? "Both passwords must match." : undefined;
    setErrors({
      name: n && !n.ok ? n.error : undefined,
      email: e.ok ? undefined : e.error,
      password: pw.ok ? undefined : pw.error,
      confirm,
    });
    if ((n && !n.ok) || !e.ok || !pw.ok || confirm) return;

    try {
      setIsLoading(true);
      await signUpWithEmail(e.value, password, n?.ok ? n.value : undefined);
      setSentTo(e.value);
    } catch (err: unknown) {
      setErrors({ form: friendlyAuthError(err, "Sign up failed. Please try again.") });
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
          <Image source={require("@/assets/logo.png")} style={styles.logoImage} accessibilityIgnoresInvertColors accessible={false} />
          <Text style={styles.appName}>Flow</Text>
          <Text style={styles.tagline}>Begin your journey to deep work</Text>
        </View>

        {/* ── Form card ── */}
        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <Text style={styles.cardTitle}>Create account</Text>
            <Text style={styles.cardSubtitle}>Your productivity sanctuary awaits</Text>
          </View>

          {sentTo ? (
            <View style={styles.sentBox} accessibilityLiveRegion="polite">
              <Text style={styles.sentTitle}>Check your email</Text>
              <Text style={styles.sentBody}>
                We sent a confirmation link to {sentTo}. Open it on this phone to finish signing up.
              </Text>
              <TouchableOpacity style={styles.primaryButton} onPress={() => router.replace("/(auth)/sign-in")} accessibilityRole="button">
                <Text style={styles.primaryButtonText}>Back to sign in</Text>
              </TouchableOpacity>
            </View>
          ) : (
          <>
          <SocialButtons />
          {!emailOpen ? (
            <TouchableOpacity id="sign-up-use-email" style={styles.useEmail} onPress={() => setEmailOpen(true)} accessibilityRole="button">
              <Text style={styles.useEmailText}>Sign up with email instead</Text>
            </TouchableOpacity>
          ) : (
          <>
          <OrDivider label="or with email" />

          {/* Name (optional -- fills the profile and avatar initials) */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>NAME</Text>
            <TextInput
              id="sign-up-name"
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="What should we call you?"
              placeholderTextColor={Colors.textTertiary}
              autoCapitalize="words"
              autoComplete="name"
              maxLength={80}
              returnKeyType="next"
              accessibilityLabel="Name"
            />
            {errors.name ? <Text style={styles.fieldError}>{errors.name}</Text> : null}
          </View>

          {/* Email */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>EMAIL</Text>
            <TextInput
              id="sign-up-email"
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

          {/* Password */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>PASSWORD</Text>
            <View style={styles.inputWrapper}>
              <TextInput
                id="sign-up-password"
                ref={passwordRef}
                style={[styles.input, styles.inputWithAction]}
                value={password}
                onChangeText={setPassword}
                placeholder="Min. 8 characters"
                placeholderTextColor={Colors.textTertiary}
                secureTextEntry={!showPassword}
                autoComplete="new-password"
                returnKeyType="next"
                onSubmitEditing={() => confirmRef.current?.focus()}
              />
              <TouchableOpacity
                id="sign-up-toggle-password"
                style={styles.inputAction}
                onPress={() => setShowPassword((v) => !v)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.inputActionText}>
                  {showPassword ? "Hide" : "Show"}
                </Text>
              </TouchableOpacity>
            </View>
            <PasswordStrengthBar password={password} />
            {errors.password ? <Text style={styles.fieldError}>{errors.password}</Text> : null}
          </View>

          {/* Confirm password */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>CONFIRM PASSWORD</Text>
            <View style={styles.inputWrapper}>
              <TextInput
                id="sign-up-confirm-password"
                ref={confirmRef}
                style={[
                  styles.input,
                  styles.inputWithAction,
                  confirmPassword && confirmPassword !== password
                    ? styles.inputError
                    : null,
                ]}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Re-enter your password"
                placeholderTextColor={Colors.textTertiary}
                secureTextEntry={!showConfirm}
                autoComplete="new-password"
                returnKeyType="done"
                onSubmitEditing={handleSignUp}
              />
              <TouchableOpacity
                id="sign-up-toggle-confirm"
                style={styles.inputAction}
                onPress={() => setShowConfirm((v) => !v)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.inputActionText}>
                  {showConfirm ? "Hide" : "Show"}
                </Text>
              </TouchableOpacity>
            </View>
            {errors.confirm ? <Text style={styles.fieldError}>{errors.confirm}</Text> : null}
          </View>

          {errors.form ? (
            <Text style={styles.formError} accessibilityLiveRegion="polite">
              {errors.form}
            </Text>
          ) : null}

          {/* Primary CTA */}
          <TouchableOpacity
            id="sign-up-button"
            style={[styles.primaryButton, isLoading && styles.buttonDisabled]}
            onPress={handleSignUp}
            disabled={isLoading}
            activeOpacity={0.88}
          >
            {isLoading ? (
              <ActivityIndicator color={Colors.textOnDark} />
            ) : (
              <Text style={styles.primaryButtonText}>Create Account</Text>
            )}
          </TouchableOpacity>

          </>
          )}
          </>
          )}

          {/* Terms note */}
          <Text style={styles.termsNote}>
            By creating an account you agree to our Terms of Service and Privacy Policy.
          </Text>
        </View>

        {/* ── Footer ── */}
        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Already have an account?  </Text>
          <Link href="/(auth)/sign-in" asChild>
            <TouchableOpacity id="go-to-sign-in">
              <Text style={styles.footerLink}>Sign in</Text>
            </TouchableOpacity>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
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
  useEmail: {
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  useEmailText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.sm,
    color: Colors.primaryText,
  },
  sentBox: {
    gap: Spacing.md,
  },
  sentTitle: {
    fontFamily: FontFamily.headingSemiBold,
    fontSize: FontSize.lg,
    color: Colors.textPrimary,
  },
  sentBody: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.base,
    lineHeight: FontSize.base * 1.5,
    color: Colors.textSecondary,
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
  inputError: {
    borderColor: Colors.error + "80",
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

  termsNote: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
    textAlign: "center",
    lineHeight: FontSize.xs * 1.6,
    marginTop: -Spacing.xs,
  },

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
