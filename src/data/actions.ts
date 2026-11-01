import type { Task } from "./model";
import { setTaskDone } from "./repo";

/** Flip a task between open and completed (TaskRow onToggle). */
export function toggleTask(task: Task) {
  setTaskDone(task.id, !task.done);
}
