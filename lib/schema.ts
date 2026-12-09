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

/** Read JSON out of a model reply, tolerating ```json fences. */
export function parseJsonLoose(raw: string): unknown {
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) text = fence[1].trim();

  const firstBrace = text.indexOf("{");
  const lastBrace = text.lastIndexOf("}");
  if (firstBrace > 0 || lastBrace < text.length - 1) {
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      text = text.slice(firstBrace, lastBrace + 1);
    }
  }

  return JSON.parse(text);
}
