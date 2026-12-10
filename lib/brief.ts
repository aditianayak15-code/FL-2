import type { Point } from "./types";

export interface BriefChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface BriefOutput {
  title: string;
  lines: Array<{ kind: "heading" | "item" | "note"; text: string }>;
  markdown: string;
  checklist: BriefChecklistItem[];
}

const TO_BE_CONFIRMED = "To be confirmed";

function quoteSentence(point: Point): string {
  return point.quotes.length > 0 ? `Client's words: "${point.quotes[0].text.trim()}"` : "";
}

export function buildBrief(points: Point[], projectName: string): BriefOutput {
  const confirmed = points.filter((p) => p.label === "Confirmed" && p.readings.length === 1);
  const open = points.filter((p) => p.label !== "Confirmed");

  const lines: Array<{ kind: "heading" | "item" | "note"; text: string }> = [];
  const md: string[] = [];

  lines.push({ kind: "heading", text: "Confirmed" });
  md.push("# Project brief", "", `**Project:** ${projectName}`, "", "## Confirmed");

  for (const point of confirmed) {
    const reading = point.readings[0].trim();
    lines.push({ kind: "item", text: `${point.name}: ${reading}` });
    md.push(`- **${point.name}:** ${reading}`);
    const quote = quoteSentence(point);
    if (quote) md.push(`  > ${quote}`);
  }

  if (confirmed.length === 0) {
    lines.push({ kind: "note", text: "Nothing is confirmed yet." });
    md.push("- Nothing is confirmed yet.");
  }

  lines.push({ kind: "heading", text: "Open" });
  md.push("", "## Still to settle");

  for (const point of open) {
    lines.push({ kind: "item", text: `${point.name}: ${TO_BE_CONFIRMED}` });
    md.push(`- **${point.name}:** ${TO_BE_CONFIRMED}`);
    md.push(`  - Question: ${point.question}`);
  }

  if (open.length === 0) {
    lines.push({ kind: "note", text: "No open points. The message is clear." });
    md.push("- No open points.");
  }

  md.push(
    "",
    "## Before work starts",
    "",
    "- Agree the price and the payment dates in writing.",
    "- Agree who supplies text and images.",
    "- Agree what 'done' means.",
    "- Agree the number of revision rounds.",
    "- Confirm the deadline and what happens if it moves.",
  );

  const checklist: BriefChecklistItem[] = [
    ...confirmed.slice(0, 5).map((point) => ({
      id: `ok-${point.id}`,
      text: `${point.name} agreed: ${point.readings[0].trim()}`,
      done: true,
    })),
    ...open.slice(0, 5).map((point) => ({
      id: `ask-${point.id}`,
      text: `Ask: ${point.question}`,
      done: false,
    })),
    { id: "check-price", text: "Price and payment dates are in writing.", done: false },
    { id: "check-done", text: "'Done' is defined and accepted by both sides.", done: false },
  ];

  const title = `${projectName} — project brief`;

  return { title, lines, markdown: md.join("\n"), checklist };
}

/** Pick a short project name from the message, for the brief title. */
export function projectNameFrom(message: string): string {
  const parts = message
    .split(/[\n.!?]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  const pick = parts.find((part) => part.length >= 8 && part.length <= 70);
  if (pick) return pick;

  const first = parts[0] ?? "";
  return first.length > 70 ? `${first.slice(0, 67).trim()}…` : "Project";
}
