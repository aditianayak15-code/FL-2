import { z } from "zod";

/** Shape of one decision inside the AI reply. */
export const decisionReplySchema = z.object({
  id: z.string().min(1).max(40),
  quotes: z.array(z.string().min(1).max(300)).max(4).default([]),
  readings: z.array(z.string().min(1).max(240)).max(2).default([]),
  vagueWords: z.array(z.string().min(1).max(40)).max(8).default([]),
});

export const analyzeReplySchema = z.object({
  decisions: z.array(decisionReplySchema).max(14).default([]),
});

export type AnalyzeReply = z.infer<typeof analyzeReplySchema>;

export const verdictSchema = z.enum(["Match", "Partial", "Conflict", "No clear answer"]);

export type Verdict = z.infer<typeof verdictSchema>;

export const compareReplySchema = z.object({
  verdict: verdictSchema,
  reason: z.string().min(1).max(220),
});

export type CompareReply = z.infer<typeof compareReplySchema>;

/** Split a reply into its complete top-level JSON objects. */
function jsonObjects(text: string): string[] {
  const found: string[] = [];
  let depth = 0;
  let start = -1;
  let inString = false;
  let escaped = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") {
      if (depth === 0) start = i;
      depth += 1;
    } else if (char === "}" && depth > 0) {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        found.push(text.slice(start, i + 1));
        start = -1;
      }
    }
  }

  return found;
}

/**
 * Read JSON out of a model reply. Tolerates ```json fences, trailing prose and
 * a repeated answer: when every object holds a decisions list, they are merged
 * once per id, so the first good answer is kept.
 */
export function parseJsonLoose(raw: string): unknown {
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) text = fence[1].trim();

  const objects = jsonObjects(text);
  if (objects.length === 0) return JSON.parse(text);
  if (objects.length === 1) return JSON.parse(objects[0]);

  const parsed = objects.map((object) => {
    try {
      return JSON.parse(object) as { decisions?: Array<{ id?: string }> };
    } catch {
      return null;
    }
  });

  if (parsed.every((entry) => entry && Array.isArray(entry.decisions))) {
    const seen = new Set<string>();
    const decisions: Array<{ id?: string }> = [];
    for (const entry of parsed) {
      for (const decision of entry!.decisions ?? []) {
        const id = typeof decision.id === "string" ? decision.id : "";
        if (id && seen.has(id)) continue;
        if (id) seen.add(id);
        decisions.push(decision);
      }
    }
    return { decisions };
  }

  return parsed.find(Boolean) ?? JSON.parse(objects[0]);
}
