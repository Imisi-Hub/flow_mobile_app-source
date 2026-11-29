/**
 * Avatar.tsx
 * Profile picture with graceful fallbacks: the account photo (e.g. from
 * Google sign-in) -> initials -> a person icon for guests. A photo that fails
 * to load falls back to initials instead of showing a broken image.
 */
import React, { useState } from "react";
import { View, Text, Image, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { FontFamily, Radius, type Palette } from "@/src/constants/theme";
import { useTheme } from "@/src/features/theme/ThemeProvider";

export function Avatar({ uri, initials, size = 44 }: { uri?: string | null; initials?: string; size?: number }) {
  const { Colors, styles } = useTheme(makeStyles);
  const [failed, setFailed] = useState(false);
  const box = { width: size, height: size, borderRadius: size / 2 };

  if (uri && !failed) {
    return (
      <Image
        source={{ uri }}
        style={[styles.image, box]}
        onError={() => setFailed(true)}
        accessibilityIgnoresInvertColors
        accessible={false}
      />
    );
  }
  return (
    <View style={[styles.fallback, box]}>
      {initials ? (
        <Text style={[styles.initials, { fontSize: size * 0.36 }]}>{initials}</Text>
      ) : (
        <Ionicons name="person-outline" size={size * 0.45} color={Colors.textOnPrimary} />
      )}
    </View>
  );
}

const makeStyles = (Colors: Palette) =>
  StyleSheet.create({
    image: { backgroundColor: Colors.backgroundSecondary },
    fallback: { backgroundColor: Colors.primary, justifyContent: "center", alignItems: "center", borderRadius: Radius.full },
    initials: { fontFamily: FontFamily.headingBold, color: Colors.textOnPrimary },
  });
