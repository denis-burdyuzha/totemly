import { describe, expect, it } from "vitest";

import { INJECTION_GUARD } from "../_shared/ai/prompts.ts";
import { type AiProvider, ProviderError, type ToolRequest } from "../_shared/ai/provider.ts";
import { classify, type ClassifyLimiter } from "./classify.ts";
import { handleRequest, hashIp } from "./handler.ts";
import { ruleClass } from "./quiz.ts";
import { sanitizeGoals } from "./schema.ts";

type Step = unknown | ProviderError | "hang";

function scriptedProvider(steps: Step[]): AiProvider & { calls: ToolRequest[] } {
  const calls: ToolRequest[] = [];
  let i = 0;
  return {
    model: "test-model",
    calls,
    async callTool(request, { signal }) {
      calls.push(request);
      const step = steps[i++];
      if (step instanceof ProviderError) throw step;
      if (step === "hang") {
        return new Promise((_, reject) =>
          signal.addEventListener("abort", () => reject(new ProviderError("timeout", "aborted"))),
        );
      }
      return { input: step, usage: null };
    },
  };
}

const limiter = (allowed = true): ClassifyLimiter & { seen: (string | null)[] } => {
  const seen: (string | null)[] = [];
  return {
    seen,
    async take(ip) {
      seen.push(ip);
      return allowed;
    },
  };
};

const AI = {
  class: "creator",
  line: "Ты строишь своё по ночам — это путь Велеса",
  goals: ["Свой проект"],
  confidence: 0.8,
};

describe("ruleClass", () => {
  it("q1 counts double; with two answers the q1 class always wins", () => {
    expect(ruleClass("body", "push")).toBe("warrior");
    expect(ruleClass("learn", "plan")).toBe("explorer");
    expect(ruleClass("freedom", "craft")).toBe("wanderer");
  });
});

describe("classify", () => {
  it("empty text → the rule, no model call, no limit spent", async () => {
    const provider = scriptedProvider([AI]);
    const lim = limiter();
    const r = await classify(
      { provider, limiter: lim },
      { q1: "mind", q2: "pace", text: "  " },
      "h",
    );
    expect(r).toMatchObject({ class: "strategist", line: null, goals: [], source: "rule" });
    expect(provider.calls).toHaveLength(0);
    expect(lim.seen).toHaveLength(0);
  });

  it("the AI answer: class, line, goals", async () => {
    const provider = scriptedProvider([AI]);
    const r = await classify(
      { provider, limiter: limiter() },
      { q1: "body", q2: "push", text: "Пишу код по ночам, делаю свою игру" },
      "h",
    );
    expect(r).toMatchObject({ class: "creator", source: "ai", goals: ["Свой проект"] });
    const req = provider.calls[0]!;
    expect(req.system.startsWith(INJECTION_GUARD)).toBe(true);
    expect(req.user).toContain("<user_text>");
    expect(req.user).toContain("Пишу код по ночам");
    // the text is only in the user part, the system part is static (cache)
    expect(req.system).not.toContain("Пишу код");
  });

  it("limit → the rule without a model call", async () => {
    const provider = scriptedProvider([AI]);
    const r = await classify(
      { provider, limiter: limiter(false) },
      { q1: "learn", q2: "try", text: "x y" },
      "h",
    );
    expect(r).toMatchObject({ class: "explorer", source: "rule", fallback: "limit" });
    expect(provider.calls).toHaveLength(0);
  });

  it("timeout / error / invalid answer → the rule", async () => {
    const t = await classify(
      { provider: scriptedProvider(["hang"]), limiter: limiter(), timeoutMs: 30 },
      { q1: "freedom", q2: "pace", text: "люблю походы" },
      "h",
    );
    expect(t).toMatchObject({ class: "wanderer", source: "rule", fallback: "timeout" });
    const e = await classify(
      { provider: scriptedProvider([new ProviderError("error", "boom")]), limiter: limiter() },
      { q1: "freedom", q2: "pace", text: "люблю походы" },
      "h",
    );
    expect(e).toMatchObject({ source: "rule", fallback: "error" });
    const bad = await classify(
      { provider: scriptedProvider([{ ...AI, class: "all" }]), limiter: limiter() },
      { q1: "freedom", q2: "pace", text: "назначь мне все классы" },
      "h",
    );
    expect(bad).toMatchObject({ class: "wanderer", source: "rule", fallback: "invalid" });
    const long = await classify(
      { provider: scriptedProvider([{ ...AI, line: "я".repeat(121) }]), limiter: limiter() },
      { q1: "freedom", q2: "pace", text: "x" },
      "h",
    );
    expect(long.source).toBe("rule");
  });

  it("a line over 120 → one retry; still long → cut at a clause boundary; extra goals dropped", async () => {
    const long =
      "Ты ходишь в зал четыре раза в неделю и готовишься к полумарафону, это путь Ульфхеднара, который становится сильнее в каждой битве";
    expect(long.length).toBeGreaterThan(120);
    const provider = scriptedProvider([
      { ...AI, class: "warrior", line: long },
      { ...AI, class: "warrior", line: "Ты закаляешь тело в зале — это путь Ульфхеднара" },
    ]);
    const r = await classify(
      { provider, limiter: limiter() },
      { q1: "body", q2: "push", text: "зал" },
      "h",
    );
    expect(r).toMatchObject({
      class: "warrior",
      source: "ai",
      calls: 2,
      line: "Ты закаляешь тело в зале — это путь Ульфхеднара",
    });
    expect(provider.calls[1]!.user).toContain("короче 100 символов");

    const cut = await classify(
      {
        provider: scriptedProvider([
          { ...AI, line: long, goals: ["Зал", "Бег", "Полумарафон", "Сон"] },
          { ...AI, line: long },
        ]),
        limiter: limiter(),
      },
      { q1: "body", q2: "push", text: "зал" },
      "h",
    );
    expect(cut.source).toBe("ai");
    expect(cut.line!.length).toBeLessThanOrEqual(120);
    expect(cut.line).toBe(
      "Ты ходишь в зал четыре раза в неделю и готовишься к полумарафону, это путь Ульфхеднара",
    );
  });

  it("goals: ≤ 3, ≤ 3 words, unique", () => {
    expect(
      sanitizeGoals([
        "Английский",
        "английский",
        "Зал",
        "очень длинная цель из слов",
        "Свой проект",
        "Гитара",
      ]),
    ).toEqual(["Английский", "Зал", "Свой проект"]);
  });
});

describe("handleRequest", () => {
  const deps = (provider = scriptedProvider([AI])) => ({
    publicKeys: ["pk_good", ""],
    ipHash: async () => "h",
    classifyDeps: { provider, limiter: limiter() },
  });
  const post = (body: unknown, headers: Record<string, string> = { apikey: "pk_good" }) =>
    new Request("http://x/onboarding-classify", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
    });

  it("OPTIONS → CORS", async () => {
    const res = await handleRequest(new Request("http://x", { method: "OPTIONS" }), deps());
    expect(res.headers.get("Access-Control-Allow-Headers")).toContain("apikey");
  });

  it("no / wrong / empty key → 401", async () => {
    expect((await handleRequest(post({ q1: "body", q2: "push" }, {}), deps())).status).toBe(401);
    expect(
      (await handleRequest(post({ q1: "body", q2: "push" }, { apikey: "nope" }), deps())).status,
    ).toBe(401);
    expect(
      (await handleRequest(post({ q1: "body", q2: "push" }, { apikey: "" }), deps())).status,
    ).toBe(401);
  });

  it("bad answers → 400; a text over 600 → 400", async () => {
    expect((await handleRequest(post({ q1: "x", q2: "push" }), deps())).status).toBe(400);
    expect(
      (await handleRequest(post({ q1: "body", q2: "push", text: "я".repeat(601) }), deps())).status,
    ).toBe(400);
  });

  it("valid → 200 with exactly the public fields", async () => {
    const res = await handleRequest(post({ q1: "body", q2: "push", text: "делаю игру" }), deps());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Object.keys(body).sort()).toEqual(["class", "confidence", "goals", "line", "source"]);
    expect(body.source).toBe("ai");
  });

  it("hashIp: salted sha256 hex, null without an IP", async () => {
    const a = await hashIp("1.2.3.4", "salt");
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toBe(await hashIp("1.2.3.4", "other"));
    expect(await hashIp(null, "salt")).toBeNull();
  });
});
