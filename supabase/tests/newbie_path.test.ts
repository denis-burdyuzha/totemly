/**
 * «Путь новичка» (20261206150000): claim_newbie_step — data checks for plan / quest / report, once per step,
 * +15 character XP through the common journal, the 14-day window, own-rows-only reading, no league points.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

import { asAnon, asUser, createTestDb } from "./pglite/db";

// seed: A has a plan with a pending and a completed quest; B has a plan with a pending quest only
const USER_A = "11111111-1111-1111-1111-111111111111";
const USER_B = "22222222-2222-2222-2222-222222222222";
const CHAR_A = "aaaaaaaa-0000-0000-0000-00000000000a";
const CHAR_B = "bbbbbbbb-0000-0000-0000-00000000000b";

const here = path.dirname(fileURLToPath(import.meta.url));
let db: PGlite;

interface Claim {
  claimed: boolean;
  reason: "taken" | "not_done" | null;
  step: string;
  xp: number;
  oldLevel: number;
  newLevel: number;
  nextLevelThreshold: number;
  allDone: boolean;
}

const claim = async (user: string, step: string) =>
  (await asUser<{ r: Claim }>(db, user, "select public.claim_newbie_step($1) as r", [step]))
    .rows[0]!.r;

const xpOf = async (char: string) =>
  (
    await db.query<{ total_xp: number; level: number }>(
      "select total_xp, level from public.characters where id = $1",
      [char],
    )
  ).rows[0]!;

beforeAll(async () => {
  db = await createTestDb();
  await db.exec(readFileSync(path.join(here, "pglite/seed.sql"), "utf8"));
}, 60_000);

describe("claim_newbie_step", () => {
  it("plan and quest are checked by data; +15 XP once; the journal reason", async () => {
    const before = await xpOf(CHAR_A);
    const r = await claim(USER_A, "plan");
    expect(r).toMatchObject({ claimed: true, step: "plan", xp: 15, allDone: false });
    expect((await xpOf(CHAR_A)).total_xp).toBe(before.total_xp + 15);

    const again = await claim(USER_A, "plan");
    expect(again).toMatchObject({ claimed: false, reason: "taken", xp: 0 });
    expect((await xpOf(CHAR_A)).total_xp).toBe(before.total_xp + 15);

    expect(await claim(USER_A, "quest")).toMatchObject({ claimed: true, xp: 15 });
    const journal = await db.query<{ amount: number; reason: string }>(
      "select amount, reason from public.xp_transactions where character_id = $1 and reason like 'Путь новичка%' order by reason",
      [CHAR_A],
    );
    expect(journal.rows).toEqual([
      { amount: 15, reason: "Путь новичка: Отметь выполненный квест" },
      { amount: 15, reason: "Путь новичка: Составь план" },
    ]);
  });

  it("level up through the common formula (20 XP → level 2)", async () => {
    // A: 0 + 15 + 15 = 30 ≥ 20 → level 2
    expect((await xpOf(CHAR_A)).level).toBe(2);
  });

  it("no data → claimed false, reason not_done (no error); report counts after a report exists", async () => {
    expect(await claim(USER_B, "quest")).toMatchObject({
      claimed: false,
      reason: "not_done",
      xp: 0,
    });
    expect(await claim(USER_A, "report")).toMatchObject({ claimed: false, reason: "not_done" });
    await db.query(
      "insert into public.daily_reports (character_id, date, content) values ($1, '2026-11-20', 'день')",
      [CHAR_A],
    );
    expect(await claim(USER_A, "report")).toMatchObject({ claimed: true });
  });

  it("rivals / invite are not checked; all five → allDone", async () => {
    expect(await claim(USER_A, "rivals")).toMatchObject({ claimed: true, allDone: false });
    expect(await claim(USER_A, "invite")).toMatchObject({ claimed: true, allDone: true });
    expect(await claim(USER_A, "invite")).toMatchObject({ claimed: false, allDone: true });
  });

  it("invalid step, the 14-day window, anon", async () => {
    await expect(claim(USER_B, "boss")).rejects.toThrow(/INVALID_STEP/);
    await db.query(
      "update public.characters set created_at = now() - interval '15 days' where id = $1",
      [CHAR_B],
    );
    await expect(claim(USER_B, "rivals")).rejects.toThrow(/NEWBIE_PATH_EXPIRED/);
    await expect(asAnon(db, "select public.claim_newbie_step('rivals')")).rejects.toThrow(
      /permission denied/,
    );
  });

  it("the client reads only its own steps and cannot write them", async () => {
    const own = await asUser<{ n: number }>(
      db,
      USER_B,
      "select count(*)::int as n from public.newbie_steps",
    );
    expect(own.rows[0]!.n).toBe(0);
    const mine = await asUser<{ n: number }>(
      db,
      USER_A,
      "select count(*)::int as n from public.newbie_steps",
    );
    expect(mine.rows[0]!.n).toBe(5);
    await expect(
      asUser(
        db,
        USER_B,
        "insert into public.newbie_steps (character_id, step, claimed_at) values ($1, 'rivals', now())",
        [CHAR_B],
      ),
    ).rejects.toThrow(/permission denied/);
    await expect(asAnon(db, "select * from public.newbie_steps")).rejects.toThrow(
      /permission denied/,
    );
  });

  it("league points are untouched (no plan / report points from the path)", async () => {
    const tables = await db.query<{ n: number }>(
      "select count(*)::int as n from information_schema.tables where table_schema = 'public' and table_name like 'league%'",
    );
    expect(tables.rows[0]!.n).toBeGreaterThan(0);
    const fn = await db.query<{ src: string }>(
      "select prosrc as src from pg_proc where proname = 'claim_newbie_step'",
    );
    expect(fn.rows[0]!.src).not.toMatch(/league/i);
  });
});
