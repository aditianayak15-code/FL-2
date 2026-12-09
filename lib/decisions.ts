export type DecisionId =
  | "deliverable"
  | "pages"
  | "audience"
  | "content"
  | "style"
  | "references"
  | "integrations"
  | "deadline"
  | "budget"
  | "done"
  | "revisions";

export interface Decision {
  id: DecisionId;
  name: string;
  /** What a wrong guess costs the builder. 1 = small, 5 = very costly. */
  cost: number;
  /** The question shown to the developer. */
  question: string;
  /** Short hint used by the backup reviewer. */
  hint: string;
}

export const DECISIONS: Decision[] = [
  {
    id: "deliverable",
    name: "What we deliver",
    cost: 5,
    question: "What exactly is the client paying for?",
    hint: "website, app, dashboard, landing page, design, logo, store",
  },
  {
    id: "pages",
    name: "Scope and pages",
    cost: 5,
    question: "How many pages or screens, and which ones?",
    hint: "page count, screens, sections",
  },
  {
    id: "deadline",
    name: "Deadline",
    cost: 5,
    question: "When must the work be finished?",
    hint: "date, week, month, launch day",
  },
  {
    id: "budget",
    name: "Budget",
    cost: 5,
    question: "What is the agreed price or budget range?",
    hint: "price, budget, range, currency",
  },
  {
    id: "done",
    name: "Definition of done",
    cost: 4,
    question: "What must be true before you are paid?",
    hint: "launch, approval, sign-off, live, handover",
  },
  {
    id: "content",
    name: "Content and copy",
    cost: 4,
    question: "Who writes the text, and who supplies images?",
    hint: "text, copy, images, photos, logo, client supplies",
  },
  {
    id: "revisions",
    name: "Revisions",
    cost: 3,
    question: "How many revision rounds are included?",
    hint: "revisions, rounds, changes, feedback",
  },
  {
    id: "audience",
    name: "Audience",
    cost: 3,
    question: "Who is the site for?",
    hint: "customers, tourists, students, clients, users",
  },
  {
    id: "style",
    name: "Look and feel",
    cost: 3,
    question: "What style do they want, and what must it not look like?",
    hint: "clean, modern, minimal, bold, colour, dark, elegant",
  },
  {
    id: "references",
    name: "References",
    cost: 2,
    question: "Which example sites or brands should guide the design?",
    hint: "like this site, similar to, reference, example",
  },
  {
    id: "integrations",
    name: "Tools and integrations",
    cost: 2,
    question: "Which payment, booking or login tools must connect?",
    hint: "payment, booking, login, whatsapp, instagram, crm, forms",
  },
];

export const DECISION_BY_ID: Record<string, Decision> = Object.fromEntries(
  DECISIONS.map((d) => [d.id, d]),
);

export function isDecisionId(value: string): value is DecisionId {
  return Object.prototype.hasOwnProperty.call(DECISION_BY_ID, value);
}
