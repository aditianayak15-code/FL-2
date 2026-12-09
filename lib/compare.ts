import type { Point } from "./types";

const STOP = new Set([
  "the", "a", "an", "and", "or", "but", "if", "in", "on", "at", "to", "for",
  "of", "with", "by", "is", "are", "be", "it", "this", "that", "we", "you",
  "i", "they", "my", "our", "your", "will", "would", "can", "just", "about",
  "yes", "no", "some", "more", "less", "than", "as", "so", "very", "really",
]);

function words(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s.-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w));
}

function numbers(value: string): string[] {
  return value.match(/\d+/g) ?? [];
}

function negated(value: string): boolean {
  return /\b(not|no|never|don't|dont|won't|without|except|neither)\b/i.test(value);
}

export interface LocalVerdict {
  verdict: "Match" | "Partial" | "Conflict" | "No clear answer";
  reason: string;
}

/** Direct comparison of the two answers, with no AI call. */
export function compareLocally(developerAnswer: string, clientReply: string): LocalVerdict {
  const reply = clientReply.trim();
  if (reply.length < 2) {
    return { verdict: "No clear answer", reason: "The reply is empty." };
  }

  const lowerReply = reply.toLowerCase();
  const lowerAnswer = developerAnswer.toLowerCase().trim();

  if (lowerReply === lowerAnswer) {
    return { verdict: "Match", reason: "Both answers use the same words." };
  }

  const answerNumbers = numbers(developerAnswer);
  const replyNumbers = numbers(reply);
  if (answerNumbers.length > 0 && replyNumbers.length > 0) {
    const same = answerNumbers.every((n) => replyNumbers.includes(n));
    if (!same) {
      return {
        verdict: "Conflict",
        reason: `The numbers differ: ${answerNumbers.join(", ")} against ${replyNumbers.join(", ")}.`,
      };
    }
  }

  if (negated(developerAnswer) !== negated(reply) && words(reply).length > 0) {
    return { verdict: "Conflict", reason: "One answer adds a 'not' that the other does not have." };
  }

  const answerWords = new Set(words(developerAnswer));
  const replyWords = words(reply);
  if (answerWords.size === 0 || replyWords.length === 0) {
    return { verdict: "No clear answer", reason: "There are no shared words to compare." };
  }

  const shared = replyWords.filter((w) => answerWords.has(w));
  const overlap = new Set(shared).size / Math.min(answerWords.size, new Set(replyWords).size);

  if (overlap >= 0.6) {
    return { verdict: "Match", reason: "The reply repeats the answer's key words." };
  }
  if (overlap >= 0.25) {
    return { verdict: "Partial", reason: "The answers share some words but not the main one." };
  }
  if (/\b(not sure|maybe|maybe later|whatever|you decide|up to you|no idea)\b/.test(lowerReply)) {
    return { verdict: "No clear answer", reason: "The reply leaves the choice open." };
  }
  return { verdict: "Conflict", reason: "The replies point to different answers." };
}

/** True when the reply is typed out, not one of the offered readings. */
export function isTypedReply(reply: string, readings: string[]): boolean {
  const clean = reply.trim().toLowerCase();
  if (clean.length === 0) return false;
  if (readings.some((reading) => reading.trim().toLowerCase() === clean)) return false;
  return words(clean).length >= 3;
}
