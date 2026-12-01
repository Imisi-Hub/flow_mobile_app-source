import React, { useEffect, useState } from "react";
import { Stack, usePathname } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider , onlineManager } from "@tanstack/react-query";
import NetInfo from "@react-native-community/netinfo";
import {
  useFonts,
  Lexend_400Regular,
  Lexend_500Medium,
  Lexend_600SemiBold,
  Lexend_700Bold,
} from "@expo-google-fonts/lexend";
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { View, ActivityIndicator, StyleSheet, Appearance } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { FontFamily, FontSize, Palettes, type Palette } from "@/src/constants/theme";
import { ThemeProvider, useTheme } from "@/src/features/theme/ThemeProvider";
import { initializeDatabase } from "@/src/lib/sqlite";
import { AuthProvider } from "@/src/features/auth/AuthProvider";
import { SyncProvider } from "@/src/features/sync/SyncProvider";
import { AppLock } from "@/src/features/security/AppLock";
import { TourProvider } from "@/src/features/tour/ProductTour";
import { ToastHost } from "@/src/components/Toast";
import { QuickCaptureProvider } from "@/src/features/capture/QuickCapture";
import { useWidgetSync } from "@/src/features/widget/useWidgetSync";
import { analytics, screenName } from "@/src/lib/analytics";

// ─── TanStack Query Client ────────────────────────────────────────────────────
//
// Configured for offline-first operation:
//   - staleTime: 5 min (don't refetch fresh data)
//   - gcTime: 24 h (keep cached data in memory for a full day)
//   - retry: 3 attempts on failure
//   - refetchOnReconnect: true (auto-sync when network returns)
//
// TODO: Add @tanstack/react-query-persist-client with AsyncStorage in the
//       database-layer feature pass for persistent cache across app restarts.

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,       // 5 minutes
      gcTime: 1000 * 60 * 60 * 24,    // 24 hours
      retry: 3,
      refetchOnReconnect: true,
      refetchOnWindowFocus: false,     // not relevant for mobile
    },
    mutations: {
      retry: 1,
    },
  },
});

// ─── NetInfo → onlineManager bridge ─────────────────────────────────────────
// When the device reconnects, TanStack Query automatically refetches
// all stale queries. This is the "plumbing" for offline support.

onlineManager.setEventListener((setOnline) => {
  return NetInfo.addEventListener((state) => {
    setOnline(!!state.isConnected && !!state.isInternetReachable);
  });
});

// Shared header for modal screens (Settings, Task, Project, ...)
const modalOptions = (Colors: Palette) =>
  ({
    headerShown: true,
    headerStyle: { backgroundColor: Colors.background },
    headerTintColor: Colors.textPrimary,
    headerTitleStyle: {
      fontFamily: FontFamily.headingSemiBold,
      fontSize: FontSize.lg,
    },
    headerShadowVisible: false,
    contentStyle: { backgroundColor: Colors.background },
    presentation: "modal",
  }) as const;

// Before the database is ready there is no stored theme choice yet, so the
// splash follows the system setting.
const bootPalette = Palettes[Appearance.getColorScheme() === "dark" ? "dark" : "light"];

// ─── Root Layout ──────────────────────────────────────────────────────────────

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Lexend_400Regular,
    Lexend_500Medium,
    Lexend_600SemiBold,
    Lexend_700Bold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  // Local SQLite must be migrated before any screen (or the theme) reads it
  const [dbReady, setDbReady] = useState(false);
  useEffect(() => {
    initializeDatabase()
      .catch((err) => {
        console.error("[RootLayout] SQLite init failed:", err);
      })
      .finally(() => setDbReady(true));
  }, []);

  // Hold rendering until fonts and the database are ready
  if (!fontsLoaded || !dbReady) {
    return (
      <View style={[bootStyles.loading, { backgroundColor: bootPalette.background }]}>
        <ActivityIndicator size="large" color={bootPalette.primary} />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={bootStyles.root}>
      <ThemeProvider>
        <AppShell />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

function AppShell() {
  const { Colors, scheme, styles } = useTheme(makeStyles);
  const modal = modalOptions(Colors);
  useWidgetSync();
  const pathname = usePathname();
  useEffect(() => {
    analytics.screen(screenName(pathname));
  }, [pathname]);

  // Window background behind screens and the keyboard follows the theme
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(Colors.background).catch(() => {});
  }, [Colors.background]);

  return (
    <View style={styles.root}>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <AppLock>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
          <SyncProvider>
          <TourProvider>
          <QuickCaptureProvider>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.background } }}>
              <Stack.Screen name="index" options={{ headerShown: false }} />
              <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
              <Stack.Screen name="capture" options={{ headerShown: false, animation: "none" }} />
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="(auth)" options={{ headerShown: false }} />
              <Stack.Screen name="settings" options={{ ...modal, title: "Settings" }} />
              <Stack.Screen name="task-editor" options={{ ...modal, title: "Task" }} />
              <Stack.Screen name="project-editor" options={{ ...modal, title: "Project" }} />
              <Stack.Screen name="profile" options={{ ...modal, title: "Profile" }} />
              <Stack.Screen name="project/[id]" options={{ ...modal, title: "Project" }} />
              <Stack.Screen name="brain-dump" options={{ ...modal, title: "Brain dump" }} />
              <Stack.Screen name="triage" options={{ ...modal, title: "Triage" }} />
              <Stack.Screen name="briefing" options={{ ...modal, title: "Morning briefing" }} />
              <Stack.Screen name="shutdown" options={{ ...modal, title: "Evening shutdown" }} />
            </Stack>
            <ToastHost />
          </QuickCaptureProvider>
          </TourProvider>
          </SyncProvider>
          </AuthProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
      </AppLock>
    </View>
  );
}

const bootStyles = StyleSheet.create({
  root: { flex: 1 },
  loading: { flex: 1, justifyContent: "center", alignItems: "center" },
});

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: Colors.background,
    },
  });
