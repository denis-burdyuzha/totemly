/**
 * HTTP layer of onboarding-classify: no sign-in, only the project's public (publishable / anon) key in `apikey`.
 * CORS, POST, JSON body; a valid body always gets 200 (the rule answers on any AI trouble).
 */
import { CORS_HEADERS, errorResponse, jsonResponse } from "../_shared/ai/http.ts";
import { classify, type ClassifyDeps } from "./classify.ts";
import { ClassifyRequestSchema, type ClassifyResult } from "./schema.ts";

export interface ClassifyHandlerDeps {
  /** accepted public keys (empty values are ignored) */
  publicKeys: readonly string[];
  /** the salted hash of the caller's IP, or null when unknown */
  ipHash(req: Request): Promise<string | null>;
  classifyDeps: ClassifyDeps;
}

/** The caller's IP from the proxy headers (Cloudflare first), never stored as is */
export function clientIp(req: Request): string | null {
  const cf = req.headers.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const fwd = req.headers.get("x-forwarded-for");
  return fwd ? fwd.split(",")[0]!.trim() || null : null;
}

/** sha256(salt + ip) as hex */
export async function hashIp(ip: string | null, salt: string): Promise<string | null> {
  if (!ip) return null;
  const data = new TextEncoder().encode(salt + ip);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function handleRequest(req: Request, deps: ClassifyHandlerDeps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST") return errorResponse(405, "METHOD_NOT_ALLOWED", "Только POST");

  const key = req.headers.get("apikey") ?? "";
  if (!key || !deps.publicKeys.some((k) => k && k === key)) {
    return errorResponse(401, "UNAUTHORIZED", "Нужен ключ проекта");
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return errorResponse(400, "INVALID_INPUT", "Тело запроса — JSON { q1, q2, text }");
  }
  const parsed = ClassifyRequestSchema.safeParse(raw);
  if (!parsed.success) return errorResponse(400, "INVALID_INPUT", "Неверные ответы онбординга");

  try {
    const outcome = await classify(deps.classifyDeps, parsed.data, await deps.ipHash(req));
    if (outcome.fallback && outcome.fallback !== "empty") {
      console.warn("onboarding-classify: rule", outcome.fallback);
    }
    const body: ClassifyResult = {
      class: outcome.class,
      line: outcome.line,
      goals: outcome.goals,
      confidence: outcome.confidence,
      source: outcome.source,
    };
    return jsonResponse(200, body);
  } catch (err) {
    console.error("onboarding-classify failed", err instanceof Error ? err.message : "unknown");
    return errorResponse(500, "INTERNAL", "Внутренняя ошибка");
  }
}
