import React from "react";
import { Tabs, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { FontFamily, Radius, Shadows, Spacing, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import {
  useTabBarHeight,
  TAB_BAR_BASE_HEIGHT,
  TAB_BAR_PADDING_TOP,
  TAB_BAR_PADDING_BOTTOM,
} from "@/src/hooks/useTabBarHeight";

// The tab item button adds 5pt padding on every side around the icon slot.
const TAB_ITEM_PADDING = 5;
const ICON_SLOT_HEIGHT =
  TAB_BAR_BASE_HEIGHT - TAB_BAR_PADDING_TOP - TAB_BAR_PADDING_BOTTOM - TAB_ITEM_PADDING * 2;

// ─── Tab Icon + label ─────────────────────────────────────────────────────────
// The label lives inside the icon so the active pill can wrap both. The icon
// slot is stretched to the full item width (tabBarIconStyle) so labels never
// truncate.

type TabIconProps = {
  name: React.ComponentProps<typeof Ionicons>["name"];
  focused: boolean;
  label: string;
  dark: boolean;
};

function TabIcon({ name, focused, label, dark }: TabIconProps) {
  const { Colors, styles } = useTheme(makeStyles);
  const activeColor = dark ? Colors.textOnDark : Colors.primaryText;
  const inactiveColor = dark ? Colors.focusTextMuted : Colors.textTertiary;
  const color = focused ? activeColor : inactiveColor;
  return (
    <View
      style={[
        styles.pill,
        focused && { backgroundColor: dark ? Colors.focusDarkMuted : Colors.primaryMuted },
      ]}
    >
      <Ionicons name={name} size={20} color={color} />
      <Text
        style={[styles.tabLabel, { color }, focused && styles.tabLabelActive]}
        numberOfLines={1}
        allowFontScaling={false}
      >
        {label}
      </Text>
    </View>
  );
}

const TABS = [
  { name: "dashboard", label: "Today", icon: "grid" },
  { name: "projects", label: "Projects", icon: "folder" },
  { name: "insights", label: "Insights", icon: "bar-chart" },
  { name: "focus", label: "Focus", icon: "timer" },
] as const;

// ─── Bottom Tab Layout ────────────────────────────────────────────────────────

export default function TabLayout() {
  const { Colors, scheme, styles } = useTheme(makeStyles);
  const tabBar = useTabBarHeight();
  const segments = useSegments();
  // Focus is a dark screen: the tab bar and status bar follow it.
  const dark = segments[segments.length - 1] === "focus";

  return (
    <>
      <StatusBar style={dark || scheme === "dark" ? "light" : "dark"} />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarShowLabel: false, // label is rendered inside TabIcon
          tabBarStyle: [
            styles.tabBar,
            {
              height: tabBar.height,
              paddingBottom: tabBar.paddingBottom,
              backgroundColor: dark ? Colors.focusDark : Colors.surface,
              borderTopColor: dark ? Colors.focusDarkMuted : "transparent",
            },
          ],
          tabBarIconStyle: styles.iconSlot,
        }}
      >
        {TABS.map((tab) => (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={{
              title: tab.label,
              tabBarLabel: tab.label,
              tabBarAccessibilityLabel: `${tab.label} tab`,
              tabBarIcon: ({ focused }) => (
                <TabIcon
                  name={focused ? tab.icon : `${tab.icon}-outline`}
                  focused={focused}
                  label={tab.label}
                  dark={dark}
                />
              ),
            }}
          />
        ))}
      </Tabs>
    </>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
  tabBar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: TAB_BAR_PADDING_TOP,
    ...Shadows.md,
    // Soft top shadow instead of a hard border line
    shadowOffset: { width: 0, height: -4 },
  },
  iconSlot: {
    width: "100%",
    height: ICON_SLOT_HEIGHT,
  },
  pill: {
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.xxs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.lg,
  },
  tabLabel: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.2,
  },
  tabLabelActive: {
    fontFamily: FontFamily.bodySemiBold,
  },
});
