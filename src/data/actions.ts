import type { Task } from "./model";
import { setTaskDone } from "./repo";
import { haptic } from "@/src/lib/haptics";
import { showToast } from "@/src/components/Toast";
import { formatDayLabel } from "@/src/lib/dates";

/** Flip a task between open and completed (TaskRow onToggle). */
export function toggleTask(task: Task) {
  if (!task.done) haptic.success();
  else haptic.tap();
  const { nextDay } = setTaskDone(task.id, !task.done);
  if (nextDay) showToast({ message: `Done · repeats ${formatDayLabel(nextDay).toLowerCase()}`, icon: "repeat" });
}
