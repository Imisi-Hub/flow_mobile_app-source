/**
 * haptics.ts
 * Small, consistent tactile feedback. Every call is fire-and-forget and
 * silently does nothing where haptics are unavailable (web, some emulators).
 */
import * as Haptics from "expo-haptics";

const safe = (p: Promise<void>) => {
  p.catch(() => {});
};

export const haptic = {
  /** Chip / tab / picker changes. */
  select: () => safe(Haptics.selectionAsync()),
  /** Button presses, swipe thresholds, timer ticks. */
  tap: () => safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** Starting a focus block, holding to quit. */
  firm: () => safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  /** Task completed, session finished, item created. */
  success: () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  /** Invalid input. */
  warn: () => safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
