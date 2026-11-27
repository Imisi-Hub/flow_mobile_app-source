// Flow Design Tokens
// "The Tactile Sanctuary" -- warm, grounded, and alive.
// Inspired by natural materials: terracotta, cream linen, sage, aged wood.

// Colors
// Light is the daytime default; Dark mirrors every key (see DarkColors).

const LightColors = {
  // Primary -- warm burnt-orange / terracotta
  primary: "#C0603C",
  primaryLight: "#D4855E",
  primaryDark: "#9A4A2C",
  primaryMuted: "#F0D9CE", // very light terracotta tint for backgrounds
  primaryText: "#9A4A2C",  // terracotta for text -- AA on white, cream and primaryMuted
  primarySurface: "#AE5634", // hero cards carrying cream text (4.6:1, primary is 3.9:1)

  // Background -- warm cream / off-white linen
  background: "#FAF6F0",
  backgroundSecondary: "#F3EDE4",
  surface: "#FFFFFF",
  surfaceWarm: "#FDF8F3",
  surfaceElevated: "#FFFCF8",

  // Accent -- sage green (Personal category)
  sage: "#7A9E7E",
  sageLight: "#A8C5AB",
  sageDark: "#5A7D5D",
  sageMuted: "#DCE9DD",

  // Secondary -- muted warm browns
  // Contrast on background/surface: primary ~15:1, secondary ~7.5:1, tertiary ~5:1.
  textPrimary: "#2C1E14",      // deep warm brown for headings
  textSecondary: "#664A36",    // medium muted brown for body
  textTertiary: "#806246",     // warm tan for captions -- still AA for meaningful text
  textDisabled: "#B09070",     // decorative only: placeholders, disabled, future days (fails AA)
  textOnDark: "#FAF6F0",       // cream text on dark backgrounds
  textOnPrimary: "#FAF6F0",    // alias for clarity

  // Domain colors -- dots, checkboxes, progress bars (>= 3:1 on white)
  // Work is slate so terracotta stays reserved for brand + primary action.
  domainWork: "#4F6878",       // slate
  domainPersonal: "#5A7D5D",   // deep sage
  domainFamily: "#A87B48",     // caramel

  // Status
  success: "#5A8A5A",
  warning: "#C49A2C",
  error: "#B84848",
  info: "#4A7A9E",
  gold: "#94701A",          // leaderboard #1 -- AA on white (warning is decorative-only)

  // Quadrant colors (Priority Matrix) -- tag text on the matching *Bg tint (>= 4.5:1)
  quadrantQ1: "#9E3B46",   // Urgent + Important -- rosewood (Do Now)
  quadrantQ1Bg: "#F3E7E9",
  quadrantQ2: "#6E5082",   // Not Urgent + Important -- plum (Schedule)
  quadrantQ2Bg: "#EEEAF0",
  quadrantQ3: "#7D5F14",   // Urgent + Not Important -- ochre (Delegate)
  quadrantQ3Bg: "#EFECE3",
  quadrantQ4: "#6B6157",   // Not Urgent + Not Important -- stone (Eliminate)
  quadrantQ4Bg: "#EDECEB",

  // Chart palette (data visualization, Streaks-style two-tone)
  chartFill: "#B5876A",    // clay -- past days
  chartToday: "#7A4E33",   // deep clay -- today's bar / heatmap outline
  chartFillLight: "#F0D9CE",
  chartFillAlt: "#7A9E7E",
  chartFillAltLight: "#DCE9DD",
  chartGrid: "#EDE4D8",
  chartTrack: "#F0E8DC",

  // Neutral
  border: "#E8DDD0",
  borderLight: "#F0E8DC",
  divider: "#EDE4D8",
  shadow: "#2C1E14",        // shadow color (use with low opacity)

  // Transparent
  overlay: "rgba(44, 30, 20, 0.4)",
  shimmer: "rgba(250, 246, 240, 0.8)",

  // Focus-mode dark surface
  focusDark: "#1E120C",
  focusDarkSurface: "#2C1E14",
  focusDarkMuted: "#3D2A1C",
  focusTextSecondary: "#C9B8A8", // ~9:1 on focusDark
  focusTextMuted: "#A8968A",     // ~5.7:1 on focusDarkSurface -- smallest legible text
} as const;

export type Palette = { readonly [K in keyof typeof LightColors]: string };
export type ColorScheme = "light" | "dark";

// Warm night palette: espresso surfaces, cream text, terracotta kept for
// brand fills (cream text on #C0603C stays 3.9:1, large-text AA) and a
// lighter terracotta for text/icons on dark backgrounds.
const DarkColors: Palette = {
  primary: "#C0603C",
  primaryLight: "#E0A07D",
  primaryDark: "#9A4A2C",
  primaryMuted: "#3A2419",
  primaryText: "#EBA885",
  primarySurface: "#9A4A2C",

  background: "#15100C",
  backgroundSecondary: "#1F1712",
  surface: "#241A14",
  surfaceWarm: "#291E17",
  surfaceElevated: "#2E231B",

  sage: "#8DB391",
  sageLight: "#A8C5AB",
  sageDark: "#7FA582",
  sageMuted: "#233026",

  textPrimary: "#F5EDE3",
  textSecondary: "#D6C4B3",
  textTertiary: "#B39D89",
  textDisabled: "#7A6656",
  textOnDark: "#FAF6F0",
  textOnPrimary: "#FAF6F0",

  domainWork: "#8BA4B5",
  domainPersonal: "#8DB391",
  domainFamily: "#D0A26C",

  success: "#7DB07D",
  warning: "#D9B04A",
  error: "#E07A7A",
  info: "#7FAACB",
  gold: "#D9B04A",

  quadrantQ1: "#E9909A",
  quadrantQ1Bg: "#3A1E22",
  quadrantQ2: "#C2A6D6",
  quadrantQ2Bg: "#2C2333",
  quadrantQ3: "#D9B860",
  quadrantQ3Bg: "#30291A",
  quadrantQ4: "#BDB2A6",
  quadrantQ4Bg: "#2B2723",

  chartFill: "#9C7259",
  chartToday: "#E0A07D",
  chartFillLight: "#3A2419",
  chartFillAlt: "#8DB391",
  chartFillAltLight: "#233026",
  chartGrid: "#332820",
  chartTrack: "#2E241C",

  border: "#3A2D24",
  borderLight: "#2F241C",
  divider: "#33271F",
  shadow: "#000000",

  overlay: "rgba(0, 0, 0, 0.55)",
  shimmer: "rgba(36, 26, 20, 0.8)",

  focusDark: "#100B08",
  focusDarkSurface: "#1F1611",
  focusDarkMuted: "#33251C",
  focusTextSecondary: "#C9B8A8",
  focusTextMuted: "#A8968A",
};

export const Palettes: Record<ColorScheme, Palette> = { light: LightColors, dark: DarkColors };

// The palette in use right now. ThemeProvider sets it before its children
// render, so module-level helpers (taxonomy colours, TextStyles) and the
// `Colors` proxy below always resolve against the active theme.
let activePalette: Palette = LightColors;
export function setActiveScheme(scheme: ColorScheme) {
  activePalette = Palettes[scheme];
}

/**
 * Colours of the active theme. Inside components prefer
 * `const { Colors, styles } = useTheme(makeStyles)` so the component
 * re-renders when the theme changes.
 */
export const Colors: Palette = new Proxy(LightColors as Palette, {
  get: (_target, key: string) => activePalette[key as keyof Palette],
});

// Typography

export const FontFamily = {
  // Headings: Lexend -- bold, slightly condensed, highly legible
  headingBold: "Lexend_700Bold",
  headingSemiBold: "Lexend_600SemiBold",
  headingMedium: "Lexend_500Medium",
  headingRegular: "Lexend_400Regular",

  // Body: Plus Jakarta Sans -- clean, modern, warm
  bodyBold: "PlusJakartaSans_700Bold",
  bodySemiBold: "PlusJakartaSans_600SemiBold",
  bodyMedium: "PlusJakartaSans_500Medium",
  bodyRegular: "PlusJakartaSans_400Regular",

  // Fallbacks (system fonts used until custom fonts load)
  fallbackHeading: "System",
  fallbackBody: "System",
} as const;

export const FontSize = {
  xs: 11,
  sm: 13,
  base: 16,     // body default
  md: 18,
  lg: 20,
  xl: 24,
  xxl: 28,
  xxxl: 34,
  display: 40,
  hero: 56,     // Pomodoro timer face
} as const;

export const LineHeight = {
  tight: 1.2,
  snug: 1.35,
  normal: 1.5,
  relaxed: 1.65,
  loose: 1.8,
} as const;

export const LetterSpacing = {
  tighter: -0.5,
  tight: -0.25,
  normal: 0,
  wide: 0.5,
  wider: 1,
  widest: 2,
} as const;

// Prebuilt text styles
export const TextStyles = {
  displayBold: {
    fontFamily: FontFamily.headingBold,
    fontSize: FontSize.display,
    lineHeight: FontSize.display * LineHeight.tight,
    letterSpacing: LetterSpacing.tighter,
    get color() { return activePalette.textPrimary; },
  },
  h1: {
    fontFamily: FontFamily.headingBold,
    fontSize: FontSize.xxxl,
    lineHeight: FontSize.xxxl * LineHeight.snug,
    letterSpacing: LetterSpacing.tight,
    get color() { return activePalette.textPrimary; },
  },
  h2: {
    fontFamily: FontFamily.headingSemiBold,
    fontSize: FontSize.xxl,
    lineHeight: FontSize.xxl * LineHeight.snug,
    letterSpacing: LetterSpacing.tight,
    get color() { return activePalette.textPrimary; },
  },
  h3: {
    fontFamily: FontFamily.headingSemiBold,
    fontSize: FontSize.xl,
    lineHeight: FontSize.xl * LineHeight.normal,
    get color() { return activePalette.textPrimary; },
  },
  h4: {
    fontFamily: FontFamily.headingMedium,
    fontSize: FontSize.lg,
    lineHeight: FontSize.lg * LineHeight.normal,
    get color() { return activePalette.textPrimary; },
  },
  bodyLarge: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.md,
    lineHeight: FontSize.md * LineHeight.normal,
    get color() { return activePalette.textSecondary; },
  },
  body: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.base,
    lineHeight: FontSize.base * LineHeight.normal,
    get color() { return activePalette.textSecondary; },
  },
  bodySmall: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.sm,
    lineHeight: FontSize.sm * LineHeight.normal,
    get color() { return activePalette.textTertiary; },
  },
  label: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.sm,
    lineHeight: FontSize.sm * LineHeight.snug,
    letterSpacing: LetterSpacing.wide,
    get color() { return activePalette.textSecondary; },
  },
  caption: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: FontSize.xs,
    lineHeight: FontSize.xs * LineHeight.normal,
    get color() { return activePalette.textTertiary; },
  },
  button: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.base,
    lineHeight: FontSize.base * LineHeight.tight,
    letterSpacing: LetterSpacing.wide,
  },
  overline: {
    fontFamily: FontFamily.bodySemiBold,
    fontSize: FontSize.xs,
    letterSpacing: LetterSpacing.widest,
    get color() { return activePalette.textTertiary; },
  },
} as const;

// Spacing

export const Spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
  section: 48,
  page: 64,
} as const;

// Border Radius
// Soft, rounded shapes -- "no hard edges, tactile feel"

export const Radius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,   // cards, primary buttons
  xxl: 32,  // bottom sheets, large cards
  pill: 100,
  full: 9999,
} as const;

// Shadows
// Soft/diffuse -- low opacity, large blur, minimal offset

export const Shadows = {
  none: {
    shadowColor: "transparent",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  // Subtle card lift
  xs: {
    shadowColor: "#2C1E14",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  // Default card
  sm: {
    shadowColor: "#2C1E14",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  // Floating elements
  md: {
    shadowColor: "#2C1E14",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  // Modals, sheets
  lg: {
    shadowColor: "#2C1E14",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.10,
    shadowRadius: 24,
    elevation: 8,
  },
  // Hero elements
  xl: {
    shadowColor: "#2C1E14",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 32,
    elevation: 12,
  },
} as const;

// Animation
// Spring configs for Reanimated -- platform-native feel

export const Animation = {
  duration: {
    instant: 100,
    fast: 200,
    normal: 300,
    slow: 500,
    verySlow: 800,
  },
  easing: {
    standard: "ease-in-out",
    decelerate: "ease-out",
    accelerate: "ease-in",
    spring: "spring",
  },
  // Reanimated withSpring configs
  spring: {
    // Snappy task completion -- swipe/tap feedback
    snappy: {
      damping: 18,
      stiffness: 280,
      mass: 0.8,
    },
    // Gentle entrance of cards/sections
    gentle: {
      damping: 22,
      stiffness: 180,
      mass: 1.0,
    },
    // Timer ring breath pulse
    breath: {
      damping: 28,
      stiffness: 120,
      mass: 1.2,
    },
    // Button press feedback
    press: {
      damping: 15,
      stiffness: 350,
      mass: 0.6,
    },
  },
} as const;

// Z-Index

export const ZIndex = {
  base: 0,
  card: 10,
  header: 100,
  modal: 200,
  toast: 300,
  tooltip: 400,
} as const;

// Theme Export

const Theme = {
  Colors,
  FontFamily,
  FontSize,
  LineHeight,
  LetterSpacing,
  TextStyles,
  Spacing,
  Radius,
  Shadows,
  Animation,
  ZIndex,
} as const;

export default Theme;
