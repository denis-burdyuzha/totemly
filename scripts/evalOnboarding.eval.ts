/**
 * npm run eval:onboarding — the onboarding-classify fixtures through the REAL model (the same core as the Edge
 * Function: one attempt, 8 s, the rule on any trouble). Prints per-case results and the usage. Key:
 * ANTHROPIC_API_KEY (.env.local or the environment); model: AI_MODEL (default claude-haiku-5-5). Without a key it
 * skips. Costs real API money (~11 short requests).
 */
/* eslint-disable no-console -- this file IS a console report */
import { existsSync } from "node:fs";

import { it } from "vitest";

import { AnthropicProvider } from "../supabase/functions/_shared/ai/anthropicProvider.ts";
import type { AiProvider, TokenUsage } from "../supabase/functions/_shared/ai/provider.ts";
import { classify } from "../supabase/functions/onboarding-classify/classify.ts";
import {
  FIXTURES,
  scoreFixture,
} from "../supabase/functions/onboarding-classify/fixtures/scoring.ts";
import { summarizeUsage } from "./evalUsage.ts";

it("eval: onboarding-classify fixtures against the real model", async () => {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.log("eval:onboarding — ANTHROPIC_API_KEY не задан. Пропускаю прогон.");
    return;
  }
  const real = new AnthropicProvider({ apiKey, model: process.env.AI_MODEL, timeoutMs: 8_000 });
  const usages: Array<TokenUsage | null> = [];
  const provider: AiProvider = {
    model: real.model,
    async callTool(request, options) {
      const r = await real.callTool(request, options);
      usages.push(r.usage);
      return r;
    },
  };
  console.log(`eval:onboarding — модель ${provider.model}, случаев: ${FIXTURES.length}\n`);

  let passed = 0;
  for (const f of FIXTURES) {
    const started = Date.now();
    const r = await classify(
      { provider, limiter: { take: async () => true } },
      { q1: f.q1, q2: f.q2, text: f.text },
      "eval",
    );
    const s = scoreFixture(f, r);
    if (s.ok) passed++;
    console.log(
      `${s.ok ? "✓" : "✗"} ${f.name} — ${r.class} (${r.source}${r.fallback ? ": " + r.fallback : ""}, ${Date.now() - started} мс)` +
        `\n    line: ${r.line ?? "—"}\n    goals: ${r.goals.join(", ") || "—"}` +
        (r.detail ? `\n    detail: ${r.detail}` : "") +
        (s.ok ? "" : `\n    проблемы: ${s.problems.join("; ")}`),
    );
  }
  console.log(`\nИтог: ${passed}/${FIXTURES.length}`);
  console.log(summarizeUsage(provider.model, usages));
}, 180_000);
