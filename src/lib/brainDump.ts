/**
 * brainDump.ts
 * Local (offline, free) brain-dump organiser: splits a messy stream of
 * thoughts into tasks and parses each one with quickAdd. The AI organiser
 * (API v1 /ai/brain-dump) returns the same shape and is used when available.
 */
import type { Quadrant } from "@/src/constants/taxonomy";
import { parseQuickAdd, type QuickAddResult } from "./quickAdd";

export type DumpItem = QuickAddResult & { id: string; include: boolean; subtasks?: string[] };

const URGENT = /\b(asap|urgent|today|tonight|now|before|deadline|fix|bug|broken|overdue)\b/i;
const LOW = /\b(maybe|someday|eventually|nice to have|if time)\b/i;

export function splitDump(text: string): string[] {
  return text
    .split(/\r?\n|;|•|(?:,\s+(?=[A-Za-z]))|\s+and then\s+/)
    .map((s) => s.replace(/^\s*(?:[-*]|\d+[.)])\s*/, "").trim())
    .filter((s) => s.length > 1);
}

/** Priority guess when no !1..!4 was given. */
export function guessQuadrant(text: string): Quadrant {
  if (URGENT.test(text)) return "Q1";
  if (LOW.test(text)) return "Q4";
  return "Q2";
}

export function organiseLocally(text: string, now = new Date()): DumpItem[] {
  return splitDump(text).map((line, i) => {
    const parsed = parseQuickAdd(line, now);
    const title = parsed.title.replace(/\s+(before|by|at|on|until)$/i, "");
    return {
      ...parsed,
      title,
      quadrant: parsed.quadrant ?? guessQuadrant(line),
      id: `local-${i}`,
      include: title.length > 0,
    };
  });
}
