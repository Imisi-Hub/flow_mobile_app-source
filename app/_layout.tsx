import React, { useEffect, useState } from "react";
import { Stack } from "expo-router";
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
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { Colors, FontFamily, FontSize } from "@/src/constants/theme";
import { initializeDatabase } from "@/src/lib/sqlite";
import { AuthProvider } from "@/src/features/auth/AuthProvider";
import { SyncProvider } from "@/src/features/sync/SyncProvider";
import { AppLock } from "@/src/features/security/AppLock";
import { TourProvider } from "@/src/features/tour/ProductTour";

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

// Shared header for modal screens (Settings, Task, Project)
const modalOptions = {
  headerShown: true,
  headerStyle: { backgroundColor: Colors.background },
  headerTintColor: Colors.textPrimary,
  headerTitleStyle: {
    fontFamily: FontFamily.headingSemiBold,
    fontSize: FontSize.lg,
  },
  headerShadowVisible: false,
  presentation: "modal",
} as const;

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

  // Local SQLite must be migrated before any screen queries it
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
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <AppLock>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
          <SyncProvider>
          <TourProvider>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="index" options={{ headerShown: false }} />
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="(auth)" options={{ headerShown: false }} />
              <Stack.Screen name="settings" options={{ ...modalOptions, title: "Settings" }} />
              <Stack.Screen name="task-editor" options={{ ...modalOptions, title: "Task" }} />
              <Stack.Screen name="project-editor" options={{ ...modalOptions, title: "Project" }} />
              <Stack.Screen name="profile" options={{ ...modalOptions, title: "Profile" }} />
            </Stack>
          </TourProvider>
          </SyncProvider>
          </AuthProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
      </AppLock>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.background,
  },
});
