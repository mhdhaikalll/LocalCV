import type { z } from "zod";
import { checkRateLimit, getClientIp, takeDailyRequest, type LimitResult } from "@/lib/ai/limits";
import { buildMessages } from "@/lib/ai/prompts";
import { aiStatus, complete, getAiEnv, ProviderError } from "@/lib/ai/provider";
import {
  AiRequestSchema,
  ANSWER_SCHEMAS,
  MAX_REQUEST_LENGTH,
  TASK_LIMITS,
  type AiAnswer,
  type AiErrorCode,
} from "@/lib/ai/tasks";

/** Longer than the slowest task may take. */
export const maxDuration = 60;

const STATUS: Record<AiErrorCode, number> = {
  ai_off: 403,
  wrong_origin: 403,
  invalid_request: 400,
  too_large: 413,
  rate_limited: 429,
  daily_limit: 429,
  provider_busy: 503,
  provider_timeout: 504,
  provider_refused: 502,
  provider_cut_off: 502,
  provider_unreadable: 502,
  provider_error: 502,
};

function fail(code: AiErrorCode, limit?: LimitResult): Response {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (limit && !limit.ok) headers.set("Retry-After", String(limit.retryAfter));
  return Response.json({ error: code }, { status: STATUS[code], headers });
}

/** Browsers say where a request comes from, so other sites cannot spend our key. */
function isSameOrigin(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return origin !== null && new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Whether to show the AI buttons. Read when asked, so no rebuild is needed. */
export async function GET(request: Request): Promise<Response> {
  void request.url;
  return Response.json(aiStatus(), { headers: { "Cache-Control": "no-store" } });
}

/** Nothing sent here is stored or logged. */
export async function POST(request: Request): Promise<Response> {
  if (!aiStatus().enabled) return fail("ai_off");
  if (!isSameOrigin(request)) return fail("wrong_origin");

  const ip = getClientIp(request);
  const rate = await checkRateLimit(ip);
  if (!rate.ok) return fail("rate_limited", rate);

  if (Number(request.headers.get("content-length")) > MAX_REQUEST_LENGTH * 4) return fail("too_large");
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_REQUEST_LENGTH) return fail("too_large");
    body = JSON.parse(text);
  } catch {
    return fail("invalid_request");
  }
  const parsed = AiRequestSchema.safeParse(body);
  if (!parsed.success) return fail("invalid_request");

  // Counted last, so only requests that cost something use it up.
  const daily = await takeDailyRequest(ip);
  if (!daily.ok) return fail("daily_limit", daily);

  const { task } = parsed.data;
  try {
    const answer = await complete(getAiEnv(), {
      messages: buildMessages(parsed.data),
      schema: ANSWER_SCHEMAS[task] as z.ZodType<AiAnswer>,
      name: `resume_${task}`,
      ...TASK_LIMITS[task],
      signal: request.signal,
    });
    return Response.json(answer, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return fail(error instanceof ProviderError ? error.code : "provider_error");
  }
}
