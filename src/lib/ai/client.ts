import type { AiOutcome, AnyRequest } from "./prepare";
import { AI_ERRORS, ANSWER_SCHEMAS, MAX_REQUEST_LENGTH, type AiErrorCode, type AiStatus } from "./tasks";

const ROUTE = "/api/ai/suggest";

/** What to tell the user. In every case, nothing on the resume was touched. */
const MESSAGES: Record<AiErrorCode | "offline", string> = {
  ai_off: "AI help is switched off on this site at the moment.",
  wrong_origin: "The browser did not allow this request. Reload the page and try again.",
  invalid_request: "This text could not be sent. Shorten very long lines and try again.",
  too_large: "There is too much text to send at once. Hide what this resume does not need and try again.",
  rate_limited: "That was a lot of requests in a short time. Wait a minute and try again.",
  daily_limit: "The AI limit for today is used up. The other suggestions keep working, and this comes back tomorrow.",
  provider_busy: "The AI service is busy. Try again in a minute.",
  provider_timeout: "The AI service took too long to answer. Try again.",
  provider_refused: "The AI service declined to work on this text.",
  provider_cut_off: "The answer was cut off before the end, so it was not used. Try again, or with less text.",
  provider_unreadable: "The answer could not be read, so it was not used. Try again.",
  provider_error: "The AI service has a problem. Try again later.",
  offline: "The AI service could not be reached. Check your connection and try again.",
};

/** Its message is written for the user. */
export class AiRequestError extends Error {
  constructor(readonly code: keyof typeof MESSAGES) {
    super(`${MESSAGES[code]} Nothing was changed.`);
  }
}

/** Off whenever there is any doubt. Sends nothing about the user. */
export async function fetchAiStatus(): Promise<AiStatus> {
  try {
    const response = await fetch(ROUTE);
    const status = (await response.json()) as AiStatus;
    return response.ok && status.enabled === true ? status : { enabled: false };
  } catch {
    return { enabled: false };
  }
}

/** Send a prepared request and check the answer. Throws an `AiRequestError`. */
export async function sendRequest(request: AnyRequest, signal: AbortSignal): Promise<AiOutcome> {
  const body = JSON.stringify(request.body);
  if (body.length > MAX_REQUEST_LENGTH) throw new AiRequestError("too_large");
  let response: Response;
  let data: unknown;
  try {
    response = await fetch(ROUTE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal,
    });
    data = await response.json().catch(() => null);
  } catch (error) {
    if (signal.aborted) throw error;
    throw new AiRequestError("offline");
  }
  if (!response.ok) {
    const code = (data as { error?: AiErrorCode } | null)?.error;
    throw new AiRequestError(code && AI_ERRORS.includes(code) ? code : "provider_error");
  }
  const answer = ANSWER_SCHEMAS[request.task].safeParse(data);
  if (!answer.success) throw new AiRequestError("provider_unreadable");
  // The schema was picked by the same task, which TypeScript cannot follow.
  return request.read(answer.data as never);
}
