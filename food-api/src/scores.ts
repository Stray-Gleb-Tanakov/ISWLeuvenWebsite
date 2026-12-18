import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { Hono } from "hono";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { gameDb } from "./db.ts";

// ---- Mainframe Breach leaderboard (/mainframe_breach) ----

// sha256 of the uppercased hidden site flags -> flag id. Keep in sync with src/game/flags.ts.
const FLAG_HASHES = new Map([
  ["8261aadbd667c485bcd8f7ac77fda73ed0397bf109c9cba1887a4190d6169156", "source"],
  ["d0670190ae61fa8ed283425980f7f059aeebf8312e82fe882c0121db5a146b22", "console"],
  ["00237443d3f0c90a1d546193e87b9f52ab9ac2a5f2a9350704f02aab4319360c", "robots"],
  ["f03090678010dca4f816015ce421c053adfef8ec0b8c68ef3d2e0358dc4055b9", "header"],
  ["97ad7c77062e795f768e3ff6471eba07b1f813866046b8784e8847f4e3532f50", "zerowidth"],
  ["b0300ef068febf6c2961a6f6e915e731bd1b4a8644da99fed1541bc87808e9f2", "lost"],
  ["753e951283d9d2f5b6dc61249176e64da3110fd1806edb7f508191f285288ea1", "cookie"],
  ["8ae6c6952091855c1305249dd043fbd171443a15787e11bf323bc8c47e3b79db", "token"],
  ["80be2a7eb0ffe8579a8bfe6f1d66ed77c16e7c1fba9cc81c86b40940f7a4d2b3", "spectro"],
  ["849a6c1af5df75dd33edae7a67ce3d0f9a2134eb70cdd10d1661e94375560e2b", "debug"],
  ["c515a3718fd9b0478e46bf8e5a395148c0140d0e70c23c067d26f0e0ba40dc1a", "timelock"],
  ["9a625f0b4b12739992a07b9452cf41745c7cfa28d9747844ef6a42950295ecc6", "git"],
  ["c862755f5159098c417fe55a3ebc04a929da08c230b8fd03abe895d1d5080eb0", "zip"],
  ["3365c80c80534d31c4e707e8ffe190665ff5d0f2fda114c6cfe5f03da4b2cdbb", "sourcemap"],
  ["46740c34a5bd5af362f28fe29e86734713a1a1fee59b749d39327093a61821db", "print"],
  ["32bbf3b1fa242a16e9b16224c4cb88e9e331de0d6893097fadc6e5e902980577", "morse"],
  ["40d22aa950e28d36929930d4339b4149a48ea8777a30821d9b57f6dd9dbdf0c4", "alttext"],
  ["fb527a04270a43e207cf84d4da9477e504a3d0d489f82e974558176b0cf33e17", "shrine"],
  ["3d1c6b6b0406c6eb18daa2802777d85a55bf9f6c4ace2e223452098abb697991", "memory"],
  ["6f3275afbb3160b2d2389194de744b842ad3a14d23578851a98139d6a428fbad", "end_goodbye"],
  ["1be00fd1f489e7ea1628e0f3c9c4db4aa9a579f4302bc4d5a981a0a1bb4286df", "end_stay"],
  ["ea305987b8867078f344c4d3a9e1bfe779ba9e963be9807a313742547869a466", "end_unplug"],
  ["6bb51cbeb9e23b0498c989b8abb87a64b003c95bdc153dec816af90b0171c6be", "peek"],
]);
// Badge id -> flag it needs ("all" = every flag). Keep in sync with src/game/cosmetics.ts.
const BADGES = new Set(["source", "console", "robots", "header", "zerowidth", "lost", "cookie", "token", "spectro", "debug", "timelock", "git", "zip", "sourcemap", "print", "morse", "alttext", "shrine", "memory", "end_goodbye", "end_stay", "end_unplug", "peek", "all"]);
const FLAG_POINTS = 2500;
const SCORE_VERSION = 1; // bump together with SCORE_VERSION in src/game/score.ts when scoring changes
const MAX_GAME_SCORE = 80000; // comfortably above a perfect run
const CLASSES = new Set(["Netrunner", "Cyborg", "Ghost", "Sysadmin", "Script Kiddie"]); // talk-mode runs aren't ranked yet
const SUBMIT_COOLDOWN_MS = 20_000;

// ---- Run tokens ----
// The game asks for a signed token when a run starts (POST /run) and sends it back with the score.
// That proves when the run started, so a score has to fit the time actually played, and each token
// counts once. It doesn't prove the run was real (the game runs in the browser, so nothing can),
// but a forged entry now needs a fresh token and real minutes of waiting, not one copied request.
// Without SCORE_RUN_SECRET a random key is made at start: a restart then voids runs in progress.
// A secret left as the template's "<random-hex>", or too short to be safe, counts as unset.
const realSecret = (value: string | undefined) => (value && value.length >= 20 && !value.includes("<") ? value : undefined);
const RUN_SECRET = realSecret(process.env.SCORE_RUN_SECRET) ? Buffer.from(process.env.SCORE_RUN_SECRET!) : randomBytes(32);
const RUN_TTL_MS = 6 * 60 * 60_000;
// Generous on purpose, so no real player is ever turned away: a perfect win is ~20k game points
// and takes many minutes, while these allow 100 points a second plus a minute's head start.
const MIN_SECONDS_PER_FLOOR = 30; // reaching floor N takes at least (N - 1) * this (the floors are big now)
const MAX_POINTS_PER_SECOND = 100;
const SCORE_HEAD_START_SECONDS = 60;

const usedRuns = new Map<string, number>(); // run id -> when it stops mattering (token expiry)

/** Does this score fit the time the run took? (exported for the tests) */
export function plausible(gameScore: number, floor: number, seconds: number): boolean {
  return seconds >= (floor - 1) * MIN_SECONDS_PER_FLOOR && gameScore <= (seconds + SCORE_HEAD_START_SECONDS) * MAX_POINTS_PER_SECOND;
}

// ---- Who sent it ----
// The site sits behind proxies that add to X-Forwarded-For; the client can put anything in front of what
// they add. So count from the right: with TRUSTED_PROXIES=n (the proxies in front of this server, the
// ones that append), the client is the n-th entry from the end. Unset: 1 (the entry the nearest proxy
// added). Set it to match the real setup; get it wrong and the per-IP cooldown is either shared by
// everyone or dodgeable, which is why the board-wide cap below doesn't depend on it.
const TRUSTED_PROXIES = Math.max(1, Number(process.env.TRUSTED_PROXIES) || 1);
export function clientIp(forwardedFor: string | undefined, trusted = TRUSTED_PROXIES): string {
  const hops = (forwardedFor ?? "").split(",").map((h) => h.trim()).filter(Boolean);
  if (!hops.length) return "unknown";
  return hops[Math.max(0, hops.length - trusted)];
}

// ---- The whole board's cap ----
// However the addresses look, at most this many scores get in per window: spam can't flood the board.
const BOARD_CAP = 20;
const BOARD_WINDOW_MS = 10 * 60_000;
const recentInserts: number[] = [];
export function boardFull(now: number, recent: number[] = recentInserts, cap = BOARD_CAP, windowMs = BOARD_WINDOW_MS): boolean {
  while (recent.length && now - recent[0] > windowMs) recent.shift();
  return recent.length >= cap;
}

const sign = (payload: string) => createHmac("sha256", RUN_SECRET).update(payload).digest("base64url");

const sameText = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** The run's id and start time, or why the token is no good */
function readRun(token: unknown, now: number): { id: string; startedAt: number } | string {
  if (typeof token !== "string" || token.length > 200) return "missing";
  const [id, started, sig] = token.split(".");
  const startedAt = Number(started);
  if (!id || !sig || !Number.isInteger(startedAt) || !sameText(sig, sign(`${id}.${started}`))) return "invalid";
  if (now - startedAt > RUN_TTL_MS || startedAt > now) return "expired";
  if (usedRuns.has(id)) return "used";
  return { id, startedAt };
}

// ---- Moderation ----
// SCORES_ADMIN_TOKEN (food-api-secrets) unlocks GET /admin and DELETE /. Unset: both are off.
const ADMIN_TOKEN = realSecret(process.env.SCORES_ADMIN_TOKEN);
const isAdmin = (given: string | undefined) => Boolean(ADMIN_TOKEN && given && sameText(given, ADMIN_TOKEN));

const lastSubmit = new Map<string, number>();

// Forget old cooldowns and spent runs now and then, so the maps can't grow forever
setInterval(() => {
  const now = Date.now();
  for (const [ip, t] of lastSubmit) if (now - t > SUBMIT_COOLDOWN_MS) lastSubmit.delete(ip);
  for (const [id, until] of usedRuns) if (now > until) usedRuns.delete(id);
}, 60_000).unref();

export const scores = new Hono();

// A run starts: hand out its token. Nothing is stored, so asking for many costs nothing.
scores.post("/run", (c) => {
  const id = randomBytes(12).toString("base64url");
  const started = String(Date.now());
  return c.json({ run: `${id}.${started}.${sign(`${id}.${started}`)}` }, 201);
});

// Moderation: the latest 100 entries with their ids
scores.get("/admin", async (c) => {
  if (!ADMIN_TOKEN) return c.json({ error: "Moderation is not configured" }, 503);
  if (!isAdmin(c.req.header("X-Admin-Token"))) return c.json({ error: "Unauthorized" }, 401);
  const [rows] = await gameDb.query<RowDataPacket[]>(
    `SELECT id, version, name, score, game_score AS gameScore, flags_found AS flagsFound, floor,
            class_name AS className, won, created_at AS createdAt
     FROM game_scores ORDER BY created_at DESC LIMIT 100`,
  );
  c.header("Cache-Control", "no-store");
  return c.json(rows.map((r) => ({ ...r, won: Boolean(r.won) })));
});

// Moderation: remove one entry ({ "id": 12 }) or every entry with a name ({ "name": "test3" })
scores.delete("/", async (c) => {
  if (!ADMIN_TOKEN) return c.json({ error: "Moderation is not configured" }, 503);
  if (!isAdmin(c.req.header("X-Admin-Token"))) return c.json({ error: "Unauthorized" }, 401);
  const body = await c.req.json().catch(() => null);
  const id = body?.id;
  const name = typeof body?.name === "string" ? body.name : null;
  let result: ResultSetHeader;
  if (Number.isInteger(id) && id > 0) {
    [result] = await gameDb.query<ResultSetHeader>("DELETE FROM game_scores WHERE id = ?", [id]);
  } else if (name && name.length <= 16) {
    [result] = await gameDb.query<ResultSetHeader>("DELETE FROM game_scores WHERE name = ?", [name]);
  } else {
    return c.json({ error: 'Send { "id": <number> } or { "name": "<name>" }' }, 400);
  }
  console.log(`scores: moderation removed ${result.affectedRows} row(s) for ${JSON.stringify(body)}`);
  return c.json({ deleted: result.affectedRows });
});

scores.get("/", async (c) => {
  const [rows] = await gameDb.query<RowDataPacket[]>(
    `SELECT name, score, game_score AS gameScore, flags_found AS flagsFound, badge, floor,
            class_name AS className, won, created_at AS createdAt
     FROM game_scores WHERE version = ? ORDER BY score DESC, created_at ASC LIMIT 20`,
    [SCORE_VERSION],
  );
  c.header("Cache-Control", "public, max-age=10");
  return c.json(rows.map((r) => ({ ...r, won: Boolean(r.won) })));
});

scores.post("/", async (c) => {
  const ip = clientIp(c.req.header("x-forwarded-for"));
  const now = Date.now();
  if (boardFull(now)) return c.json({ error: "Lots of runners right now. Try again in a minute." }, 429);
  if (now - (lastSubmit.get(ip) ?? 0) < SUBMIT_COOLDOWN_MS) {
    return c.json({ error: "Slow down, runner. Try again in a few seconds." }, 429);
  }

  const body = await c.req.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const { className, floor, won, gameScore, flags, version, badge } = body ?? {};

  if (version !== SCORE_VERSION) return c.json({ error: "The game was updated. Refresh the page to submit." }, 409);
  const run = readRun(body?.run, now);
  if (run === "missing") return c.json({ error: "The game was updated. Refresh the page to submit." }, 409);
  if (run === "used") return c.json({ error: "This run is already on the leaderboard." }, 409);
  if (typeof run === "string") return c.json({ error: "This run's upload key is no good. Play a new run to submit." }, 400);
  if (!/^[\w .-]{1,16}$/.test(name)) return c.json({ error: "Name: 1-16 letters, digits, spaces, . _ -" }, 400);
  if (!CLASSES.has(className)) return c.json({ error: "Unknown class" }, 400);
  if (!Number.isInteger(floor) || floor < 1 || floor > 6) return c.json({ error: "Invalid floor" }, 400);
  if (typeof won !== "boolean" || (won && floor !== 6)) return c.json({ error: "Invalid result" }, 400);
  if (!Number.isInteger(gameScore) || gameScore < 0 || gameScore > MAX_GAME_SCORE) return c.json({ error: "Invalid score" }, 400);
  if (!Array.isArray(flags) || flags.length > 40) return c.json({ error: "Invalid flags" }, 400);
  // The score has to fit the time the run actually took
  const seconds = (now - run.startedAt) / 1000;
  if (!plausible(gameScore, floor, seconds)) {
    console.warn(`scores: implausible run rejected (${gameScore} pts, floor ${floor}, ${Math.round(seconds)} s)`);
    return c.json({ error: "That score doesn't add up for this run." }, 400);
  }

  const found = new Set(
    flags
      .filter((f): f is string => typeof f === "string" && f.length <= 100)
      .map((f) => createHash("sha256").update(f.trim().toUpperCase()).digest("hex"))
      .filter((h) => FLAG_HASHES.has(h))
      .map((h) => FLAG_HASHES.get(h)!),
  );
  // A badge only counts if the flags behind it were submitted with this score
  const earned = badge === "all" ? found.size === FLAG_HASHES.size : found.has(badge);
  if (badge != null && (!BADGES.has(badge) || !earned)) return c.json({ error: "You haven't earned that badge." }, 400);
  const score = gameScore + found.size * FLAG_POINTS;

  lastSubmit.set(ip, now);
  recentInserts.push(now);
  // Marked used before the insert, so two uploads of one run at once can't both get in
  usedRuns.set(run.id, run.startedAt + RUN_TTL_MS);
  try {
    await gameDb.query<ResultSetHeader>(
      `INSERT INTO game_scores (version, name, class_name, floor, won, game_score, flags_found, badge, score)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [SCORE_VERSION, name, className, floor, won, gameScore, found.size, badge ?? null, score],
    );
  } catch (err) {
    usedRuns.delete(run.id); // not saved: the player can try again with the same run
    lastSubmit.delete(ip);
    recentInserts.pop();
    throw err;
  }
  // real runs' timings, to tighten the limits above on real data later
  console.log(`scores: accepted ${gameScore} pts, floor ${floor}${won ? " (won)" : ""}, ${className}, ${Math.round(seconds)} s`);
  const [[{ position }]] = await gameDb.query<RowDataPacket[]>(
    "SELECT COUNT(*) + 1 AS position FROM game_scores WHERE version = ? AND score > ?",
    [SCORE_VERSION, score],
  );
  return c.json({ score, flagsFound: found.size, rank: Number(position) }, 201);
});
