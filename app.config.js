/**
 * @param {import('expo/config').ConfigContext} context
 * @returns {import('expo/config').ExpoConfig}
 */
module.exports = ({ config }) => ({
  ...config,
  name: "Flow",
  slug: "flow",
  version: "0.1.0", // pre-launch; 1.0 is the public release
  orientation: "portrait",
  icon: "./assets/icon.png",
  scheme: "flow",
  // Follows the system; Settings → Appearance can force light or dark
  userInterfaceStyle: "automatic",
  ios: {
    supportsTablet: false,
    bundleIdentifier: "com.imisihub.flow",
  },
  android: {
    package: "com.imisihub.flow",
    // Flow drop on brand terracotta; content sits inside the adaptive safe zone
    adaptiveIcon: {
      foregroundImage: "./assets/android-icon-foreground.png",
      backgroundImage: "./assets/android-icon-background.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
      backgroundColor: "#C66639",
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    bundler: "metro",
    output: "static",
    favicon: "./assets/favicon.png",
  },
  plugins: [
    "expo-router",
    "expo-sqlite",
    "expo-font",
    "expo-system-ui",
    "expo-secure-store",
    [
      "expo-local-authentication",
      {
        faceIDPermission:
          "Allow Flow to use Face ID for secure authentication.",
      },
    ],
    [
      "react-native-android-widget",
      {
        widgets: [
          {
            name: "Today",
            label: "Flow · Today",
            description: "Your next three tasks and quick capture",
            minWidth: "250dp",
            minHeight: "110dp",
            targetCellWidth: 4,
            targetCellHeight: 2,
            resizeMode: "horizontal|vertical",
            updatePeriodMillis: 1800000,
          },
        ],
      },
    ],
    [
      "expo-calendar",
      {
        calendarPermission:
          "Flow shows your meetings next to your tasks and can block focus time in your calendar.",
      },
    ],
    [
      "expo-notifications",
      {
        icon: "./assets/notification-icon.png",
        color: "#C0603C",
        defaultChannel: "default",
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    ...config.extra,
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  },
});
