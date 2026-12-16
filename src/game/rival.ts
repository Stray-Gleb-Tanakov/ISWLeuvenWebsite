/* ====================================================
   The race. On some runs a second "runner" joins:
   xX_definitely_human_Xx. It's her, pretending to be a
   player, and not hiding it well. She races you to each
   floor's stairs, one step for most of yours.
   - She cheats: locked doors and the mini-boss's stairwell
     don't stop her ("i have a badge for everything"), and
     now and then she "lags" a few tiles ahead.
   - Walk into her: she's a normal human. She eats sandwiches.
   - She wins a floor: the next floor's enemies already know
     you're coming. Three wins in a row and she gets bored.
   - You win a floor: "whatever. i wasn't even trying." and
     she sulks for the rest of the run.
   ==================================================== */

import type { GameState, Rival } from "@/game/types";

export const RIVAL_NAME = "xX_definitely_human_Xx";
export const RIVAL_CHANCE = 0.25;
const TAG = `[${RIVAL_NAME}]`;

const say = (state: GameState, ...lines: string[]): GameState => ({ ...state, log: [...state.log, ...lines].slice(-60) }); // the engine keeps 60 lines
export const racing = (r: Rival | undefined): r is Rival => !!r && !r.over;

/* A free tile next to (x, y) on the floor, for her to stand on */
function besides(state: GameState, floor: number, x: number, y: number): { x: number; y: number } {
  const map = state.maps[floor];
  for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [2, 0], [0, 2]]) {
    const nx = x + dx, ny = y + dy;
    if (map[ny]?.[nx] === "." && !state.enemies.some((e) => e.alive && e.floor === floor && e.x === nx && e.y === ny)) return { x: nx, y: ny };
  }
  return { x, y };
}

export function spawnRival(state: GameState): GameState {
  const p = state.player!;
  const at = besides(state, p.floor, p.x, p.y);
  return say({ ...state, rival: { ...at, floor: p.floor, wins: 0, ahead: false, tick: 0, idle: 0 } },
    "", `>> ${RIVAL_NAME} joined the floor. <<`, `${TAG} hi fellow human. race you to the stairs. :)`, "");
}

/* Her way to the stairs: walls stop her, nothing else does */
function nextStep(state: GameState, r: Rival): { x: number; y: number }[] {
  const map = state.maps[r.floor];
  const key = (x: number, y: number) => y * 1000 + x;
  const prev = new Map<number, number>([[key(r.x, r.y), -1]]);
  const queue = [{ x: r.x, y: r.y }];
  while (queue.length) {
    const c = queue.shift()!;
    if (map[c.y][c.x] === ">") {
      const path: { x: number; y: number }[] = [];
      for (let k = key(c.x, c.y); k !== key(r.x, r.y); k = prev.get(k)!) path.unshift({ x: k % 1000, y: Math.floor(k / 1000) });
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = { x: c.x + dx, y: c.y + dy };
      const ch = map[n.y]?.[n.x];
      if (ch === undefined || ch === "#" || ch === "▓" || prev.has(key(n.x, n.y))) continue;
      prev.set(key(n.x, n.y), key(c.x, c.y));
      queue.push(n);
    }
  }
  return [];
}

/* You took a step: so does she (mostly) */
export function stepRival(state: GameState): GameState {
  const r = state.rival;
  const p = state.player;
  if (!racing(r) || !p || r.floor !== p.floor || r.ahead) return state;
  const tick = r.tick + 1;
  if (r.idle > 0) return { ...state, rival: { ...r, tick, idle: r.idle - 1 } };
  if (tick % 3 === 0) return { ...state, rival: { ...r, tick } }; // a bit slower than you, if you know where you're going
  if (Math.random() < 0.04) {
    return say({ ...state, rival: { ...r, tick, idle: 4 } }, `${TAG} brb. getting a sandwich. a normal human thing.`);
  }
  const path = nextStep(state, r).filter((t) => !(t.x === p.x && t.y === p.y));
  if (!path.length) return { ...state, rival: { ...r, tick } };
  const lag = Math.random() < 0.05 && path.length > 3;
  const to = path[lag ? 2 : 0];
  let next: GameState = { ...state, rival: { ...r, x: to.x, y: to.y, tick } };
  if (lag) next = say(next, `${TAG} lag. that was lag.`);
  if (state.maps[r.floor][to.y][to.x] === ">") {
    next = say({ ...next, rival: { ...next.rival!, ahead: true } }, `${TAG} gg. i'm at the stairs. no rush. :)`);
  }
  return next;
}

/* You walked into her */
export function bumpRival(state: GameState): GameState {
  const r = state.rival!;
  const p = state.player!;
  const far = (t: { x: number; y: number }) => Math.abs(t.x - p.x) + Math.abs(t.y - p.y) >= 3;
  // further along her way to the stairs if she can, otherwise anywhere open a few steps off: never still in your way
  const map = state.maps[r.floor];
  const open: { x: number; y: number }[] = [];
  map.forEach((row, y) => [...row].forEach((ch, x) => { const d = Math.abs(x - p.x) + Math.abs(y - p.y); if (ch === "." && d >= 3 && d <= 6) open.push({ x, y }); }));
  const to = nextStep(state, r).slice(2).find((t) => far(t) && map[t.y][t.x] !== ">") ?? open[Math.floor(Math.random() * open.length)] ?? r;
  return say({ ...state, rival: { ...r, x: to.x, y: to.y } },
    `${TAG} oh. hi. i'm a normal human runner. i eat food. like sandwiches.`, "(She glitches a few tiles away.)");
}

/* You went down a floor: who won it? */
export function rivalOnDescend(before: GameState, after: GameState): GameState {
  const r = before.rival;
  if (!racing(r) || !after.player) return after;
  const floor = after.player.floor;
  if (!r.ahead) {
    return say({ ...after, rival: { ...r, over: "sulking" } }, `${TAG} whatever. i wasn't even trying.`, `>> ${RIVAL_NAME} left the floor. <<`);
  }
  const wins = r.wins + 1;
  if (wins >= 3) {
    return say({ ...after, rival: { ...r, wins, over: "bored" } }, `${TAG} this is boring. you're boring.`, `>> ${RIVAL_NAME} disconnected. <<`);
  }
  if (floor >= after.maps.length - 1) return { ...after, rival: { ...r, wins, over: "finished" } };
  const at = besides(after, floor, after.player.x, after.player.y);
  return say({ ...after, rival: { ...r, ...at, floor, wins, ahead: false, tick: 0, idle: 0 }, huntedFloor: floor },
    `${TAG} took you long enough :)`, `${TAG} i told everyone on this floor you're coming. as a human. humans do that.`,
    ">> The enemies on this floor already know you're here. <<");
}
