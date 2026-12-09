/**
 * Rule-based review. Runs when Gemini is down, busy, or not configured.
 * It returns the same decision-reply shape as the AI, so the pipeline does not
 * change. Quotes are exact substrings of the message.
 */

export interface RuleReply {
  id: string;
  quotes: string[];
  readings: string[];
  vagueWords: string[];
}

const SENTENCE_SPLIT = /(?<=[.!?;\n])\s+/;

function sentences(message: string): string[] {
  return message
    .split(SENTENCE_SPLIT)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function cap(value: string): string {
  return value.length === 0 ? value : value[0].toUpperCase() + value.slice(1);
}

function clip(value: string, max = 160): string {
  const clean = value.trim().replace(/\s+/g, " ");
  return clean.length <= max ? clean : clean.slice(0, max).trim();
}

function sentenceWith(message: string, words: RegExp): string | null {
  for (const sentence of sentences(message)) {
    if (words.test(sentence)) return clip(sentence);
  }
  return null;
}

/** The whole sentence around a match, clipped to a quote-sized string. */
function sentenceAtIndex(message: string, index: number): string | null {
  if (index < 0 || index >= message.length) return null;
  let start = index;
  let end = index;
  while (start > 0 && !/[.!?;\n]/.test(message[start - 1])) start--;
  while (end < message.length && !/[.!?;\n]/.test(message[end])) end++;
  const hit = clip(message.slice(start, end));
  return hit.length > 1 ? hit : null;
}

function has(message: string, words: RegExp): boolean {
  return words.test(message);
}

const VAGUE = [
  "soon",
  "asap",
  "urgent",
  "quickly",
  "fast",
  "modern",
  "nice",
  "clean",
  "professional",
  "reasonable",
  "affordable",
  "cheap",
  "flexible",
  "negotiable",
  "some",
  "few",
  "several",
  "minimal",
  "whatever",
  "simple",
  "creative",
  "eye-catching",
  "world-class",
];

function vagueIn(text: string): string[] {
  const lower = text.toLowerCase();
  return VAGUE.filter((word) => new RegExp(`\\b${word}\\b`, "i").test(lower)).slice(0, 5);
}

function reply(
  id: string,
  quotes: Array<string | null>,
  readings: string[],
  vagueWords: string[] = [],
): RuleReply {
  return {
    id,
    quotes: quotes.filter((q): q is string => Boolean(q)),
    readings,
    vagueWords,
  };
}

const EMPTY = (id: string): RuleReply => reply(id, [], []);

export function backupReview(message: string): RuleReply[] {
  const text = message;
  const out: RuleReply[] = [];

  // Deliverable
  const deliverableWord = /\b(website|web site|webpage|landing page|app|application|dashboard|portal|online store|e-?commerce|logo|branding|design)\b/i;
  const deliverableQuote = sentenceWith(text, deliverableWord);
  const deliverableMatch = deliverableWord.exec(text);
  if (deliverableQuote && deliverableMatch) {
    out.push(
      reply(
        "deliverable",
        [deliverableQuote],
        [`A ${deliverableMatch[1].toLowerCase()}`],
        vagueIn(deliverableQuote),
      ),
    );
  } else {
    out.push(EMPTY("deliverable"));
  }

  // Pages / scope
  const explicitPages = /(\d{1,2})\s*(?:-|to\s*)?(\d{1,2})?\s*(pages?|screens?|sections?|slides?)\b/i.exec(text);
  const roughPages = /\b(a few|some|several|multiple|multi-?page|few)\b[^.]{0,28}\b(pages?|screens?)\b/i.exec(text);
  const namedPage = /\b(menu|home|homepage|about|contact|services?|gallery|portfolio|blog|shop|product)\b[^.!?]{0,18}?\bpages?\b/i.exec(text);
  if (explicitPages) {
    const first = explicitPages[1];
    const second = explicitPages[2];
    const unit = explicitPages[3].toLowerCase();
    const count = second ? `${first} to ${second} ${unit}` : `${first} ${unit}`;
    out.push(reply("pages", [sentenceAtIndex(text, explicitPages.index)], [`${count} are named`]));
  } else if (roughPages) {
    out.push(
      reply(
        "pages",
        [sentenceAtIndex(text, roughPages.index)],
        ["A small number of pages", "A larger, unnamed set of pages"],
        vagueIn(roughPages[0]),
      ),
    );
  } else if (namedPage) {
    const pageName = namedPage[1].toLowerCase();
    out.push(
      reply(
        "pages",
        [sentenceAtIndex(text, namedPage.index)],
        [`The ${pageName} page only`, `The ${pageName} page and others`],
        ["some"],
      ),
    );
  } else {
    out.push(EMPTY("pages"));
  }

  // Deadline
  const datePattern = new RegExp(
    [
      "\\b\\d{1,2}[\\/.-]\\d{1,2}(?:[\\/.-]\\d{2,4})?\\b",
      "\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\b",
      "\\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\s+\\d{1,2}\\b",
      "\\b(?:by|before|on)\\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\\b",
      "\\bnext\\s+(?:week|month|monday|tuesday|wednesday|thursday|friday)\\b",
      "\\bin\\s+(?:one|two|three|four|\\d+)\\s+(?:days?|weeks?|months?)\\b",
      "\\bend\\s+of\\s+(?:the\\s+)?(?:week|month|year)\\b",
    ].join("|"),
    "i",
  );
  const deadlineQuote = sentenceWith(text, datePattern);
  const deadlineMatch = datePattern.exec(text);
  if (deadlineQuote && deadlineMatch) {
    const soft = /\b(soon|maybe|probably|roughly|around|about|hopefully|flexible|might|should be)\b/i.test(deadlineQuote);
    if (soft) {
      out.push(
        reply(
          "deadline",
          [deadlineQuote],
          [cap(deadlineMatch[0].trim()), "A later date that is not pinned down"],
          vagueIn(deadlineQuote),
        ),
      );
    } else {
      out.push(reply("deadline", [deadlineQuote], [cap(deadlineMatch[0].trim())]));
    }
  } else {
    const soon = /\b(soon|asap|urgent|quickly|sometime|flexible)\b/i.exec(text);
    if (soon) {
      out.push(reply("deadline", [sentenceWith(text, new RegExp(soon[0], "i"))], ["A near date", "A later date"], [soon[0].toLowerCase()]));
    } else {
      out.push(EMPTY("deadline"));
    }
  }

  // Budget
  const money = /(?:(?:rs\.?|inr|₹|\$|€|£)\s?[\d,]+(?:\.\d+)?(?:\s?(?:k|lakh|lac|crore|cr))?|[\d,]+\s?(?:rupees|dollars|euros|pounds|inr|rs)\b)/i;
  const moneyQuote = sentenceWith(text, money);
  const moneyMatch = money.exec(text);
  if (moneyQuote && moneyMatch) {
    out.push(reply("budget", [moneyQuote], [`Budget of ${moneyMatch[0].trim()}`]));
  } else {
    const soft = /\b(budget|price|pay|cost)\b/i.exec(text);
    if (soft) {
      out.push(
        reply("budget", [sentenceWith(text, /\b(budget|price|pay|cost)\b/i)], ["A small budget", "A comfortable budget"], vagueIn(soft[0])),
      );
    } else {
      out.push(EMPTY("budget"));
    }
  }

  // Definition of done
  const done = /\b(go live|launch|launched|approved|sign[- ]?off|signed off|handover|hand over|publish|delivered|accepted)\b/i.exec(text);
  if (done) {
    out.push(reply("done", [sentenceAtIndex(text, done.index)], [cap(done[0].toLowerCase())]));
  } else {
    out.push(EMPTY("done"));
  }

  // Content
  const supplied = /\b(we|i|our team|client|ourselves|myself)\b[^.!?]{0,40}?\b(send|provide|supply|share|write|give)\b[^.!?]{0,24}?\b(text|copy|content|photos?|images?|pictures?|files?|logo)\b/i.exec(text);
  const contentWord = /\b(content|copy|text|images?|photos?|pictures?|videos?|supply|provide|write|writing|logo files?)\b/i.exec(text);
  if (supplied) {
    out.push(
      reply(
        "content",
        [sentenceAtIndex(text, supplied.index)],
        ["The client supplies the text and the pictures"],
      ),
    );
  } else if (contentWord) {
    const sentence = sentenceAtIndex(text, contentWord.index);
    out.push(
      reply(
        "content",
        [sentence],
        ["The content comes from the client", "The content must be written for the client"],
        vagueIn(sentence ?? ""),
      ),
    );
  } else {
    out.push(EMPTY("content"));
  }

  // Revisions
  const revisions = /(\d+|one|two|three|four)\s*(?:rounds?|revisions?|changes?)\b/i.exec(text);
  if (revisions) {
    out.push(reply("revisions", [sentenceAtIndex(text, revisions.index)], [`${revisions[1]} rounds of revisions`]));
  } else {
    const softRevise = /\brevis(?:e|ion|ions)?\b|\bfeedback\b|\bchanges\b/i.exec(text);
    if (softRevise) {
      out.push(reply("revisions", [sentenceAtIndex(text, softRevise.index)], ["A small number of rounds", "An open number of rounds"], vagueIn(softRevise[0]) as string[]));
    } else {
      out.push(EMPTY("revisions"));
    }
  }

  // Audience
  const audience = /\b(customers?|clients?|tourists?|students?|users?|patients?|visitors?|buyers?|audience|guests?|members?|parents?)\b/i.exec(text);
  if (audience) {
    out.push(reply("audience", [sentenceAtIndex(text, audience.index)], [`The site is for ${audience[1].toLowerCase()}`], vagueIn(audience[0])));
  } else {
    out.push(EMPTY("audience"));
  }

  // Style
  const style = /\b(clean|modern|minimal|elegant|luxur\w*|bold|colourful|colorful|dark|bright|professional|playful|premium|simple|traditional|rustic|sleek|futuristic)\b/i.exec(text);
  if (style) {
    out.push(reply("style", [sentenceAtIndex(text, style.index)], [`A ${style[1].toLowerCase()} look`], [style[1].toLowerCase()]));
  } else {
    out.push(EMPTY("style"));
  }

  // References
  const refs = /\b(like|similar to|inspired by|reference|example)\b[^.!?\n]{0,48}/i.exec(text);
  const urlRef = /(https?:\/\/[^\s]+|www\.[^\s]+)/i.exec(text);
  if (urlRef) {
    out.push(reply("references", [sentenceWith(text, new RegExp(urlRef[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"))], ["The linked site is the reference"]));
  } else if (refs) {
    out.push(reply("references", [sentenceWith(text, /\b(like|similar to|inspired by|reference|example)\b/i)], ["The named example guides the design"]));
  } else {
    out.push(EMPTY("references"));
  }

  // Integrations
  const tools = /\b(payment|payments|razorpay|stripe|paypal|booking|reservation|online ordering|ordering|login|sign[- ]?in|whatsapp|newsletter|contact form|enquiry form|google maps|calendar)\b/i.exec(text);
  if (tools) {
    const sentence = sentenceAtIndex(text, tools.index) ?? "";
    const wavering = /\b(or maybe|maybe just|or just|not sure|either|might need|may need|possibly|perhaps)\b/i.test(sentence);
    if (wavering) {
      out.push(
        reply(
          "integrations",
          [sentence],
          [`One tool is named: ${tools[1].toLowerCase()}`, "More tools than the ones named"],
          vagueIn(sentence),
        ),
      );
    } else {
      out.push(reply("integrations", [sentence], [cap(tools[1].toLowerCase())]));
    }
  } else {
    out.push(EMPTY("integrations"));
  }

  return out;
}

export function extractVagueWords(message: string): string[] {
  return Array.from(new Set(vagueIn(message)));
}

export function hasSignal(message: string): boolean {
  return has(message, /\w{3,}/);
}
