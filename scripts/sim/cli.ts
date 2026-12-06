/* eslint-disable no-console -- a command-line tool: its output is the console */
/**
 * npm run sim:<command> — the bot simulator on the linked project (service role). docs/ai-context/simulator.md.
 * Commands: enable · seed · morning · evening (--scheduled: only inside the autopilot window) ·
 * day [--date YYYY-MM-DD] · week · finalize · time --set "YYYY-MM-DD HH:MM" | --real ·
 * me --email <email> --weeks N --persona steady|average|lazy · befriend --email <email> --count N ·
 * challenge --email <email> · reset · disable.
 */
import { randomBytes } from "node:crypto";

import { actAs, pool, rpc, sim } from "./client";
import {
  BOT_DOMAIN,
  type BotSpec,
  botSpecs,
  type PersonaId,
  PERSONAS,
  type SkillDef,
  SKILLS,
} from "./personas";
import { type Player, simulateDay, simulateEvening, simulateMorning } from "./simulateDay";
import {
  addDays,
  atChisinau,
  chisinauDate,
  chisinauMinutes,
  hhmm,
  inAutopilotWindow,
  phaseDate,
  rng,
  weekStart,
} from "./time";

const PARALLEL = 6;
/** the command decided not to act (outside the window / simulator off): no summary */
let quiet = false;
const DIVISION_NAMES = ["", "Бронза", "Серебро", "Золото", "Платина", "Мифический"];

interface Summary {
  now: string;
  virtual: boolean;
  enabled: boolean;
  week_start: string;
  bots: number;
  divisions: Record<string, number>;
  top: { name: string; points: number; rank: number }[];
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const flag = (name: string) => process.argv.includes(`--${name}`);

async function printSummary(): Promise<Summary> {
  const s = await rpc<Summary>("sim_summary");
  const divisions = Object.entries(s.divisions)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([d, n]) => `${DIVISION_NAMES[Number(d)] ?? d}: ${n}`)
    .join(", ");
  console.log("");
  console.log(
    `Сейчас (_now): ${new Date(s.now).toLocaleString("ru-RU", { timeZone: "Europe/Chisinau" })} (Кишинёв)${s.virtual ? " — виртуальное время" : ""}`,
  );
  console.log(`Симулятор: ${s.enabled ? "включён" : "выключен"} · неделя лиги с ${s.week_start}`);
  console.log(`Ботов: ${s.bots}${divisions ? ` · дивизионы — ${divisions}` : ""}`);
  console.log("Топ-5 текущей недели:");
  if (s.top.length === 0) console.log("  (пока никого)");
  // top-5 of the week over all groups (each group has its own ranks)
  const top = [...s.top].sort((a, b) => b.points - a.points || a.rank - b.rank).slice(0, 5);
  top.forEach((t, i) => console.log(`  ${i + 1}. ${t.name} — ${t.points}`));
  return s;
}

async function today(): Promise<string> {
  const s = await rpc<Summary>("sim_summary");
  return chisinauDate(s.now);
}

// ── users ───────────────────────────────────────────────────────────────────
interface AuthUser {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
}

async function listUsers(filter: (u: AuthUser) => boolean): Promise<AuthUser[]> {
  const out: AuthUser[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await sim().auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`listUsers: ${error.message}`);
    out.push(...(data.users as AuthUser[]).filter(filter));
    if (data.users.length < 1000) break;
  }
  return out;
}

const isBot = (u: AuthUser) =>
  /^bot-\d+@/.test(u.email ?? "") && (u.email ?? "").endsWith(`@${BOT_DOMAIN}`);

async function characterOf(userId: string): Promise<string> {
  const { data, error } = await sim()
    .from("characters")
    .select("id")
    .eq("profile_id", userId)
    .single();
  if (error || !data) throw new Error(`нет персонажа у ${userId}`);
  return (data as { id: string }).id;
}

async function skillsOf(characterId: string, defs: SkillDef[]): Promise<Player["skills"]> {
  const { data } = await sim()
    .from("character_skills")
    .select("id, name")
    .eq("character_id", characterId);
  const rows = (data ?? []) as { id: string; name: string }[];
  return rows.map((row) => ({
    id: row.id,
    def: defs.find((d) => d.name === row.name) ??
      SKILLS.find((d) => d.name === row.name) ?? {
        name: row.name,
        attributes: [],
        icon: "misc",
        titles: [row.name],
      },
  }));
}

async function loadBots(): Promise<Player[]> {
  const users = await listUsers(isBot);
  const specs = botSpecs();
  const players: Player[] = [];
  for (const u of users) {
    const spec = specs.find((s) => s.email === u.email);
    const meta = u.user_metadata ?? {};
    const persona = PERSONAS[(meta.persona as PersonaId) ?? spec?.persona ?? "average"];
    const characterId = await characterOf(u.id);
    players.push({
      userId: u.id,
      characterId,
      key: u.email ?? u.id,
      persona,
      botIndex: (spec?.n ?? 1) - 1,
      skills: await skillsOf(characterId, spec?.skills ?? SKILLS),
      registeredOn: String(meta.registered_on ?? "2000-01-01"),
    });
  }
  return players.sort((a, b) => a.botIndex - b.botIndex);
}

async function liveDay(players: Player[], date: string): Promise<void> {
  let active = 0;
  let quests = 0;
  let completed = 0;
  await pool(players, PARALLEL, async (p) => {
    const r = await simulateDay(p, date);
    if (r.active) active++;
    quests += r.quests;
    completed += r.completed;
  });
  console.log(
    `${date}: активных ${active}/${players.length}, квестов ${quests}, выполнено ${completed}`,
  );
}

// ── commands ────────────────────────────────────────────────────────────────
/** A bot: the auth user (admin API), Chisinau time zone, onboarding and skills at `registeredOn` `time` */
async function createBot(spec: BotSpec, registeredOn: string, time: string): Promise<void> {
  const { data, error } = await sim().auth.admin.createUser({
    email: spec.email,
    password: randomBytes(18).toString("base64url"),
    email_confirm: true,
    user_metadata: {
      username: `bot_${spec.n}`,
      persona: spec.persona,
      registered_on: registeredOn,
      bot: true,
    },
  });
  if (error || !data.user) throw new Error(`createUser ${spec.email}: ${error?.message}`);
  const userId = data.user.id;
  await sim().from("profiles").update({ timezone: "Europe/Chisinau" }).eq("id", userId);
  const [h, m] = time.split(":").map(Number);
  const at = (plus: number) => atChisinau(registeredOn, hhmm((h ?? 8) * 60 + (m ?? 0) + plus));
  await actAs(
    userId,
    "complete_onboarding",
    {
      character_name: spec.name,
      class_id: spec.classId,
      local_date: registeredOn,
    },
    at(0),
  );
  for (const [i, skill] of spec.skills.entries()) {
    await actAs(
      userId,
      "create_skill",
      { name: skill.name, attributes: skill.attributes, icon: skill.icon },
      at(i + 1),
    );
  }
}

async function seed(): Promise<void> {
  const existing = await listUsers(isBot);
  if (existing.length > 0) {
    console.error(`Боты уже есть (${existing.length}). Сначала npm run sim:reset.`);
    process.exit(1);
  }
  await rpc("sim_enable");
  const now = await today();
  const currentWeek = weekStart(now);
  console.log(`Создаю ботов… (сегодня ${now}, текущая неделя с ${currentWeek})`);

  for (const spec of botSpecs()) {
    const persona = PERSONAS[spec.persona];
    const registeredOn =
      persona.historyWeeks > 0 ? addDays(currentWeek, -7 * persona.historyWeeks) : currentWeek;
    await createBot(spec, registeredOn, "08:00");
  }

  const players = await loadBots();
  console.log(`Ботов: ${players.length}. История…`);
  const firstWeek = addDays(
    currentWeek,
    -7 * Math.max(...Object.values(PERSONAS).map((p) => p.historyWeeks)),
  );
  // past weeks: the bots live day by day (league groups form lazily — only bots act in the past), then the results
  for (let week = firstWeek; week < currentWeek; week = addDays(week, 7)) {
    for (let d = 0; d < 7; d++) await liveDay(players, addDays(week, d));
    const groups = await rpc<number>("sim_finalize_week", { p_week_start: week });
    console.log(`  итоги недели ${week}: групп ${groups}`);
  }
  await rpc("sim_open_week", { p_week_start: currentWeek });
  console.log(`Открыта неделя ${currentWeek}.`);
  // the current week: only the days that have passed in real time (the clock never moves forward here)
  for (let d = currentWeek; d < now; d = addDays(d, 1)) await liveDay(players, d);
  // today: the morning once its window has opened (idempotent — the autopilot run then adds nothing); the evening is
  // the autopilot's (or sim:evening after 22:00)
  if (chisinauMinutes(new Date()) >= 9 * 60) {
    await pool(players, PARALLEL, async (p) => {
      await simulateMorning(p, now);
    });
    console.log(`${now}: утро прожито, вечер — за автопилотом.`);
  }
}

/** Newbie bots that don't exist yet register on this evening (the first evening of the week they're missing) */
async function registerMissingNewbies(date: string): Promise<number> {
  const existing = new Set((await listUsers(isBot)).map((u) => u.email));
  let created = 0;
  for (const spec of botSpecs().filter((b) => b.persona === "newbie" && !existing.has(b.email))) {
    await createBot(spec, date, "19:00");
    created++;
  }
  return created;
}

async function phase(kind: "morning" | "evening"): Promise<void> {
  if (flag("scheduled")) {
    const m = chisinauMinutes(new Date());
    if (!inAutopilotWindow(kind, m)) {
      console.log(
        `Вне окна автопилота (${kind}, сейчас ${hhmm(m)} по Кишинёву) — ничего не делаю.`,
      );
      quiet = true;
      return;
    }
  }
  const s = await rpc<Summary>("sim_summary");
  if (!s.enabled) {
    console.log("Симулятор выключен");
    quiet = true;
    return;
  }
  // the evening after midnight (00:00–03:59) still closes yesterday
  const date = phaseDate(kind, new Date(s.now));
  if (kind === "evening") {
    const newbies = await registerMissingNewbies(date);
    if (newbies > 0) console.log(`Зарегистрировано новичков: ${newbies}`);
  }
  const players = await loadBots();
  let active = 0;
  let quests = 0;
  let completed = 0;
  let reports = 0;
  await pool(players, PARALLEL, async (p) => {
    const r = kind === "morning" ? await simulateMorning(p, date) : await simulateEvening(p, date);
    if (r.active) active++;
    quests += r.quests;
    completed += r.completed;
    if (r.report) reports++;
  });
  console.log(
    kind === "morning"
      ? `${date}, утро: активных ${active}/${players.length}, новых квестов ${quests}`
      : `${date}, вечер: активных ${active}/${players.length}, отмечено ${completed}, отчётов ${reports}`,
  );
  if (kind === "evening") await answerInvitations(players, s.now);
}

// ── challenges and alliances ────────────────────────────────────────────────
/**
 * Bots answer what friends sent them: a pending challenge → accept (a lazy bot — with 50 % probability, decided once
 * per challenge), an alliance invitation → join. A refused accept (limits) is counted, not fatal.
 */
async function answerInvitations(players: Player[], at: string): Promise<void> {
  const ids = players.map((p) => p.userId);
  if (ids.length === 0) return;
  const { data: challenges } = await sim()
    .from("challenges")
    .select("id, opponent_id")
    .eq("status", "pending")
    .in("opponent_id", ids);
  const { data: invites } = await sim()
    .from("alliance_members")
    .select("alliance_id, user_id, alliances!inner(status)")
    .eq("status", "invited")
    // an active alliance takes late joiners in its first 2 days (join_alliance checks the days left)
    .in("alliances.status", ["forming", "active"])
    .in("user_id", ids);
  let accepted = 0;
  let skipped = 0;
  let joined = 0;
  let late = 0;
  let failed = 0;
  for (const c of (challenges ?? []) as { id: string; opponent_id: string }[]) {
    const bot = players.find((p) => p.userId === c.opponent_id)!;
    if (bot.persona.id === "lazy" && rng(`${bot.key}:${c.id}`)() < 0.5) {
      skipped++;
      continue;
    }
    try {
      await actAs(bot.userId, "accept_challenge", { challenge_id: c.id }, at);
      accepted++;
    } catch {
      failed++;
    }
  }
  for (const m of (invites ?? []) as { alliance_id: string; user_id: string }[]) {
    try {
      await actAs(m.user_id, "join_alliance", { alliance_id: m.alliance_id }, at);
      joined++;
    } catch (e) {
      // the first 2 days of an active alliance are over: the invitation has lapsed (by design)
      if (e instanceof Error && e.message.includes("ALLIANCE_NOT_FORMING")) late++;
      else failed++;
    }
  }
  if (accepted + skipped + joined + late + failed > 0) {
    console.log(
      `Вызовы: принято ${accepted}, ленивые пропустили ${skipped}; союзы: вступили ${joined}` +
        (late > 0 ? `, опоздали (прошли 2 дня после старта) ${late}` : "") +
        (failed > 0 ? `; отказано сервером ${failed}` : ""),
    );
  }
}

async function finalizeChallenges(): Promise<void> {
  const r = await rpc<{ challenges: number; alliances: number }>("sim_finalize_challenges");
  if (r.challenges + r.alliances > 0) {
    console.log(`Вызовы и союзы: подведено итогов ${r.challenges + r.alliances}`);
  }
}

async function userByEmail(email: string | undefined): Promise<AuthUser> {
  if (!email) {
    console.error("Нужно --email <email>");
    process.exit(1);
  }
  const [user] = await listUsers((u) => (u.email ?? "").toLowerCase() === email.toLowerCase());
  if (!user) {
    console.error(`Нет пользователя ${email} — сначала зарегистрируйся в приложении.`);
    process.exit(1);
  }
  return user;
}

/** N bots of different personas become friends of the account (by its friend code, as a real player would) */
async function befriend(): Promise<void> {
  const user = await userByEmail(arg("email"));
  const count = Number(arg("count") ?? 5);
  if (!(count >= 1 && count <= 20)) {
    console.error("--count 1–20");
    process.exit(1);
  }
  const { data: profile } = await sim()
    .from("profiles")
    .select("friend_code")
    .eq("id", user.id)
    .single();
  const code = (profile as { friend_code: string | null } | null)?.friend_code;
  if (!code) throw new Error("у аккаунта нет кода друга");
  const players = await loadBots();
  if (players.length === 0) {
    console.error("Ботов нет — сначала npm run sim:seed.");
    process.exit(1);
  }
  // round-robin over personas: one of each first
  const byPersona = new Map<string, Player[]>();
  for (const p of players) byPersona.set(p.persona.id, [...(byPersona.get(p.persona.id) ?? []), p]);
  const picked: Player[] = [];
  for (let round = 0; picked.length < count && round < players.length; round++) {
    for (const list of byPersona.values()) {
      const p = list[round];
      if (p && picked.length < count) picked.push(p);
    }
  }
  const s = await rpc<Summary>("sim_summary");
  const names: string[] = [];
  for (const p of picked) {
    const r = await actAs<{ name?: string; already_friends?: boolean }>(
      p.userId,
      "add_friend",
      { code },
      s.now,
    );
    names.push(`${p.persona.id}${r.already_friends ? " (уже друг)" : ""}`);
  }
  console.log(`Друзья ${user.email}: +${picked.length} бота — ${names.join(", ")}`);
}

/** A friend bot challenges the account: a random metric (a skill of the account), 3 or 7 days */
async function challenge(): Promise<void> {
  const user = await userByEmail(arg("email"));
  const { data: rows } = await sim()
    .from("friendships")
    .select("user_low, user_high")
    .or(`user_low.eq.${user.id},user_high.eq.${user.id}`);
  const friendIds = ((rows ?? []) as { user_low: string; user_high: string }[]).map((f) =>
    f.user_low === user.id ? f.user_high : f.user_low,
  );
  const bots = (await loadBots()).filter((p) => friendIds.includes(p.userId));
  if (bots.length === 0) {
    console.error("Среди друзей нет ботов — сначала npm run sim:befriend -- --email <email>.");
    process.exit(1);
  }
  const s = await rpc<Summary>("sim_summary");
  const r = rng(`${user.id}:${s.now}`);
  const bot = bots[Math.floor(r() * bots.length)]!;
  const metrics = ["skill_hours", "plan_days", "league_points"] as const;
  const metric = metrics[Math.floor(r() * metrics.length)]!;
  let skill: string | null = null;
  if (metric === "skill_hours") {
    const characterId = await characterOf(user.id);
    const { data } = await sim()
      .from("character_skills")
      .select("name")
      .eq("character_id", characterId);
    const names = ((data ?? []) as { name: string }[]).map((x) => x.name);
    skill = names[Math.floor(r() * names.length)] ?? bot.skills[0]?.def.name ?? "Бег";
  }
  const days = r() < 0.5 ? 3 : 7;
  await actAs(
    bot.userId,
    "create_challenge",
    { opponent_id: user.id, metric, skill_name: skill, duration_days: days },
    s.now,
  );
  console.log(
    `Бот (${bot.persona.id}) бросил вызов ${user.email}: ${metric}${skill ? ` «${skill}»` : ""}, ${days} дн.`,
  );
}

async function day(): Promise<void> {
  const now = await today();
  const date = arg("date") ?? now;
  if (date > now) {
    // sim_act_as refuses moments ahead of the clock (SIM_FUTURE_MOMENT): move the clock first
    console.error(
      `${date} ещё не наступил (сейчас ${now}). Сначала sim:time --set "${date} 09:00".`,
    );
    process.exit(1);
  }
  await liveDay(await loadBots(), date);
}

/** The rest of the week: each later day moves the virtual clock to that day first — data never runs ahead of it */
async function week(): Promise<void> {
  const players = await loadBots();
  const start = await today();
  const sunday = addDays(weekStart(start), 6);
  for (let d = start; d <= sunday; d = addDays(d, 1)) {
    if (d > start) await rpc("sim_set_virtual_now", { p_at: atChisinau(d, "23:30") });
    await liveDay(players, d);
  }
  if (sunday > start) {
    console.log(
      `Виртуальное время → ${sunday} 23:30 (Кишинёв). Вернуть реальное: npm run sim:time -- --real`,
    );
  }
}

async function finalize(): Promise<void> {
  const current = weekStart(await today());
  const groups = await rpc<number>("sim_finalize_week", { p_week_start: current });
  const next = addDays(current, 7);
  await rpc("sim_set_virtual_now", { p_at: atChisinau(next, "09:00") });
  await rpc("sim_open_week", { p_week_start: next });
  console.log(
    `Итоги недели ${current}: групп ${groups}. Виртуальное время → ${next} 09:00 (Кишинёв), неделя открыта.`,
  );
  await finalizeChallenges();
}

/** What _sim_purge_future removed (counts) + bots registered in the virtual future (deleted here) */
type PurgeSummary = Record<string, number> & { future_bot_ids: string[] };

async function time(): Promise<void> {
  if (flag("real")) {
    // the way back purges the simulator's future (sim_set_virtual_now(null) → _sim_purge_future)
    await rpc("sim_set_virtual_now", { p_at: null });
    console.log("Время — реальное.");
    const { data } = await sim()
      .from("app_settings")
      .select("value")
      .eq("key", "sim_last_purge")
      .maybeSingle();
    const purge = data ? (JSON.parse((data as { value: string }).value) as PurgeSummary) : null;
    if (purge) {
      const { future_bot_ids: futureBots, ...counts } = purge;
      const removed = Object.entries(counts).filter(([, n]) => n > 0);
      console.log(
        removed.length
          ? `Будущее симулятора удалено: ${removed.map(([k, n]) => `${k} ${n}`).join(", ")}.`
          : "Данных из будущего не было.",
      );
      if (futureBots.length > 0) await deleteBots(futureBots);
    }
    await finalizeChallenges();
    return;
  }
  const value = arg("set");
  const m = value ? /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})$/.exec(value) : null;
  if (!m) {
    console.error('Нужно --set "YYYY-MM-DD HH:MM" (время Кишинёва) или --real');
    process.exit(1);
  }
  await rpc("sim_set_virtual_now", { p_at: atChisinau(m[1]!, m[2]!) });
  console.log(`Виртуальное время: ${m[1]} ${m[2]} (Кишинёв).`);
  await finalizeChallenges();
}

async function me(): Promise<void> {
  const email = arg("email");
  const weeks = Number(arg("weeks") ?? 3);
  const personaId = (arg("persona") ?? "steady") as PersonaId;
  if (
    !email ||
    !["steady", "average", "lazy"].includes(personaId) ||
    !(weeks >= 1 && weeks <= 12)
  ) {
    console.error("Нужно --email <email> --weeks 1–12 --persona steady|average|lazy");
    process.exit(1);
  }
  const [user] = await listUsers((u) => (u.email ?? "").toLowerCase() === email.toLowerCase());
  if (!user) {
    console.error(`Нет пользователя ${email} — сначала зарегистрируйся в приложении.`);
    process.exit(1);
  }
  await rpc("sim_enable");
  const characterId = await characterOf(user.id);
  const now = await today();
  const start = addDays(weekStart(now), -7 * weeks);
  const r = rng(email);
  const pool3 = [...SKILLS];
  const defs: SkillDef[] = [];
  while (defs.length < 3) defs.push(pool3.splice(Math.floor(r() * pool3.length), 1)[0]!);
  for (const [i, s] of defs.entries()) {
    await actAs(
      user.id,
      "create_skill",
      { name: s.name, attributes: s.attributes, icon: s.icon },
      atChisinau(start, `08:0${i + 1}`),
    );
  }
  const player: Player = {
    userId: user.id,
    characterId,
    key: email,
    persona: PERSONAS[personaId],
    botIndex: 0,
    skills: (await skillsOf(characterId, defs)).filter((s) =>
      defs.some((d) => d.name === s.def.name),
    ),
    registeredOn: start,
  };
  for (let d = start; d < now; d = addDays(d, 1)) await liveDay([player], d);
}

async function deleteBots(ids: string[]): Promise<void> {
  await pool(ids, PARALLEL, async (id) => {
    const { error } = await sim().auth.admin.deleteUser(id);
    if (error) throw new Error(`deleteUser: ${error.message}`);
  });
  console.log(`Удалено ботов: ${ids.length}.`);
}

async function reset(): Promise<void> {
  const r = await rpc<{ bot_ids: string[] }>("sim_reset");
  await deleteBots(r.bot_ids);
}

async function disable(): Promise<void> {
  const r = await rpc<{ bot_ids: string[] }>("sim_disable");
  await deleteBots(r.bot_ids);
  console.log("Симулятор выключен");
}

const COMMANDS: Record<string, () => Promise<void>> = {
  morning: () => phase("morning"),
  evening: () => phase("evening"),
  enable: async () => {
    await rpc("sim_enable");
    console.log("Симулятор включён.");
  },
  seed,
  day,
  week,
  finalize,
  time,
  me,
  befriend,
  challenge,
  reset,
  disable,
};

const command = process.argv[2] ?? "";
const run = COMMANDS[command];
if (!run) {
  console.error(`Неизвестная команда «${command}». Есть: ${Object.keys(COMMANDS).join(", ")}`);
  process.exit(1);
}
run()
  .then(() => (quiet ? undefined : printSummary()))
  .catch((e: unknown) => {
    console.error(`Ошибка: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  });
