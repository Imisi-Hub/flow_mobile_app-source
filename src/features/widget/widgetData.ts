/** Today's data for the home-screen widget, straight from SQLite (works headless). */
import { Palettes } from "@/src/constants/theme";
import { domainKeyResolver, sortTasks, toTask } from "@/src/data/model";
import * as repo from "@/src/data/repo";
import type { WidgetData } from "./TodayWidget";

const QUADRANT_KEY = { Q1: "quadrantQ1", Q2: "quadrantQ2", Q3: "quadrantQ3", Q4: "quadrantQ4" } as const;

export function loadWidgetData(): WidgetData {
  const today = new Date();
  const domainOf = domainKeyResolver(repo.listDomains());
  const todays = repo.listTasks().map((r) => toTask(r, domainOf, today)).filter((t) => t.today);
  const open = sortTasks(todays.filter((t) => !t.done));
  return {
    done: todays.filter((t) => t.done).length,
    total: todays.length,
    tasks: open.slice(0, 3).map((t) => ({
      id: t.id,
      title: t.title,
      time: t.time,
      quadrantColor: {
        light: Palettes.light[QUADRANT_KEY[t.quadrant]],
        dark: Palettes.dark[QUADRANT_KEY[t.quadrant]],
      },
    })),
  };
}
