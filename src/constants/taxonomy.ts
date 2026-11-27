// Domain + quadrant vocabulary shared by every screen.
// Rule: domain -> dot / checkbox / progress accent, quadrant -> tag colour.

import { Colors } from "./theme";

export type Domain = "work" | "personal" | "family";
export type Quadrant = "Q1" | "Q2" | "Q3" | "Q4";

export const DOMAINS: Domain[] = ["work", "personal", "family"];

// Colours are getters so they follow the active theme (light / dark).
export const DOMAIN_META: Record<Domain, { readonly label: string; readonly color: string }> = {
  work:     { label: "Work",     get color() { return Colors.domainWork; } },
  personal: { label: "Personal", get color() { return Colors.domainPersonal; } },
  family:   { label: "Family",   get color() { return Colors.domainFamily; } },
};

export const QUADRANT_META: Record<
  Quadrant,
  { readonly label: string; readonly color: string; readonly bg: string; readonly rank: number }
> = {
  Q1: { label: "Do Now",    get color() { return Colors.quadrantQ1; }, get bg() { return Colors.quadrantQ1Bg; }, rank: 0 },
  Q2: { label: "Schedule",  get color() { return Colors.quadrantQ2; }, get bg() { return Colors.quadrantQ2Bg; }, rank: 1 },
  Q3: { label: "Delegate",  get color() { return Colors.quadrantQ3; }, get bg() { return Colors.quadrantQ3Bg; }, rank: 2 },
  Q4: { label: "Eliminate", get color() { return Colors.quadrantQ4; }, get bg() { return Colors.quadrantQ4Bg; }, rank: 3 },
};
