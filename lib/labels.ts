import type { QuoteHit } from "./quotes";

export type Label = "Confirmed" | "Unclear" | "Missing";

/**
 * Fixed rules. The AI never decides a label.
 * - 0 supported readings -> Missing
 * - 1 supported reading  -> Confirmed
 * - 2+ readings          -> Unclear
 * A reading only counts when a real quote backs it.
 */
export function labelFor(readings: string[], quotes: QuoteHit[]): Label {
  const usable = readings.filter((r) => typeof r === "string" && r.trim().length > 0);
  if (usable.length === 0) return "Missing";
  if (quotes.length === 0) return "Unclear";
  if (usable.length === 1) return "Confirmed";
  return "Unclear";
}

