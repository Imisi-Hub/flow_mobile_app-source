/** Deep link target (flow://capture, used by the home-screen widget): opens quick capture over Today. */
import { useEffect } from "react";
import { router } from "expo-router";
import { useQuickCapture } from "@/src/features/capture/QuickCapture";

export default function CaptureLink() {
  const capture = useQuickCapture();
  useEffect(() => {
    router.replace("/(tabs)/dashboard");
    capture.open();
  }, [capture]);
  return null;
}
