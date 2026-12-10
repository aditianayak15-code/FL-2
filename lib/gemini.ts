const TIMEOUT_MS = 20_000;
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
/** The lite models reject thinkingConfig, so only send it when the model takes it. */
const ACCEPTS_THINKING = !MODEL.includes("lite");

export class GeminiError extends Error {}

export function geminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
}

async function requestOnce(system: string, prompt: string, timeoutMs: number): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new GeminiError("no key");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const url =
      "https://generativelanguage.googleapis.com/v1beta/models/" +
      encodeURIComponent(MODEL) +
      ":generateContent?key=" +
      encodeURIComponent(key);

    const response = await fetch(url, {
      method: "POST",
      signal: controller.signal,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 4096,
          responseMimeType: "application/json",
          ...(ACCEPTS_THINKING ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        },
        safetySettings: [],
      }),
    });

    if (!response.ok) {
      throw new GeminiError("gemini status " + response.status);
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? "")
      .join("")
      .trim();

    if (!text) throw new GeminiError("empty reply");
    return text;
  } finally {
    clearTimeout(timer);
  }
}

/** Ask Gemini, wait about 20 seconds, retry once. Throws when both tries fail. */
export async function askGemini(system: string, prompt: string): Promise<string> {
  if (!geminiConfigured()) throw new GeminiError("no key");
  try {
    return await requestOnce(system, prompt, TIMEOUT_MS);
  } catch {
    return await requestOnce(system, prompt, TIMEOUT_MS);
  }
}
