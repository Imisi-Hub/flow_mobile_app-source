// Domain + quadrant vocabulary shared by every screen.
// Rule: domain -> dot / checkbox / progress accent, quadrant -> tag colour.

import { Colors } from "./theme";

export type Domain = "work" | "personal" | "family";
export type Quadrant = "Q1" | "Q2" | "Q3" | "Q4";

export const DOMAINS: Domain[] = ["work", "personal", "family"];

export const DOMAIN_META: Record<Domain, { label: string; color: string }> = {
  work:     { label: "Work",     color: Colors.domainWork },
  personal: { label: "Personal", color: Colors.domainPersonal },
  family:   { label: "Family",   color: Colors.domainFamily },
};

export const QUADRANT_META: Record<
  Quadrant,
  { label: string; color: string; bg: string; rank: number }
> = {
  Q1: { label: "Do Now",    color: Colors.quadrantQ1, bg: Colors.quadrantQ1Bg, rank: 0 },
  Q2: { label: "Schedule",  color: Colors.quadrantQ2, bg: Colors.quadrantQ2Bg, rank: 1 },
  Q3: { label: "Delegate",  color: Colors.quadrantQ3, bg: Colors.quadrantQ3Bg, rank: 2 },
  Q4: { label: "Eliminate", color: Colors.quadrantQ4, bg: Colors.quadrantQ4Bg, rank: 3 },
};
