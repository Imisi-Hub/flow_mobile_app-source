/**
 * Onboarding state. New installs get the 3-step setup once; people who
 * already used Flow (finished the old tour or have tasks) skip it.
 */
import { getKv, setKv } from "@/src/lib/sqlite";
import { hasAnyTasks } from "@/src/data/demoSeed";

const KEY = "onboarding.done";

export function needsOnboarding(): boolean {
  if (getKv(KEY) === "1") return false;
  if (getKv("tour.completedVersion") || hasAnyTasks()) {
    setKv(KEY, "1");
    return false;
  }
  return true;
}

export function finishOnboarding() {
  setKv(KEY, "1");
}
