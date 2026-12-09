export interface QuoteHit {
  /** The exact words as they appear in the client's message. */
  text: string;
  start: number;
  end: number;
}

const NORMALISE: Array<[RegExp, string]> = [
  [/[\u2018\u2019\u201B\u2032]/g, "'"],
  [/[\u201C\u201D\u201F\u2033]/g, '"'],
  [/[\u2013\u2014]/g, "-"],
  [/\u2026/g, "..."],
];

function normalise(value: string): string {
  let out = value;
  for (const [pattern, replacement] of NORMALISE) {
    out = out.replace(pattern, replacement);
  }
  return out.replace(/\s+/g, " ").trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Find one quote inside the message. Returns null when the words are not
 * there, so a made-up quote can never reach the page.
 */
export function findQuote(message: string, rawQuote: string): QuoteHit | null {
  const quote = normalise(
    rawQuote
      .replace(/^["'“”‘’\s]+/, "")
      .replace(/["'“”‘’\s]+$/, "")
      .replace(/\.{3}$/, "")
      .trim(),
  );

  if (quote.length < 2) return null;

  // Build a pattern that ignores line breaks and extra spaces, but keeps words.
  const words = quote.split(" ").map(escapeRegExp);
  const pattern = new RegExp(words.join("[\\s\\u00A0]+"), "i");

  const direct = pattern.exec(message);
  if (direct) {
    return {
      text: message.slice(direct.index, direct.index + direct[0].length),
      start: direct.index,
      end: direct.index + direct[0].length,
    };
  }

  // Second try on normalised text (curly quotes, dashes).
  const flatMessage = normalise(message);
  const flat = pattern.exec(flatMessage);
  if (!flat) return null;

  const flatHit = flatMessage.slice(flat.index, flat.index + flat[0].length);
  const fallbackIndex = message.toLowerCase().indexOf(flatHit.toLowerCase());
  if (fallbackIndex < 0) return null;

  return {
    text: message.slice(fallbackIndex, fallbackIndex + flatHit.length),
    start: fallbackIndex,
    end: fallbackIndex + flatHit.length,
  };
}

/**
 * Keep only the quotes that are really in the message. Duplicates are removed
 * and the list is capped at three.
 */
export function verifyQuotes(message: string, rawQuotes: string[]): QuoteHit[] {
  const seen = new Set<string>();
  const hits: QuoteHit[] = [];

  for (const raw of rawQuotes) {
    if (typeof raw !== "string" || raw.trim().length === 0) continue;
    const hit = findQuote(message, raw.slice(0, 400));
    if (!hit) continue;
    const key = hit.start + ":" + hit.end;
    if (seen.has(key)) continue;
    seen.add(key);
    hits.push(hit);
    if (hits.length === 3) break;
  }

  return hits;
}

/** Map highlight positions to character offsets that React can render. */
export function highlightSegments(
  message: string,
  hits: Array<{ start: number; end: number }>,
): Array<{ text: string; marked: boolean }> {
  const sorted = [...hits].sort((a, b) => a.start - b.start);
  const parts: Array<{ text: string; marked: boolean }> = [];
  let cursor = 0;

  for (const hit of sorted) {
    if (hit.start < cursor || hit.end > message.length) continue;
    if (hit.start > cursor) {
      parts.push({ text: message.slice(cursor, hit.start), marked: false });
    }
    parts.push({ text: message.slice(hit.start, hit.end), marked: true });
    cursor = hit.end;
  }

  if (cursor < message.length) {
    parts.push({ text: message.slice(cursor), marked: false });
  }

  return parts;
}
