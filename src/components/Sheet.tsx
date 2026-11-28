/**
 * Sheet.tsx
 * Bottom sheet (modal) used for pickers, choices and quick capture. Sits in
 * the thumb zone, closes on backdrop tap / Android back, respects insets.
 *
 * OptionSheet is the common "pick one" case (theme, session length, export
 * format, what next after creating a project).
 */
import React from "react";
import { Modal, View, Text, StyleSheet, Pressable, KeyboardAvoidingView, Platform } from "react-native";
import Animated, { SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { FontFamily, FontSize, Radius, Shadows, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { haptic } from "@/src/lib/haptics";

export function Sheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}) {
  const { styles } = useTheme(makeStyles);
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        <Animated.View
          entering={SlideInDown.springify().damping(20)}
          style={[styles.card, { paddingBottom: insets.bottom + Spacing.lg }]}
          accessibilityViewIsModal
        >
          <View style={styles.grabber} />
          {title ? (
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
          ) : null}
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export type SheetOption<T extends string> = {
  value: T;
  label: string;
  description?: string;
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  destructive?: boolean;
};

export function OptionSheet<T extends string>({
  visible,
  title,
  options,
  selected,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: SheetOption<T>[];
  selected?: T;
  onSelect: (value: T) => void;
  /** "select" after an option was chosen, "dismiss" for backdrop / back. */
  onClose: (reason: "select" | "dismiss") => void;
}) {
  const { Colors, styles } = useTheme(makeStyles);
  return (
    <Sheet visible={visible} onClose={() => onClose("dismiss")} title={title}>
      <View style={styles.options} accessibilityRole="radiogroup">
        {options.map((o) => {
          const active = o.value === selected;
          const color = o.destructive ? Colors.error : Colors.textPrimary;
          return (
            <Pressable
              key={o.value}
              id={`option-${o.value}`}
              style={({ pressed }) => [styles.option, active && styles.optionActive, pressed && styles.optionPressed]}
              onPress={() => {
                haptic.select();
                onSelect(o.value);
                onClose("select");
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={o.description ? `${o.label}, ${o.description}` : o.label}
            >
              {o.icon ? <Ionicons name={o.icon} size={20} color={o.destructive ? Colors.error : Colors.primaryText} /> : null}
              <View style={styles.optionText}>
                <Text style={[styles.optionLabel, { color }]}>{o.label}</Text>
                {o.description ? <Text style={styles.optionDescription}>{o.description}</Text> : null}
              </View>
              {active ? <Ionicons name="checkmark" size={20} color={Colors.primaryText} /> : null}
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    flex: { flex: 1, justifyContent: "flex-end" },
    backdrop: { ...StyleSheet.absoluteFill, backgroundColor: Colors.overlay },
    card: {
      backgroundColor: Colors.surface,
      borderTopLeftRadius: Radius.xxl,
      borderTopRightRadius: Radius.xxl,
      paddingHorizontal: Spacing.xl,
      paddingTop: Spacing.sm,
      gap: Spacing.base,
      maxHeight: "88%",
      ...Shadows.lg,
    },
    grabber: {
      alignSelf: "center",
      width: 40,
      height: 4,
      borderRadius: Radius.pill,
      backgroundColor: Colors.border,
      marginBottom: Spacing.xs,
    },
    title: {
      fontFamily: FontFamily.headingSemiBold,
      fontSize: FontSize.lg,
      color: Colors.textPrimary,
    },
    options: { gap: Spacing.xs },
    option: {
      flexDirection: "row",
      alignItems: "center",
      gap: Spacing.md,
      minHeight: 56,
      paddingHorizontal: Spacing.base,
      paddingVertical: Spacing.sm,
      borderRadius: Radius.lg,
    },
    optionActive: { backgroundColor: Colors.primaryMuted },
    optionPressed: { backgroundColor: Colors.backgroundSecondary },
    optionText: { flex: 1, gap: 2 },
    optionLabel: { fontFamily: FontFamily.bodySemiBold, fontSize: FontSize.base },
    optionDescription: { fontFamily: FontFamily.bodyRegular, fontSize: FontSize.sm, color: Colors.textSecondary },
  });
