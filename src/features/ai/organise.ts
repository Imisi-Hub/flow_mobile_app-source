/**
 * organise.ts
 * Turns a brain dump into tasks. Signed in, the Flow API's AI organiser runs
 * first (structured output, daily allowance); guests, offline use, an empty
 * allowance or any error fall back to the local organiser, which is free and
 * works in airplane mode. The note tells the user which one ran.
 */
import { organiseLocally, type DumpItem } from "@/src/lib/brainDump";
import { api, ApiRequestError } from "@/src/lib/api";
import { dateKey } from "@/src/lib/dates";
import { analytics } from "@/src/lib/analytics";

export type OrganiseResult = { items: DumpItem[]; source: "ai" | "local"; note?: string };

export async function organiseDump(text: string): Promise<OrganiseResult> {
  const today = dateKey(new Date());
  try {
    const { tasks } = await api.brainDump(text, today);
    analytics.track("brain_dump_organised", { source: "ai", tasks: tasks.length });
    return {
      source: "ai",
      note: "Organised with AI",
      items: tasks.map((t, i) => ({
        id: `ai-${i}`,
        include: true,
        title: t.title,
        quadrant: t.quadrant,
        tag: t.domain,
        estimateMinutes: t.estimateMinutes ?? undefined,
        plannedFor: t.plannedFor,
        time: t.time ?? undefined,
        subtasks: t.subtasks,
        chips: [],
      })),
    };
  } catch (err) {
    const items = organiseLocally(text);
    analytics.track("brain_dump_organised", { source: "local", tasks: items.length });
    const code = err instanceof ApiRequestError ? err.code : "internal";
    const note =
      code === "signed_out"
        ? "Organised on your phone · sign in for AI organising"
        : code === "rate_limited"
        ? "Today's AI allowance is used up · organised on your phone"
        : code === "offline"
        ? "Offline · organised on your phone"
        : "Organised on your phone";
    return { items, source: "local", note };
  }
}
