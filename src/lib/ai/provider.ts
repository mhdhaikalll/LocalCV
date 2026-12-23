import { z } from "zod";
import type { AiErrorCode, AiStatus } from "./tasks";

/** Any OpenAI-compatible service. Server only: this reads the key. */

export interface AiEnv {
  apiKey: string | undefined;
  baseUrl: string;
  model: string;
  /** Compatible services disagree on this name. */
  tokenParameter: "max_completion_tokens" | "max_tokens";
  /** Left out unless set, because some models accept only their own default. */
  temperature: number | undefined;
}

/**
 * Validate the configured OPENAI_BASE_URL to prevent SSRF (V3 in vuln.md):
 * - must parse as a URL with an explicit https: scheme (http: only on localhost)
 * - must not embed credentials (user:password@)
 * - hostname must not resolve to private/loopback/link-local space
 */
export function validateBaseUrl(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  const isLocalDev = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && isLocalDev)) {
    return null;
  }
  if (url.username || url.password) return null;
  // Reject IPv4 literals in private/reserved ranges (DNS names are resolved by
  // the fetch layer against public providers; literal IPs are the SSRF risk).
  // Loopback 127.x is allowed only for the local-dev http case above.
  const ipv4 = url.hostname.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    const isLoopback = a === 127;
    const isPrivate =
      a === 10 ||
      a === 0 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254) ||
      a >= 224;
    if ((isPrivate && !isLocalDev) || (isLoopback && !isLocalDev)) return null;
  }
  if (url.hostname === "[::]" || url.hostname.startsWith("[fe80:") || url.hostname.startsWith("[fc") || url.hostname.startsWith("[fd")) {
    return null;
  }
  return url;
}

/**
 * Read an env var, treating blank/whitespace-only values (the common result of
 * copying `.env.example` and filling only some keys) as unset. Using `??` alone
 * would pass "" through and break URL parsing or send an empty model id.
 */
export function envValue(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

/** AI_ENABLED accepts "true" or "1", case- and whitespace-insensitive. */
export function aiEnabled(): boolean {
  const flag = envValue("AI_ENABLED")?.toLowerCase();
  return flag === "true" || flag === "1";
}

export function getAiEnv(): AiEnv {
  const temperature = Number(envValue("OPENAI_TEMPERATURE") ?? NaN);
  return {
    apiKey: envValue("OPENAI_API_KEY"),
    baseUrl: envValue("OPENAI_BASE_URL") ?? "https://api.openai.com/v1",
    model: envValue("OPENAI_MODEL") ?? "gpt-4o-mini",
    tokenParameter:
      envValue("OPENAI_TOKEN_PARAMETER") === "max_tokens" ? "max_tokens" : "max_completion_tokens",
    temperature: temperature >= 0 && temperature <= 2 ? temperature : undefined,
  };
}

/** On only when switched on, given a key and pointed at a usable address. */
export function aiStatus(): AiStatus {
  const env = getAiEnv();
  const url = completionsUrl(env.baseUrl);
  if (!aiEnabled() || !env.apiKey || !url) return { enabled: false };
  return { enabled: true, provider: url.hostname };
}

/**
 * Build the chat-completions URL from the configured base URL.
 *
 * `new URL("chat/completions", base)` replaces the last path segment, so a base
 * of `https://api.openai.com/v1` would resolve to
 * `https://api.openai.com/chat/completions` (404). Append to the path instead so
 * prefixes like `/v1` or `/openai/v1` survive. A base that already ends in the
 * completions path is used as-is.
 */
export function completionsUrl(baseUrl: string): URL | null {
  const base = validateBaseUrl(baseUrl);
  if (!base) return null;
  const path = base.pathname.replace(/\/+$/, "");
  const target = new URL(base.href);
  target.pathname = /\/chat\/completions$/.test(path)
    ? path
    : `${path}/chat/completions`;
  target.search = "";
  target.hash = "";
  return target;
}

export class ProviderError extends Error {
  constructor(readonly code: Extract<AiErrorCode, `provider_${string}`>) {
    super(code);
  }
}

export interface Message {
  role: "system" | "user";
  content: string;
}

interface CompletionOptions<T> {
  messages: Message[];
  /** The shape of the answer. */
  schema: z.ZodType<T>;
  name: string;
  tokens: number;
  seconds: number;
  /** Aborted when the user stops waiting. */
  signal?: AbortSignal;
}

/** Services that turned down a strict schema, so the next call does not try it. */
const plainJsonOnly = new Set<string>();

function responseFormat(schema: z.ZodType, name: string, strict: boolean) {
  if (!strict) return { type: "json_object" };
  const shape: Record<string, unknown> = { ...z.toJSONSchema(schema) };
  delete shape.$schema;
  return { type: "json_schema", json_schema: { name, strict: true, schema: shape } };
}

/** Only codes are logged. The provider's message can quote what the user wrote. */
async function logFailure(response: Response): Promise<{ code?: unknown }> {
  const body = (await response.json().catch(() => null)) as {
    error?: { code?: unknown; type?: unknown; param?: unknown };
  } | null;
  const { code, type, param } = body?.error ?? {};
  console.error("AI provider error", { status: response.status, code, type, param });
  return { code };
}

const CompletionSchema = z.object({
  choices: z
    .array(
      z.object({
        finish_reason: z.string().nullish(),
        message: z.object({ content: z.string().nullish(), refusal: z.string().nullish() }),
      }),
    )
    .min(1),
});

/** Ask for JSON of one shape. Throws a `ProviderError` for anything else. */
export async function complete<T>(env: AiEnv, options: CompletionOptions<T>): Promise<T> {
  const url = completionsUrl(env.baseUrl);
  if (!url) throw new ProviderError("provider_error");
  const { messages, schema, name, tokens, seconds, signal } = options;
  // One clock for both tries and for reading the answer.
  const timeout = AbortSignal.timeout(seconds * 1000);
  const service = `${url.href} ${env.model}`;

  const send = (strict: boolean) =>
    fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.apiKey}`,
      },
      body: JSON.stringify({
        model: env.model,
        messages,
        [env.tokenParameter]: tokens,
        ...(env.temperature === undefined ? {} : { temperature: env.temperature }),
        response_format: responseFormat(schema, name, strict),
      }),
      signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
      // Never follow redirects from the provider: a redirect could be used to
      // bounce the credentialed request to an attacker-controlled origin.
      redirect: "error",
    });

  try {
    const strict = !plainJsonOnly.has(service);
    let response = await send(strict);
    if (strict && (response.status === 400 || response.status === 422)) {
      const { code } = await logFailure(response);
      if (code === "content_filter" || code === "content_policy_violation") {
        throw new ProviderError("provider_refused");
      }
      response = await send(false);
      if (response.ok) plainJsonOnly.add(service);
    }
    if (!response.ok) {
      const { code } = await logFailure(response);
      if (code === "content_filter" || code === "content_policy_violation") {
        throw new ProviderError("provider_refused");
      }
      throw new ProviderError(response.status === 429 ? "provider_busy" : "provider_error");
    }

    const completion = CompletionSchema.safeParse(await response.json());
    if (!completion.success) throw new ProviderError("provider_unreadable");
    const { finish_reason: finished, message } = completion.data.choices[0];
    if (message.refusal || finished === "content_filter") throw new ProviderError("provider_refused");
    // Half an answer can look whole, so it is never used.
    if (finished === "length") throw new ProviderError("provider_cut_off");
    const answer = schema.safeParse(extractJson(message.content ?? ""));
    if (!answer.success) throw new ProviderError("provider_unreadable");
    return answer.data;
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    if (timeout.aborted) throw new ProviderError("provider_timeout");
    if (error instanceof SyntaxError) throw new ProviderError("provider_unreadable");
    // Names only, for the same reason as above.
    if (!signal?.aborted) console.error("AI provider unreachable", { error: (error as Error)?.name });
    throw new ProviderError("provider_error");
  }
}

/** Models asked for JSON sometimes still wrap it in a code block or a sentence. */
export function extractJson(raw: string): unknown {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = (fenced ? fenced[1] : raw).trim();
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(candidate.slice(start, end + 1));
    throw new SyntaxError("No JSON in the answer");
  }
}
