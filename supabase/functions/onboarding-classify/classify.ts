/**
 * The core of onboarding-classify (no Deno APIs): the rule answers when the text is empty, a limit is hit, or the
 * model fails / is late (10 s in all) — the client never sees an error. A line over 120 characters gets one retry
 * within the same 10 s, then a cut at a clause boundary (fitLine). User texts are not stored or logged anywhere.
 */
import type { AiProvider } from "../_shared/ai/provider.ts";
import { buildUserPrompt, SYSTEM_PROMPT, TOOL_NAME } from "./prompt.ts";
import { ruleClass } from "./quiz.ts";
import {
  CLASSIFY_TOOL_SCHEMA,
  type ClassifyOutput,
  ClassifyOutputSchema,
  type ClassifyRequest,
  type ClassifyResult,
  fitLine,
  LIMITS,
  sanitizeGoals,
} from "./schema.ts";

export interface ClassifyLimiter {
  /** counts one AI request for this IP hash; false — the IP or the project is over its daily limit */
  take(ipHash: string | null): Promise<boolean>;
}

export interface ClassifyDeps {
  provider: AiProvider;
  limiter: ClassifyLimiter;
  timeoutMs?: number;
}

export type ClassifyOutcome = ClassifyResult & {
  /** why the rule answered (for logs, never the text): empty | limit | timeout | error | invalid */
  fallback?: "empty" | "limit" | "timeout" | "error" | "invalid";
  /** the validation error of an invalid answer (field paths only, never the user's text) */
  detail?: string;
  /** how many model calls were made (1, or 2 after a too long line) */
  calls?: number;
};

const byRule = (
  req: ClassifyRequest,
  fallback: NonNullable<ClassifyOutcome["fallback"]>,
): ClassifyOutcome => ({
  class: ruleClass(req.q1, req.q2),
  line: null,
  goals: [],
  confidence: 0,
  source: "rule",
  fallback,
});

const LONG_LINE_RETRY = `Фраза line длиннее ${LIMITS.lineMax} символов. Вызови ${TOOL_NAME} ещё раз с тем же классом и целями, а line — короче 100 символов.`;

export async function classify(
  deps: ClassifyDeps,
  req: ClassifyRequest,
  ipHash: string | null,
): Promise<ClassifyOutcome> {
  const text = req.text.trim();
  if (!text) return byRule(req, "empty");

  let allowed: boolean;
  try {
    allowed = await deps.limiter.take(ipHash);
  } catch {
    allowed = false;
  }
  if (!allowed) return byRule(req, "limit");

  const controller = new AbortController();
  const timeoutMs = deps.timeoutMs ?? LIMITS.timeoutMs;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<"timeout">((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve("timeout");
    }, timeoutMs);
  });

  const call = async (retry?: string): Promise<ClassifyOutput | "timeout" | string> => {
    const answer = await Promise.race([
      deps.provider.callTool(
        {
          system: SYSTEM_PROMPT,
          tool: {
            name: TOOL_NAME,
            description: "Рекомендовать один класс, личную фразу и названные цели",
            inputSchema: CLASSIFY_TOOL_SCHEMA,
          },
          user: buildUserPrompt(req.q1, req.q2, text, retry),
        },
        { signal: controller.signal },
      ),
      late,
    ]);
    if (answer === "timeout") return "timeout";
    const parsed = ClassifyOutputSchema.safeParse(answer.input);
    return parsed.success
      ? parsed.data
      : parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.code}`).join("; ");
  };

  try {
    let calls = 1;
    let out = await call();
    if (typeof out !== "string" && out.line.length > LIMITS.lineMax) {
      calls = 2;
      const second = await call(LONG_LINE_RETRY);
      // the retry failed / was late → keep the first answer and cut its line
      if (typeof second !== "string") out = second;
    }
    if (out === "timeout") return byRule(req, "timeout");
    if (typeof out === "string") return { ...byRule(req, "invalid"), detail: out, calls };
    const line = fitLine(out.line);
    if (!line) return { ...byRule(req, "invalid"), detail: "line: too_long", calls };
    return {
      class: out.class,
      line,
      goals: sanitizeGoals(out.goals),
      confidence: out.confidence,
      source: "ai",
      calls,
    };
  } catch {
    return byRule(req, controller.signal.aborted ? "timeout" : "error");
  } finally {
    clearTimeout(timer);
  }
}
