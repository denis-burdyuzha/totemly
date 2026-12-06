/**
 * onboarding-classify limits (20261206130000): 10 a day per IP hash, 500 a day per project; no client access.
 */
import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

import { asAnon, asUser, createTestDb } from "./pglite/db";

let db: PGlite;

const take = (ip: string) =>
  db.transaction(async (tx) => {
    await tx.exec("set local role service_role;");
    return (
      await tx.query<{ r: boolean }>("select public._onboarding_classify_take($1) as r", [ip])
    ).rows[0]!.r;
  });

beforeAll(async () => {
  db = await createTestDb();
}, 60_000);

describe("_onboarding_classify_take", { timeout: 60_000 }, () => {
  it("10 a day per IP hash", async () => {
    for (let i = 0; i < 10; i++) expect(await take("ip-a")).toBe(true);
    expect(await take("ip-a")).toBe(false);
    expect(await take("ip-b")).toBe(true);
  });

  it("500 a day per project", async () => {
    await db.query(
      "insert into public.onboarding_classify_usage (day, ip_hash, count) values ((now() at time zone 'UTC')::date, 'bulk', 489)",
    );
    // 10 (ip-a) + 1 (ip-b) + 489 = 500
    expect(await take("ip-c")).toBe(false);
  });

  it("clients can't read the counters or call the function", async () => {
    await expect(asAnon(db, "select * from public.onboarding_classify_usage")).rejects.toThrow();
    await expect(
      asUser(
        db,
        "11111111-1111-1111-1111-111111111111",
        "select public._onboarding_classify_take('x')",
      ),
    ).rejects.toThrow();
    await expect(asAnon(db, "select public._onboarding_classify_take('x')")).rejects.toThrow();
  });
});
