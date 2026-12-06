/**
 * Regression test for complete_quest: pins its behaviour so that extracting the shared completion core
 * (for apply_day_report) cannot change it.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

import { allowAnyEditableDate, asUser, createTestDb } from "./pglite/db";

const here = path.dirname(fileURLToPath(import.meta.url));
const USER_A = "11111111-1111-1111-1111-111111111111";
const USER_B = "22222222-2222-2222-2222-222222222222";
const RUN_QUEST = "90000000-0000-0000-0000-000000000001";

let db: PGlite;

beforeAll(async () => {
  db = await createTestDb();
  await db.exec(readFileSync(path.join(here, "pglite/seed.sql"), "utf8"));
  await allowAnyEditableDate(db);
}, 60_000);

describe("complete_quest", () => {
  it("completes a quest: XP, level curve, attribute hours (1 h → 4), skill XP with form", async () => {
    const res = await asUser<{ r: Record<string, unknown> }>(
      db,
      USER_A,
      "select public.complete_quest($1) as r",
      [RUN_QUEST],
    );
    expect(res.rows[0]?.r).toEqual({
      success: true,
      xpAwarded: 10,
      oldLevel: 1,
      newLevel: 1,
      nextLevelThreshold: 20,
      attributeGained: 1,
      // the primary attribute takes the quest's hour: 1 → 4 (scale 1–100 from hours)
      attributeChanges: [{ code: "endurance", hours_added: 1, old_value: 1, new_value: 4 }],
      skillXpGained: 20,
      skillLevel: 2,
      new_relics: [], // 1 h of «Бег» — below the first threshold
      native_bonus: false, // endurance isn't native for the explorer (20261206120000)
    });

    const state = await db.query<{
      total_xp: number;
      endurance: number;
      skill_xp: number;
      status: string;
    }>(`
      select c.total_xp,
             (select value from character_attributes ca join attribute_definitions ad on ad.id = ca.attribute_id
               where ca.character_id = c.id and ad.code = 'endurance') as endurance,
             (select total_xp from character_skills where id = '5a000000-0000-0000-0000-000000000002') as skill_xp,
             (select status from quests where id = '${RUN_QUEST}') as status
      from characters c where c.profile_id = '${USER_A}'`);
    expect(state.rows[0]).toEqual({
      total_xp: 10,
      endurance: 4,
      skill_xp: 20,
      status: "completed",
    });
  });

  it("is idempotent: a completed quest awards nothing", async () => {
    const res = await asUser<{ r: Record<string, unknown> }>(
      db,
      USER_A,
      "select public.complete_quest($1) as r",
      [RUN_QUEST],
    );
    expect(res.rows[0]?.r).toMatchObject({
      success: false,
      message: "Quest already completed",
      xpAwarded: 0,
    });
    const xp = await db.query<{ total_xp: number }>(
      `select total_xp from characters where profile_id = '${USER_A}'`,
    );
    expect(xp.rows[0]?.total_xp).toBe(10);
  });

  it("a resent completion (pending completion sent again on the next start) credits nothing twice", async () => {
    const snapshot = async () =>
      (
        await db.query<{ xp: number; tx: number; endurance: number; skill_xp: number }>(`
          select c.total_xp as xp,
                 (select count(*)::int from xp_transactions t where t.character_id = c.id) as tx,
                 (select value from character_attributes ca join attribute_definitions ad on ad.id = ca.attribute_id
                   where ca.character_id = c.id and ad.code = 'endurance') as endurance,
                 (select total_xp from character_skills where id = '5a000000-0000-0000-0000-000000000002') as skill_xp
          from characters c where c.profile_id = '${USER_A}'`)
      ).rows[0];
    const before = await snapshot();
    for (let i = 0; i < 2; i++) {
      const res = await asUser<{ r: Record<string, unknown> }>(
        db,
        USER_A,
        "select public.complete_quest($1) as r",
        [RUN_QUEST],
      );
      expect(res.rows[0]?.r).toMatchObject({ success: false, xpAwarded: 0 });
    }
    expect(await snapshot()).toEqual(before);
  });

  it("refuses another user's quest", async () => {
    await expect(
      asUser(db, USER_B, "select public.complete_quest($1) as r", [RUN_QUEST]),
    ).rejects.toThrow(/does not belong/);
  });
});
