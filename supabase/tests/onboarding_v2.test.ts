/**
 * The new onboarding (20261206140000): complete_onboarding(name, class, day_start_time, onboarding_profile, date) —
 * a technical username u_xxxxxxxx, the day start, the cleaned answers (no text), read-only for the client.
 */
import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

import { asAnon, asUser, createTestDb } from "./pglite/db";

const USER = "44444444-4444-4444-4444-444444444444";
const USER2 = "55555555-5555-5555-5555-555555555555";
let db: PGlite;

const onboard = (user: string, args: unknown[]) =>
  asUser<{ r: { character_id: string } }>(
    db,
    user,
    "select public.complete_onboarding($1, $2, $3::time, $4::jsonb, $5::date) as r",
    args,
  );

beforeAll(async () => {
  db = await createTestDb();
  await db.query(
    `insert into auth.users (id, email, raw_user_meta_data) values
     ($1, 'n@t.local', '{"onboarding":{"name":"x"}}'), ($2, 'm@t.local', '{}')`,
    [USER, USER2],
  );
}, 60_000);

describe("complete_onboarding v2", { timeout: 30_000 }, () => {
  it("validates the class and the day start before writing", async () => {
    await expect(onboard(USER, ["Рысь", "robot", "04:00", null, null])).rejects.toThrow(
      /INVALID_CLASS/,
    );
    await expect(onboard(USER, ["Рысь", "warrior", "07:00", null, null])).rejects.toThrow(
      /INVALID_DAY_START/,
    );
    await expect(onboard(USER, ["Рысь", "warrior", "01:15", null, null])).rejects.toThrow(
      /INVALID_DAY_START/,
    );
  });

  it("creates the character, a technical username, the day start and the cleaned answers", async () => {
    const res = await onboard(USER, [
      "Рысь",
      "explorer",
      "02:30",
      JSON.stringify({
        q1: "learn",
        q2: "hack",
        recommended_class: "strategist",
        chosen_class: "explorer",
        source: "ai",
        goals: ["Английский", "Зал", "Свой проект", "Четвёртая", "x".repeat(40)],
        text: "мой рассказ — не хранится",
      }),
      "2026-12-06",
    ]);
    expect(res.rows[0]!.r.character_id).toBeTruthy();
    const p = (
      await db.query<{
        username: string;
        day_start_time: string;
        onboarding_profile: Record<string, unknown>;
      }>(
        "select username, day_start_time::text, onboarding_profile from public.profiles where id = $1",
        [USER],
      )
    ).rows[0]!;
    expect(p.username).toMatch(/^u_[0-9a-f]{8}$/);
    expect(p.day_start_time).toBe("02:30:00");
    expect(p.onboarding_profile).toEqual({
      q1: "learn",
      q2: null,
      recommended_class: "strategist",
      chosen_class: "explorer",
      source: "ai",
      goals: ["Английский", "Зал", "Свой проект"],
    });
    await expect(onboard(USER, ["Рысь", "explorer", "04:00", null, null])).rejects.toThrow(
      /already completed/,
    );
  });

  it("defaults: 04:00, no answers → null; usernames differ", async () => {
    await asUser(db, USER2, "select public.complete_onboarding('Волна', 'wanderer') as r");
    const rows = (
      await db.query<{ username: string; day_start_time: string; onboarding_profile: unknown }>(
        "select username, day_start_time::text, onboarding_profile from public.profiles where id in ($1, $2) order by id",
        [USER, USER2],
      )
    ).rows;
    expect(rows[1]!.day_start_time).toBe("04:00:00");
    expect(rows[1]!.onboarding_profile).toBeNull();
    expect(rows[0]!.username).not.toBe(rows[1]!.username);
  });

  it("the client can't write onboarding_profile; anon can't onboard", async () => {
    await expect(
      asUser(db, USER, "update public.profiles set onboarding_profile = '{}' where id = $1", [
        USER,
      ]),
    ).rejects.toThrow();
    await expect(
      asAnon(db, "select public.complete_onboarding('Анон', 'warrior')"),
    ).rejects.toThrow();
  });
});
