/**
 * Headless handler for the home-screen widget (runs without the app UI):
 * renders on add / update / resize, and completes a task from the widget.
 * Changes made here are marked dirty and sync the next time Flow opens.
 */
import type { WidgetTaskHandlerProps } from "react-native-android-widget";
import { initializeDatabase } from "@/src/lib/sqlite";
import { restoreOwner, setTaskDone } from "@/src/data/repo";
import { todayWidget } from "./TodayWidget";
import { loadWidgetData } from "./widgetData";

export async function widgetTaskHandler({ widgetAction, clickAction, clickActionData, renderWidget }: WidgetTaskHandlerProps) {
  await initializeDatabase();
  restoreOwner();
  if (widgetAction === "WIDGET_DELETED") return;
  if (widgetAction === "WIDGET_CLICK" && clickAction === "TOGGLE_TASK" && typeof clickActionData?.id === "string") {
    setTaskDone(clickActionData.id, true);
  }
  renderWidget(todayWidget(loadWidgetData()));
}
