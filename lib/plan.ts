import { DECISIONS } from "./decisions";
import type { Point } from "./types";

/** Starting hours for a normal build of each decision. Only a guide. */
const HOURS: Record<string, number> = {
  deliverable: 6,
  pages: 14,
  audience: 1,
  content: 4,
  style: 4,
  references: 2,
  integrations: 10,
  deadline: 1,
  budget: 1,
  done: 1,
  revisions: 5,
};

export interface PlanLine {
  id: string;
  name: string;
  status: "Ready to build" | "Settle first" | "Set the terms";
  hours: number;
  value: string;
  question: string;
  cost: number;
}

export interface PlanPhase {
  id: string;
  num: string;
  title: string;
  text: string;
  items: string[];
}

export interface ProjectPlan {
  lines: PlanLine[];
  phases: PlanPhase[];
  hoursReady: number;
  hoursOpen: number;
  blocking: PlanLine[];
  ready: PlanLine[];
  open: PlanLine[];
}

const TERMS = new Set(["budget", "deadline", "done", "revisions"]);

function statusFor(point: Point): PlanLine["status"] {
  if (point.label === "Confirmed") return TERMS.has(point.id) ? "Set the terms" : "Ready to build";
  return "Settle first";
}

export function buildPlan(points: Point[]): ProjectPlan {
  const lines: PlanLine[] = DECISIONS.map((decision) => {
    const point = points.find((entry) => entry.id === decision.id);
    const label = point?.label ?? "Missing";
    const value =
      label === "Confirmed" && point?.readings[0] ? point.readings[0] : "To be confirmed";
    return {
      id: decision.id,
      name: decision.name,
      status: point ? statusFor(point) : "Settle first",
      hours: HOURS[decision.id] ?? 3,
      value,
      question: decision.question,
      cost: decision.cost,
    };
  });

  const ready = lines.filter((line) => line.status !== "Settle first");
  const open = lines.filter((line) => line.status === "Settle first");
  const blocking = open.filter((line) => line.cost >= 4);

  const hoursReady = ready.reduce((sum, line) => sum + line.hours, 0);
  const hoursOpen = open.reduce((sum, line) => sum + line.hours, 0);

  const phases: PlanPhase[] = [
    {
      id: "agree",
      num: "01",
      title: "Agree before you build",
      text: "Send the open questions first. No fixed price while these are open.",
      items:
        blocking.length > 0
          ? blocking.slice(0, 5).map((line) => `${line.name} — ${line.question}`)
          : ["No blocking point. The message is clear enough to quote."],
    },
    {
      id: "build",
      num: "02",
      title: "Build what is confirmed",
      text: "Only the agreed readings. Anything new goes back to the questions list.",
      items:
        ready.length > 0
          ? ready.slice(0, 6).map((line) => `${line.name}: ${line.value}`)
          : ["Nothing is confirmed yet. Agree the first points, then build."],
    },
    {
      id: "hold",
      num: "03",
      title: "Hold until it is written",
      text: "This work is guessed for now, so keep it out of the fixed price.",
      items:
        open.length > 0
          ? open.map((line) => `${line.name}: To be confirmed (${line.hours} h kept aside)`)
          : ["Everything is settled. Write the brief and start."],
    },
  ];

  return { lines, phases, hoursReady, hoursOpen, blocking, ready, open };
}

export function planMarkdown(plan: ProjectPlan, projectName: string, rate: number): string {
  const money = (hours: number) => `₹${(hours * rate).toLocaleString("en-IN")}`;
  return [
    `# Build plan — ${projectName}`,
    "",
    `**Rate:** ₹${rate.toLocaleString("en-IN")} per hour`,
    `**Confirmed work:** ${plan.hoursReady} hours, about ${money(plan.hoursReady)}`,
    `**Not yet covered:** ${plan.hoursOpen} hours, about ${money(plan.hoursOpen)} at risk`,
    "",
    "## Decisions",
    ...plan.lines.map(
      (line) =>
        `- **${line.name}:** ${line.value} — ${line.status.toLowerCase()} (${line.hours} h)`,
    ),
    "",
    "## Build order",
    ...plan.phases.flatMap((phase) => [
      "",
      `### ${phase.num} ${phase.title}`,
      phase.text,
      ...phase.items.map((item) => `- ${item}`),
    ]),
    "",
    "## Before work starts",
    "- Agree the price and the payment dates in writing.",
    "- Agree who supplies text and images.",
    "- Agree what 'done' means.",
    "- Agree the number of revision rounds.",
    "- Confirm the deadline and what happens if it moves.",
  ].join("\n");
}
