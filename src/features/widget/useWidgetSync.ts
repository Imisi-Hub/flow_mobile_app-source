/** Keeps the home-screen widget in step with the app (debounced, Android only). */
import { useEffect } from "react";
import { Platform } from "react-native";
import { requestWidgetUpdate } from "react-native-android-widget";
import { onLocalChange } from "@/src/data/repo";
import { todayWidget } from "./TodayWidget";
import { loadWidgetData } from "./widgetData";

export function updateTodayWidget() {
  if (Platform.OS !== "android") return;
  requestWidgetUpdate({ widgetName: "Today", renderWidget: () => todayWidget(loadWidgetData()) }).catch(() => {});
}

export function useWidgetSync() {
  useEffect(() => {
    if (Platform.OS !== "android") return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(updateTodayWidget, 800);
    };
    schedule();
    const unsubscribe = onLocalChange(schedule);
    return () => {
      unsubscribe();
      if (timer) clearTimeout(timer);
    };
  }, []);
}
