// Run: npm test (node's own test runner; nothing here touches a database)
import { test } from "node:test";
import assert from "node:assert/strict";

// db.ts wants these to exist; the pool never connects in these tests
Object.assign(process.env, { GAME_DB_HOST: "x", GAME_DB_USER: "x", GAME_DB_PASSWORD: "x", GAME_DB_NAME: "x" });
const { clientIp, boardFull, plausible, scores } = await import("./scores.ts");

test("the client's address is counted from the right, so a forged X-Forwarded-For doesn't help", () => {
  // the client sent "1.2.3.4" itself; one proxy then appended the real address
  assert.equal(clientIp("1.2.3.4, 203.0.113.9", 1), "203.0.113.9");
  // two proxies (the edge proxy, then ingress): the client is second from the right
  assert.equal(clientIp("1.2.3.4, 203.0.113.9, 10.0.0.2", 2), "203.0.113.9");
  // fewer entries than proxies: the leftmost there is, never undefined
  assert.equal(clientIp("203.0.113.9", 2), "203.0.113.9");
  assert.equal(clientIp(undefined), "unknown");
  assert.equal(clientIp(" , "), "unknown");
});

test("the whole board takes at most 20 scores per 10 minutes, then frees up again", () => {
  const recent: number[] = [];
  const t0 = 1_000_000;
  for (let i = 0; i < 20; i++) { assert.equal(boardFull(t0 + i, recent), false); recent.push(t0 + i); }
  assert.equal(boardFull(t0 + 30, recent), true);
  assert.equal(boardFull(t0 + 10 * 60_000 + 25, recent), false); // the oldest have aged out
});

test("a score has to fit the time the run took", () => {
  assert.equal(plausible(20_000, 6, 30 * 60), true);   // a real win: half an hour, 20k
  assert.equal(plausible(20_000, 6, 60), false);       // floor 6 in a minute
  assert.equal(plausible(50_000, 3, 5 * 60), false);   // 50k points in 5 minutes
  assert.equal(plausible(500, 1, 10), true);           // died early: fine
});

test("a score without a valid run token is turned away, and moderation is off without its token", async () => {
  const post = await scores.request("/", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.7" },
    body: JSON.stringify({ version: 1, name: "forger", className: "Cyborg", floor: 6, won: true, gameScore: 30000, flags: [], run: "abc.123.forged" }),
  });
  assert.equal(post.status, 400);
  const admin = await scores.request("/admin");
  assert.equal(admin.status, 503); // SCORES_ADMIN_TOKEN isn't set here
});
