/**
 * Classes (20261206120000, docs/ai-context/classes.md): the native bonus (skill XP × 1.10 when the primary or the
 * secondary attribute is native; character XP and attribute hours unchanged; native_bonus in the result) and
 * change_class (once, in the first 7 days).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

import { CLASS_META, CLASS_ORDER } from "../../src/entities/character/model/classMeta";
import { allowAnyEditableDate, asUser, createTestDb } from "./pglite/db";

const here = path.dirname(fileURLToPath(import.meta.url));
// seed: user A — explorer (native social, intelligence); user B — warrior (strength, endurance)
const USER_A = "11111111-1111-1111-1111-111111111111";
const USER_B = "22222222-2222-2222-2222-222222222222";
const CHAR_A = "aaaaaaaa-0000-0000-0000-00000000000a";

let db: PGlite;

interface Credit {
  xpAwarded: number;
  skillXpGained: number;
  native_bonus: boolean;
  attributeChanges: { code: string; hours_added: number }[];
}

async function credit(user: string, skill: string, attrs: string[], minutes: number) {
  const s = await asUser<{ r: { id: string } }>(
    db,
    user,
    "select public.create_skill($1, $2::text[], null) as r",
    [skill, attrs],
  );
  const q = await asUser<{ r: { id: string } }>(
    db,
    user,
    "select public.create_quest('2026-11-20', $1, '18:00', $2, $3) as r",
    [skill, minutes, s.rows[0]!.r.id],
  );
  const res = await asUser<{ r: Credit }>(db, user, "select public.complete_quest($1) as r", [
    q.rows[0]!.r.id,
  ]);
  return res.rows[0]!.r;
}

const changeClass = (user: string, cls: string) =>
  asUser<{ r: { class: string } }>(db, user, "select public.change_class($1) as r", [cls]);

beforeAll(async () => {
  db = await createTestDb();
  await db.exec(readFileSync(path.join(here, "pglite/seed.sql"), "utf8"));
  await allowAnyEditableDate(db);
}, 60_000);

describe("native attributes", { timeout: 30_000 }, () => {
  it("_class_native_attributes == CLASS_META (the client copy)", async () => {
    for (const id of CLASS_ORDER) {
      const r = await db.query<{ r: string[] }>("select public._class_native_attributes($1) as r", [
        id,
      ]);
      expect(r.rows[0]!.r, id).toEqual([...CLASS_META[id].nativeAttributes]);
    }
    const none = await db.query<{ r: string[] }>(
      "select public._class_native_attributes('robot') as r",
    );
    expect(none.rows[0]!.r).toEqual([]);
  });
});

describe("native bonus", { timeout: 30_000 }, () => {
  it("primary native → skill XP × 1.10, character XP and hours unchanged", async () => {
    const r = await credit(USER_A, "Общение", ["social"], 120);
    expect(r.skillXpGained).toBe(44); // 2 h × 20 × 1.10
    expect(r.xpAwarded).toBe(20); // 2 h × 10 — no bonus
    expect(r.native_bonus).toBe(true);
    expect(r.attributeChanges).toEqual([
      expect.objectContaining({ code: "social", hours_added: 2 }),
    ]);
  });

  it("secondary native also counts", async () => {
    const r = await credit(USER_A, "Спортзал", ["strength", "intelligence"], 60);
    expect(r.skillXpGained).toBe(22);
    expect(r.native_bonus).toBe(true);
  });

  it("not native → no bonus", async () => {
    const r = await credit(USER_A, "Йога", ["strength", "focus"], 60);
    expect(r.skillXpGained).toBe(20);
    expect(r.native_bonus).toBe(false);
  });

  it("another class has other native attributes", async () => {
    const r = await credit(USER_B, "Штанга", ["strength"], 60);
    expect(r.skillXpGained).toBe(22);
    expect(r.native_bonus).toBe(true);
    const r2 = await credit(USER_B, "Лекции", ["intelligence"], 60);
    expect(r2.native_bonus).toBe(false);
  });
});

describe("change_class", { timeout: 30_000 }, () => {
  it("expired after 7 days", async () => {
    await db.query(
      "update public.characters set created_at = now() - interval '8 days' where profile_id = $1",
      [USER_B],
    );
    await expect(changeClass(USER_B, "creator")).rejects.toThrow(/CLASS_CHANGE_EXPIRED/);
  });

  it("unknown or the same class → INVALID_CLASS", async () => {
    await db.query(
      "update public.characters set created_at = now() - interval '2 days' where id = $1",
      [CHAR_A],
    );
    await expect(changeClass(USER_A, "robot")).rejects.toThrow(/INVALID_CLASS/);
    await expect(changeClass(USER_A, "explorer")).rejects.toThrow(/INVALID_CLASS/);
  });

  it("changes the class once, keeps the progress", async () => {
    const before = (
      await db.query<{ level: number; total_xp: number }>(
        "select level, total_xp from public.characters where id = $1",
        [CHAR_A],
      )
    ).rows[0]!;
    await db.query("update public.profiles set og_hash = 'x' where id = $1", [USER_A]);
    const r = await changeClass(USER_A, "wanderer");
    expect(r.rows[0]!.r.class).toBe("wanderer");
    const after = (
      await db.query<{ class: string; level: number; total_xp: number; changed: boolean }>(
        "select class, level, total_xp, class_changed_at is not null as changed from public.characters where id = $1",
        [CHAR_A],
      )
    ).rows[0]!;
    expect(after).toEqual({
      class: "wanderer",
      level: before.level,
      total_xp: before.total_xp,
      changed: true,
    });
    const og = await db.query<{ og_hash: string | null }>(
      "select og_hash from public.profiles where id = $1",
      [USER_A],
    );
    expect(og.rows[0]!.og_hash).toBeNull();
    await expect(changeClass(USER_A, "creator")).rejects.toThrow(/CLASS_ALREADY_CHANGED/);
  });

  it("anon can't call it", async () => {
    await expect(
      db.query("set role anon; select public.change_class('warrior')"),
    ).rejects.toThrow();
    await db.exec("reset role");
  });
});
