/**
 * settings.tsx
 *
 * Layout family: EDITORIAL LIST WITH GENEROUS RHYTHM
 * Structurally distinct: no charts, no task rows, no timer.
 * Layout: warm profile card (typographic, initials avatar, no photo required),
 * grouped settings sections with generous vertical spacing (Things 3 style),
 * theme switcher row with color swatch previews, version footer.
 *
 * Profile card uses initials avatar -- no photo required.
 * Touch targets: min 52pt height per row.
 * No emoji -- Ionicons throughout.
 */
import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { FontFamily, FontSize, Spacing, Radius, Shadows, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";
import { deleteMyAccount, signOut } from "@/src/lib/supabase";
import { useFlowStats } from "@/src/data/queries";
import { hasAnyTasks, loadDemoData } from "@/src/data/demoSeed";
import { shareExport, type ExportFormat } from "@/src/data/export";
import { notificationsSupported } from "@/src/lib/notifications";
import { preferences, REMINDER_TIMES, SESSION_LENGTHS } from "@/src/features/settings/preferences";
import { authenticate, canUseBiometrics } from "@/src/features/security/AppLock";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { useSync } from "@/src/features/sync/SyncProvider";
import { useTour } from "@/src/features/tour/ProductTour";
import { countDirty } from "@/src/features/sync/engine";
import { pluralize } from "@/src/lib/dates";
import Constants from "expo-constants";
import type { ThemePreference } from "@/src/features/theme/ThemeProvider";
import { showToast } from "@/src/components/Toast";
import { OptionSheet } from "@/src/components/Sheet";
import { Avatar } from "@/src/components/Avatar";
import { requestCalendarAccess } from "@/src/lib/calendar";
import { validate } from "@/src/lib/validation";
import { analytics } from "@/src/lib/analytics";

const APP_VERSION = Constants.expoConfig?.version ?? "0.1.0";
const THEME_LABELS: Record<ThemePreference, string> = { system: "System", light: "Light", dark: "Dark" };

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type SettingsRow = {
  id: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  sublabel?: string;
  color?: string;
  trailing?: "chevron" | "switch" | "value";
  switchValue?: boolean;
  onSwitchChange?: (v: boolean) => void;
  valueText?: string;
  onPress?: () => void;
  destructive?: boolean;
};

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function SettingsSection({
  title,
  rows,
}: {
  title: string;
  rows: SettingsRow[];
}) {
  const { styles } = useTheme(makeStyles);
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionCard}>
        {rows.map((row, idx) => (
          <React.Fragment key={row.id}>
            <SettingsRowItem row={row} />
            {idx < rows.length - 1 && <View style={styles.rowDivider} />}
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}

function SettingsRowItem({ row }: { row: SettingsRow }) {
  const { Colors, styles } = useTheme(makeStyles);
  const iconBg = row.destructive
    ? Colors.error + "18"
    : row.color
    ? row.color + "18"
    : Colors.backgroundSecondary;

  const iconColor = row.destructive
    ? Colors.error
    : row.color ?? Colors.textSecondary;

  return (
    <TouchableOpacity
      id={`settings-${row.id}`}
      style={styles.row}
      onPress={row.onPress}
      activeOpacity={row.trailing === "switch" ? 1 : 0.7}
      disabled={!row.onPress && row.trailing !== "switch"}
    >
      <View style={[styles.rowIconWrap, { backgroundColor: iconBg }]}>
        <Ionicons name={row.icon} size={20} color={iconColor} />
      </View>
      <View style={styles.rowContent}>
        <Text style={[styles.rowLabel, row.destructive && styles.rowLabelDestructive]}>
          {row.label}
        </Text>
        {row.sublabel ? (
          <Text style={styles.rowSublabel}>{row.sublabel}</Text>
        ) : null}
      </View>
      {row.trailing === "chevron" && (
        <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
      )}
      {row.trailing === "switch" && row.onSwitchChange !== undefined && (
        <Switch
          value={row.switchValue}
          onValueChange={row.onSwitchChange}
          trackColor={{ false: Colors.border, true: Colors.primary }}
          thumbColor={Colors.surface}
        />
      )}
      {row.trailing === "value" && row.valueText ? (
        <Text style={styles.rowValueText}>{row.valueText}</Text>
      ) : null}
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// Main screen
// ---------------------------------------------------------------------------

export default function SettingsScreen() {
  const { Colors, styles, preference: themePreference, setPreference: setThemePreference } = useTheme(makeStyles);
  const stats = useFlowStats();
  const auth = useAuth();
  const signedIn = auth.status === "signedIn";
  const sync = useSync();
  const tour = useTour();
  const [focusReminder, setFocusReminder] = useState(preferences.focusReminder);
  const [dailySpark, setDailySpark] = useState(preferences.dailySpark);
  const [biometrics, setBiometrics] = useState(preferences.biometricLock);
  const [sessionMinutes, setSessionMinutes] = useState(preferences.sessionMinutes);
  const [sheet, setSheet] = useState<null | "theme" | "session" | "water" | "workday" | "export">(null);
  const [waterGoal, setWaterGoal] = useState(preferences.waterGoal);
  const [hydration, setHydration] = useState(preferences.hydrationReminders);
  const [workdayEnd, setWorkdayEnd] = useState(preferences.workdayEnd);
  const [calendarOn, setCalendarOn] = useState(preferences.calendar);
  const [shareUsage, setShareUsage] = useState(analytics.enabled);
  const insets = useSafeAreaInsets();

  const permissionDenied = async () => {
    if (!(await notificationsSupported())) {
      showToast({ tone: "info", message: "Reminders need the installed Flow app (not Expo Go)." });
      return;
    }
    showToast({ tone: "info", message: "Allow notifications for Flow in your phone's settings." });
  };

  async function toggleFocusReminder(on: boolean) {
    if (await preferences.setFocusReminder(on)) setFocusReminder(on);
    else permissionDenied();
  }

  async function toggleDailySpark(on: boolean) {
    if (await preferences.setDailySpark(on)) setDailySpark(on);
    else permissionDenied();
  }

  async function toggleHydration(on: boolean) {
    if (await preferences.setHydrationReminders(on)) {
      setHydration(on);
      showToast(on ? "Water reminders at 10:30, 13:30 and 16:00" : "Water reminders off");
    } else permissionDenied();
  }

  async function toggleCalendar(on: boolean) {
    if (on && !(await requestCalendarAccess())) {
      showToast({ tone: "info", message: "Allow calendar access in your phone's settings first." });
      return;
    }
    preferences.setCalendar(on);
    setCalendarOn(on);
    showToast(on ? "Meetings will show on Today" : "Calendar hidden from Today");
  }

  async function toggleBiometrics(on: boolean) {
    if (on) {
      if (!(await canUseBiometrics())) {
        showToast({ tone: "info", message: "Set up a fingerprint or face unlock on this phone first." });
        return;
      }
      // Confirm it works before relying on it
      if (!(await authenticate("Confirm to turn on the lock"))) return;
    }
    preferences.setBiometricLock(on);
    setBiometrics(on);
    showToast(on ? "Biometric lock on" : "Biometric lock off");
  }

  function chooseSessionLength(m: number) {
    preferences.setSessionMinutes(m);
    setSessionMinutes(m);
    showToast(`New sessions start at ${m} minutes`);
  }

  async function doSignOut() {
    try {
      // Guest-first: signing out keeps you in the app, local-only
      await signOut();
    } catch {
      showToast({ tone: "error", message: "Couldn't sign out. Check your connection and try again." });
    }
  }

  async function handleSignOut() {
    // Upload anything pending first -- local data is cleared on sign-out
    try {
      await sync.sync();
    } catch {
      // handled below via pending count
    }
    if (countDirty() > 0) {
      Alert.alert(
        "Unsynced changes",
        "Some changes haven't reached the cloud yet and will be removed from this device if you sign out now.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Sign out anyway", style: "destructive", onPress: doSignOut },
        ]
      );
      return;
    }
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: doSignOut,
      },
    ]);
  }

  function handleDeleteAccount() {
    Alert.alert(
      "Delete account?",
      "This permanently deletes your account and everything synced to it. This can't be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteMyAccount();
              showToast("Account deleted · your synced data is gone");
            } catch (err: unknown) {
              showToast({ tone: "error", message: err instanceof Error ? err.message : "Couldn't delete the account. Try again." });
            }
          },
        },
      ]
    );
  }

  const guestAccountRows: SettingsRow[] = [
    {
      id: "sign-in",
      icon: "cloud-upload-outline",
      label: "Sign in to sync",
      sublabel: "Back up and use Flow on other devices",
      color: Colors.primary,
      trailing: "chevron",
      onPress: () => router.push("/(auth)/sign-in"),
    },
    {
      id: "sign-up",
      icon: "person-add-outline",
      label: "Create an account",
      trailing: "chevron",
      onPress: () => router.push("/(auth)/sign-up"),
    },
  ];

  const sections: { title: string; rows: SettingsRow[] }[] = [
    {
      title: "Account",
      rows: [
        {
          id: "profile",
          icon: "person-circle-outline",
          label: "Profile",
          sublabel: "Your name and photo",
          trailing: "chevron",
          onPress: () => router.push("/profile"),
        },
      ],
    },
    {
      title: "Appearance",
      rows: [
        {
          id: "theme",
          icon: "contrast-outline",
          label: "Theme",
          sublabel: "System follows your phone's light or dark mode",
          trailing: "value",
          valueText: THEME_LABELS[themePreference],
          onPress: () => setSheet("theme"),
        },
      ],
    },
    {
      title: "Today",
      rows: [
        {
          id: "water-goal",
          icon: "water-outline",
          label: "Daily water goal",
          trailing: "value",
          valueText: `${waterGoal} glasses`,
          onPress: () => setSheet("water"),
        },
        {
          id: "water-reminders",
          icon: "alarm-outline",
          label: "Water reminders",
          sublabel: "10:30, 13:30 and 16:00",
          trailing: "switch",
          switchValue: hydration,
          onSwitchChange: toggleHydration,
        },
        {
          id: "workday-end",
          icon: "moon-outline",
          label: "Workday ends",
          sublabel: "The capacity check plans up to this time",
          trailing: "value",
          valueText: workdayEnd,
          onPress: () => setSheet("workday"),
        },
        {
          id: "calendar",
          icon: "calendar-outline",
          label: "Show my calendar",
          sublabel: "Meetings on the timeline and in the capacity check",
          trailing: "switch",
          switchValue: calendarOn,
          onSwitchChange: toggleCalendar,
        },
      ],
    },
    {
      title: "Focus",
      rows: [
        {
          id: "default-duration",
          icon: "timer-outline",
          label: "Default session length",
          trailing: "value",
          valueText: `${sessionMinutes} min`,
          onPress: () => setSheet("session"),
        },
      ],
    },
    {
      title: "Notifications",
      rows: [
        {
          id: "notifications",
          icon: "notifications-outline",
          label: "Focus reminder",
          sublabel: `Every day at ${REMINDER_TIMES.focus}`,
          trailing: "switch",
          switchValue: focusReminder,
          onSwitchChange: toggleFocusReminder,
        },
        {
          id: "daily-spark",
          icon: "sunny-outline",
          label: "Morning briefing reminder",
          sublabel: `Every day at ${REMINDER_TIMES.dailySpark}`,
          trailing: "switch",
          switchValue: dailySpark,
          onSwitchChange: toggleDailySpark,
        },
      ],
    },
    {
      title: "Security",
      rows: [
        {
          id: "biometrics",
          icon: "finger-print-outline",
          label: "Biometric lock",
          sublabel: "Fingerprint, face or device PIN",
          trailing: "switch",
          switchValue: biometrics,
          onSwitchChange: toggleBiometrics,
        },
        ...(analytics.available
          ? [
              {
                id: "analytics",
                icon: "analytics-outline" as const,
                label: "Share anonymous usage data",
                sublabel: "Which features get used -- never your tasks, notes or email",
                trailing: "switch" as const,
                switchValue: shareUsage,
                onSwitchChange: (on: boolean) => {
                  analytics.setEnabled(on);
                  setShareUsage(on);
                },
              },
            ]
          : []),
        {
          id: "change-password",
          icon: "key-outline",
          label: "Change password",
          trailing: "chevron",
          onPress: () => router.push("/(auth)/reset-password"),
        },
      ],
    },
    {
      title: "Data",
      rows: [
        {
          id: "demo-data",
          icon: "sparkles-outline",
          label: "Load demo data",
          sublabel: "Fill an empty app with a sample month",
          trailing: "chevron",
          onPress: () => {
            if (hasAnyTasks()) {
              showToast({ tone: "info", message: "Demo data only loads into an empty app" });
              return;
            }
            loadDemoData();
            showToast("Demo data loaded · explore Today, Projects and Insights");
          },
        },
        {
          id: "export",
          icon: "download-outline",
          label: "Export my data",
          sublabel: "JSON, CSV (spreadsheets) or Markdown (Obsidian, Notion)",
          trailing: "chevron",
          onPress: () => setSheet("export"),
        },
      ],
    },
    {
      title: "Help",
      rows: [
        {
          id: "tour",
          icon: "compass-outline",
          label: "Take the tour",
          sublabel: "A one-minute walkthrough of Flow",
          trailing: "chevron",
          onPress: tour.start,
        },
      ],
    },
    {
      title: "Danger Zone",
      rows: [
        {
          id: "sign-out",
          icon: "log-out-outline",
          label: "Sign Out",
          destructive: true,
          trailing: "chevron",
          onPress: handleSignOut,
        },
        {
          id: "delete-account",
          icon: "trash-outline",
          label: "Delete Account",
          sublabel: "Permanently delete all your data",
          destructive: true,
          trailing: "chevron",
          onPress: handleDeleteAccount,
        },
      ],
    },
  ];

  // Google / Apple accounts have no Flow password to change
  const hasPassword = auth.user?.app_metadata?.provider === "email";

  // Guests get sign-in rows instead of account management + danger zone
  const visibleSections = signedIn
    ? sections.map((sec) => (hasPassword ? sec : { ...sec, rows: sec.rows.filter((r) => r.id !== "change-password") }))
    : sections
        .filter((sec) => sec.title !== "Danger Zone")
        .map((sec) =>
          sec.title === "Account"
            ? { ...sec, rows: guestAccountRows }
            : { ...sec, rows: sec.rows.filter((r) => r.id !== "change-password") }
        );

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + Spacing.section }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Profile card -- warm, editorial ── */}
        <View style={styles.profileCard}>
          {/* Initials avatar */}
          <View style={styles.profileAvatarWrap}>
            <Avatar uri={auth.avatarUrl} initials={signedIn ? auth.initials : undefined} size={56} />
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{auth.displayName}</Text>
            <Text style={styles.profileEmail}>
              {signedIn ? auth.user?.email : "Not signed in · data stays on this device"}
            </Text>
            {signedIn ? (
              <Text style={styles.profileEmail}>
                {sync.state === "syncing"
                  ? "Syncing…"
                  : sync.state === "offline"
                  ? `Offline · ${pluralize(sync.pending, "change")} waiting`
                  : sync.state === "error"
                  ? "Sync failed · will retry"
                  : sync.pending > 0
                  ? `${pluralize(sync.pending, "change")} waiting`
                  : "All changes synced"}
              </Text>
            ) : null}
            <View style={styles.profileXpRow}>
              <Ionicons name="star" size={12} color={Colors.warning} />
              <Text style={styles.profileXp}>{(stats?.xpTotal ?? 0).toLocaleString("en-US")} XP</Text>
              <View style={styles.profileXpDivider} />
              <Ionicons name="flame" size={12} color={Colors.primary} />
              <Text style={styles.profileStreak}>{stats?.streak ?? 0}-day streak</Text>
            </View>
          </View>
          <TouchableOpacity
            id="settings-edit-profile"
            style={styles.profileEditButton}
            onPress={() => router.push(signedIn ? "/profile" : "/(auth)/sign-in")}
            accessibilityRole="button"
            accessibilityLabel={signedIn ? "Edit profile" : "Sign in"}
            activeOpacity={0.8}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="pencil-outline" size={18} color={Colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* ── Sections ── */}
        {visibleSections.map((section) => (
          <SettingsSection
            key={section.title}
            title={section.title}
            rows={section.rows}
          />
        ))}

        <OptionSheet
          visible={sheet === "theme"}
          title="Theme"
          selected={themePreference}
          options={[
            { value: "system", label: "System", description: "Match your phone", icon: "phone-portrait-outline" },
            { value: "light", label: "Light", description: "Warm cream", icon: "sunny-outline" },
            { value: "dark", label: "Dark", description: "Easy on the eyes at night", icon: "moon-outline" },
          ]}
          onSelect={(p: ThemePreference) => setThemePreference(p)}
          onClose={() => setSheet(null)}
        />
        <OptionSheet
          visible={sheet === "session"}
          title="Default session length"
          selected={String(sessionMinutes)}
          options={SESSION_LENGTHS.map((m) => ({ value: String(m), label: `${m} minutes` }))}
          onSelect={(v) => chooseSessionLength(Number(v))}
          onClose={() => setSheet(null)}
        />

        <OptionSheet
          visible={sheet === "water"}
          title="Daily water goal"
          selected={String(waterGoal)}
          options={[4, 6, 8, 10, 12].map((g) => ({ value: String(g), label: `${g} glasses` }))}
          onSelect={(v) => {
            const r = validate.waterGoal(Number(v));
            if (!r.ok) return;
            preferences.setWaterGoal(r.value);
            setWaterGoal(r.value);
            showToast(`Water goal: ${r.value} glasses`);
          }}
          onClose={() => setSheet(null)}
        />
        <OptionSheet
          visible={sheet === "workday"}
          title="When does your workday end?"
          selected={workdayEnd}
          options={["16:00", "17:00", "18:00", "19:00", "20:00", "22:00"].map((t) => ({ value: t, label: t }))}
          onSelect={(t) => {
            preferences.setWorkdayEnd(t);
            setWorkdayEnd(t);
          }}
          onClose={() => setSheet(null)}
        />

        <OptionSheet<ExportFormat>
          visible={sheet === "export"}
          title="Export my data"
          options={[
            { value: "markdown", label: "Markdown", description: "Checklists by project, for Obsidian or Notion", icon: "document-text-outline" },
            { value: "csv", label: "CSV", description: "Tasks as a spreadsheet", icon: "grid-outline" },
            { value: "json", label: "JSON", description: "Everything, for developers", icon: "code-slash-outline" },
          ]}
          onSelect={(f) => {
            shareExport(f).catch(() => showToast({ tone: "error", message: "Export failed. Try again." }));
          }}
          onClose={() => setSheet(null)}
        />

        {/* ── Version footer ── */}
        <Text style={styles.versionText}>Flow v{APP_VERSION}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.section,
    gap: Spacing.lg,
  },

  // Profile card
  profileCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xxl,
    padding: Spacing.xl,
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.base,
    marginBottom: Spacing.sm,
    ...Shadows.sm,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  profileAvatarWrap: {
    position: "relative",
  },
  profileAvatar: {
    width: 64,
    height: 64,
    borderRadius: Radius.full,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: Colors.primaryMuted,
  },
  profileAvatarInitials: {
    fontFamily: FontFamily.headingBold,
    fontSize: FontSize.xl,
    color: Colors.textOnDark,
  },
  profileInfo: {
    flex: 1,
    gap: 4,
  },
  profileName: {
    fontFamily: FontFamily.headingSemiBold,
    fontSize: FontSize.lg,
    color: Colors.textPrimary,
  },
  profileEmail: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.sm,
    color: Colors.textTertiary,
  },
  profileXpRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    marginTop: 4,
  },
  profileXp: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  profileXpDivider: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: Colors.textTertiary,
  },
  profileStreak: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  profileEditButton: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Colors.backgroundSecondary,
    justifyContent: "center",
    alignItems: "center",
  },

  // Sections
  section: {
    gap: Spacing.sm,
  },
  sectionTitle: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
    letterSpacing: 1.5,
    paddingLeft: Spacing.xs,
  },
  sectionCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    overflow: "hidden",
    ...Shadows.xs,
  },

  // Row
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
    minHeight: 52,
  },
  rowDivider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginLeft: Spacing.base + 38 + Spacing.md,
  },
  rowIconWrap: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  rowContent: {
    flex: 1,
    gap: 2,
  },
  rowLabel: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: FontSize.base,
    color: Colors.textPrimary,
  },
  rowLabelDestructive: {
    color: Colors.error,
  },
  rowSublabel: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
  },
  rowValueText: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.sm,
    color: Colors.textTertiary,
  },

  // Version
  versionText: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
    textAlign: "center",
    marginTop: Spacing.sm,
  },
});
