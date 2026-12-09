import { compareReplySchema, parseJsonLoose } from "@/lib/schema";
import { COMPARE_SYSTEM, buildComparePrompt } from "@/lib/prompt";
import { askGemini, geminiConfigured } from "@/lib/gemini";
import { compareLocally, isTypedReply } from "@/lib/compare";
import { allowRequest, visitorKey } from "@/lib/limiter";
import type { CompareResponse } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 45;

function fail(error: string, status: number) {
  return Response.json({ ok: false, error }, { status });
}

export async function POST(request: Request) {
  if (!allowRequest(visitorKey(request))) {
    return fail("You reached the limit for this minute. Please wait a moment.", 429);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail("We could not read that request.", 400);
  }

  const input = (body ?? {}) as {
    pointName?: unknown;
    developerAnswer?: unknown;
    clientReply?: unknown;
    readings?: unknown;
  };

  const pointName = typeof input.pointName === "string" ? input.pointName.slice(0, 80) : "This point";
  const developerAnswer =
    typeof input.developerAnswer === "string" ? input.developerAnswer.trim().slice(0, 300) : "";
  const clientReply =
    typeof input.clientReply === "string" ? input.clientReply.trim().slice(0, 1000) : "";
  const readings = Array.isArray(input.readings)
    ? input.readings.filter((r): r is string => typeof r === "string").slice(0, 2)
    : [];

  if (developerAnswer.length === 0) {
    return fail("Choose an answer to lock first.", 400);
  }

  if (clientReply.length === 0) {
    return fail("Add the client's reply first.", 400);
  }

  const local = compareLocally(developerAnswer, clientReply);

  // A reply that copies one of the offered answers needs no AI call.
  if (!isTypedReply(clientReply, [...readings, developerAnswer]) || !geminiConfigured()) {
    const payload: CompareResponse = { ok: true, ...local, source: "local" };
    return Response.json(payload);
  }

  try {
    const raw = await askGemini(
      COMPARE_SYSTEM,
      buildComparePrompt(pointName, developerAnswer, clientReply),
    );
    const parsed = compareReplySchema.safeParse(parseJsonLoose(raw));
    if (!parsed.success) {
      return Response.json({ ok: true, ...local, source: "local" } satisfies CompareResponse);
    }
    const payload: CompareResponse = {
      ok: true,
      verdict: parsed.data.verdict,
      reason: parsed.data.reason.slice(0, 220),
      source: "gemini",
    };
    return Response.json(payload);
  } catch {
    return Response.json({ ok: true, ...local, source: "local" } satisfies CompareResponse);
  }
}

export function GET() {
  return fail("Use POST with the two answers.", 405);
}
