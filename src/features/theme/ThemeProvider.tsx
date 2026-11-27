/**
 * ThemeProvider.tsx
 * Light / dark theme. Follows the system setting unless the user picks one
 * in Settings → Appearance (stored per device in kv).
 *
 * Screens build their StyleSheets from the palette:
 *
 *   const makeStyles = (Colors: Palette) => StyleSheet.create({...});
 *   function Screen() {
 *     const { Colors, styles } = useTheme(makeStyles);
 *
 * Styles are cached per factory and scheme, so switching themes costs one
 * StyleSheet.create per screen, not one per render.
 */
import React, { createContext, useContext, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import { ColorScheme, Palette, Palettes, setActiveScheme } from "@/src/constants/theme";
import { getKv, setKv } from "@/src/lib/sqlite";

export type ThemePreference = "system" | ColorScheme;
const KV_KEY = "pref.theme";

type ThemeContextValue = {
  scheme: ColorScheme;
  Colors: Palette;
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readPreference(): ThemePreference {
  const v = getKv(KV_KEY);
  return v === "light" || v === "dark" ? v : "system";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [preference, setPref] = useState<ThemePreference>(readPreference);
  const scheme: ColorScheme = preference === "system" ? (system === "dark" ? "dark" : "light") : preference;

  // Must happen before children render: taxonomy colours and TextStyles read it
  setActiveScheme(scheme);

  const value = useMemo<ThemeContextValue>(
    () => ({
      scheme,
      Colors: Palettes[scheme],
      preference,
      setPreference: (p) => {
        setKv(KV_KEY, p);
        setPref(p);
      },
    }),
    [scheme, preference]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

type StyleFactory<T> = (Colors: Palette) => T;
const styleCache = new WeakMap<StyleFactory<unknown>, Partial<Record<ColorScheme, unknown>>>();

function stylesFor<T>(factory: StyleFactory<T>, scheme: ColorScheme): T {
  let entry = styleCache.get(factory as StyleFactory<unknown>);
  if (!entry) {
    entry = {};
    styleCache.set(factory as StyleFactory<unknown>, entry);
  }
  if (!(scheme in entry)) entry[scheme] = factory(Palettes[scheme]);
  return entry[scheme] as T;
}

export function useTheme(): ThemeContextValue & { styles: undefined };
export function useTheme<T>(makeStyles: StyleFactory<T>): ThemeContextValue & { styles: T };
export function useTheme<T>(makeStyles?: StyleFactory<T>) {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return { ...ctx, styles: makeStyles ? stylesFor(makeStyles, ctx.scheme) : undefined };
}
