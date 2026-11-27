import type { Task } from "./model";
import { setTaskDone } from "./repo";
import { haptic } from "@/src/lib/haptics";

/** Flip a task between open and completed (TaskRow onToggle). */
export function toggleTask(task: Task) {
  if (!task.done) haptic.success();
  else haptic.tap();
  setTaskDone(task.id, !task.done);
}
