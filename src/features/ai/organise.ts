/**
 * organise.ts
 * Turns a brain dump into tasks. Uses the local organiser (offline, free);
 * the Flow API's AI organiser is tried first when it is available.
 */
import { organiseLocally, type DumpItem } from "@/src/lib/brainDump";

export type OrganiseResult = { items: DumpItem[]; source: "ai" | "local"; note?: string };

export async function organiseDump(text: string): Promise<OrganiseResult> {
  return { items: organiseLocally(text), source: "local" };
}
