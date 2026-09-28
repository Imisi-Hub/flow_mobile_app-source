import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Spacing } from "@/src/constants/theme";

// Visible tab bar height above the system navigation area.
export const TAB_BAR_BASE_HEIGHT = 66;
export const TAB_BAR_PADDING_TOP = 6;
export const TAB_BAR_PADDING_BOTTOM = 6;

/**
 * Android under SDK 57 is edge-to-edge: the app draws behind the gesture /
 * 3-button navigation bar, so the tab bar must grow by insets.bottom.
 * Screens use `contentPaddingBottom` so their last item clears the tab bar.
 */
export function useTabBarHeight() {
  const insets = useSafeAreaInsets();
  const height = TAB_BAR_BASE_HEIGHT + insets.bottom;
  return {
    height,
    paddingBottom: TAB_BAR_PADDING_BOTTOM + insets.bottom,
    contentPaddingBottom: height + Spacing.xl,
  };
}
