/**
 * Toast.tsx
 * Subtle, non-blocking confirmations ("Project created", "Moved to
 * tomorrow · Undo"). Replaces informational OK-dialogs; real decisions
 * (delete, sign out) still use a confirmation dialog.
 *
 * Call showToast() from anywhere -- screens, actions, sync -- once
 * <ToastHost /> is mounted at the app root.
 */
import React, { useEffect, useRef, useState } from "react";
import { Text, StyleSheet, Pressable, View } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { FontFamily, FontSize, Radius, Shadows, Spacing, ZIndex, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { TAB_BAR_BASE_HEIGHT } from "@/src/hooks/useTabBarHeight";

export type ToastTone = "success" | "info" | "error";
export type ToastOptions = {
  message: string;
  tone?: ToastTone;
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  action?: { label: string; onPress: () => void };
  /** ms; defaults to 3s, 5s when there is an action. */
  duration?: number;
};

type Entry = ToastOptions & { id: number };
let listener: ((t: Entry) => void) | null = null;
let nextId = 1;

export function showToast(options: ToastOptions | string) {
  const opts = typeof options === "string" ? { message: options } : options;
  listener?.({ ...opts, id: nextId++ });
}

const TONE_ICON: Record<ToastTone, React.ComponentProps<typeof Ionicons>["name"]> = {
  success: "checkmark-circle",
  info: "information-circle",
  error: "alert-circle",
};

export function ToastHost() {
  const { Colors, styles } = useTheme(makeStyles);
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<Entry | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    listener = (t) => {
      if (timer.current) clearTimeout(timer.current);
      setToast(t);
      timer.current = setTimeout(() => setToast(null), t.duration ?? (t.action ? 5000 : 3000));
    };
    return () => {
      listener = null;
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  if (!toast) return null;
  const tone = toast.tone ?? "success";
  const toneColor = tone === "error" ? Colors.error : tone === "info" ? Colors.info : Colors.success;

  return (
    <View pointerEvents="box-none" style={[styles.host, { bottom: insets.bottom + TAB_BAR_BASE_HEIGHT + Spacing.md }]}>
      <Animated.View
        key={toast.id}
        entering={FadeInDown.springify().damping(18)}
        exiting={FadeOutDown.duration(160)}
        style={styles.toast}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
      >
        <Ionicons name={toast.icon ?? TONE_ICON[tone]} size={18} color={toneColor} />
        <Text style={styles.message} numberOfLines={2}>
          {toast.message}
        </Text>
        {toast.action ? (
          <Pressable
            onPress={() => {
              toast.action?.onPress();
              setToast(null);
            }}
            hitSlop={10}
            style={styles.action}
            accessibilityRole="button"
          >
            <Text style={styles.actionText}>{toast.action.label}</Text>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    host: {
      position: "absolute",
      left: Spacing.base,
      right: Spacing.base,
      alignItems: "center",
      zIndex: ZIndex.toast,
      elevation: 20,
    },
    toast: {
      flexDirection: "row",
      alignItems: "center",
      gap: Spacing.sm,
      maxWidth: 520,
      minHeight: 48,
      paddingHorizontal: Spacing.base,
      paddingVertical: Spacing.sm,
      borderRadius: Radius.xl,
      backgroundColor: Colors.textPrimary,
      ...Shadows.lg,
    },
    message: {
      flexShrink: 1,
      fontFamily: FontFamily.bodySemiBold,
      fontSize: FontSize.sm,
      color: Colors.background,
    },
    action: {
      marginLeft: Spacing.xs,
      paddingHorizontal: Spacing.sm,
      minHeight: 32,
      justifyContent: "center",
    },
    actionText: {
      fontFamily: FontFamily.bodyBold,
      fontSize: FontSize.sm,
      color: Colors.primaryLight,
    },
  });
