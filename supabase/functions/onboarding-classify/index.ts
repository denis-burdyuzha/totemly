/**
 * Edge Function onboarding-classify (Deno, deployed with --no-verify-jwt). Wiring only — the logic is in handler.ts
 * / classify.ts. Secrets: ANTHROPIC_API_KEY, AI_MODEL (optional), ONBOARDING_IP_SALT (required),
 * ONBOARDING_PUBLIC_KEY (optional: the client's publishable key when the runtime's keys don't match it).
 * SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY / SUPABASE_PUBLISHABLE_KEYS come from the runtime.
 */
import { createClient } from "@supabase/supabase-js";

import { AnthropicProvider } from "../_shared/ai/anthropicProvider.ts";
import { clientIp, handleRequest, hashIp } from "./handler.ts";
import { LIMITS } from "./schema.ts";
import { createSupabaseLimiter } from "./supabaseStore.ts";

const env = (name: string): string => {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`missing env ${name}`);
  return value;
};

/** Every public key the client may send: anon (legacy), publishable (single or the JSON map), the explicit one */
function publicKeys(): string[] {
  const keys = [
    Deno.env.get("SUPABASE_ANON_KEY"),
    Deno.env.get("SUPABASE_PUBLISHABLE_KEY"),
    Deno.env.get("ONBOARDING_PUBLIC_KEY"),
  ];
  const map = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (map) {
    try {
      const parsed: unknown = JSON.parse(map);
      if (parsed && typeof parsed === "object") {
        for (const v of Object.values(parsed)) if (typeof v === "string") keys.push(v);
      }
    } catch {
      keys.push(map);
    }
  }
  return keys.filter((k): k is string => Boolean(k));
}

const serviceClient = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});
const salt = env("ONBOARDING_IP_SALT");
const provider = new AnthropicProvider({
  apiKey: env("ANTHROPIC_API_KEY"),
  model: Deno.env.get("AI_MODEL"),
  timeoutMs: LIMITS.timeoutMs,
});
const keys = publicKeys();

Deno.serve((req) =>
  handleRequest(req, {
    publicKeys: keys,
    ipHash: (r) => hashIp(clientIp(r), salt),
    classifyDeps: { provider, limiter: createSupabaseLimiter(serviceClient) },
  }),
);
