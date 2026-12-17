/* ====================================================
   Floors 1-5 are built per run from hand-made rooms
   (rooms.ts) shuffled onto a grid; floor 6, the NEXUS
   chamber, stays hand-made.
   1. a 5 x 4 grid of slots; a few are left solid, now and
      then two side by side become one big room
   2. every slot gets a room from this floor's pool (themed:
      racks, labs, offices...), maybe mirrored
   3. doors: a random tree through the slots (so everything
      is reachable), plus a few extra doors for loops. Not
      every pair of neighbours connects
   4. start: a random room. Stairs: a random room at least
      MIN_EXIT steps away on foot
   5. dead-end side rooms get a locked door (loot behind
      it, keycard somewhere you can reach)
   The result uses the same letters as the hand-drawn maps
   (data.ts), so shuffleFloor() then places enemies, items,
   traps and terminals exactly as before.
   ==================================================== */

import { floorRng } from "@/game/placement";
import { roomPool, bigRoom, mirror, ROOM_W, ROOM_H, CORRIDOR_NAME } from "@/game/rooms";

export const COLS = 5;
export const ROWS = 4;
const SX = ROOM_W + 1, SY = ROOM_H + 1; // a slot plus the wall between slots
export const GEN_W = COLS * SX + 1;
export const GEN_H = ROWS * SY + 1;
export const MIN_EXIT = 40; // the stairs are at least this many steps from the start, on foot

interface Room { x: number; y: number; w: number; h: number; name: string }
type P = { x: number; y: number };

/* The same floor is asked for more than once per run (the walls at the start, the full floor on the way
   down): keep the last few. Room names too, for the header */
const made = new Map<string, { rows: string[]; rooms: Room[] }>();
function build(floor: number, seed: number, template: string[]) {
  const id = `${floor}|${seed}`;
  const hit = made.get(id);
  if (hit) return hit;
  const out = buildFloor(floor, seed, template);
  made.set(id, out);
  if (made.size > 24) made.delete(made.keys().next().value!);
  return out;
}
export function generateFloor(floor: number, seed: number, template: string[]): string[] {
  return build(floor, seed, template).rows;
}
/* the name of the room you're standing in (null between rooms, in a doorway) */
export function roomNameAt(floor: number, seed: number, template: string[], x: number, y: number): string | null {
  const r = build(floor, seed, template).rooms.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  return r?.name ?? null;
}

function buildFloor(floor: number, seed: number, template: string[]): { rows: string[]; rooms: Room[] } {
  const rng = floorRng(seed ^ 0x6a9e, floor);
  const rnd = (lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
  const pick = <T,>(xs: T[]) => xs[Math.floor(rng() * xs.length)];
  const W = GEN_W, H = GEN_H;
  const g: string[][] = Array.from({ length: H }, () => Array(W).fill("#"));
  const slot = (c: number, r: number) => r * COLS + c;

  // 1. which slots are solid, which pairs are big rooms. The rest must stay joined up.
  const filled = (empty: Set<number>) => {
    const open = [...Array(COLS * ROWS).keys()].filter((i) => !empty.has(i));
    const seen = new Set([open[0]]);
    const q = [open[0]];
    while (q.length) {
      const i = q.shift()!;
      const c = i % COLS, r = Math.floor(i / COLS);
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc, nr = r + dr, n = slot(nc, nr);
        if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS || empty.has(n) || seen.has(n)) continue;
        seen.add(n); q.push(n);
      }
    }
    return seen.size === open.length;
  };
  let empty = new Set<number>();
  for (let tries = 0; tries < 50; tries++) {
    const e = new Set<number>();
    const n = rnd(2, 4);
    while (e.size < n) e.add(rnd(0, COLS * ROWS - 1));
    if (filled(e)) { empty = e; break; }
  }
  const bigs: number[] = []; // left slot of each big room
  for (let i = 0, want = rnd(1, 2); i < 30 && bigs.length < want; i++) {
    const c = rnd(0, COLS - 2), r = rnd(0, ROWS - 1), a = slot(c, r);
    const taken = (k: number) => empty.has(k) || bigs.some((b) => b === k || b + 1 === k);
    if (!taken(a) && !taken(a + 1)) bigs.push(a);
  }
  const bigLeftOf = (i: number) => bigs.find((b) => b === i || b + 1 === i);

  // 2. a room in every slot (no two the same side by side, if the pool allows)
  const pool = roomPool(floor);
  const rooms: Room[] = [];
  const nameOf = new Map<number, string>();
  const stamp = (rows: string[], x0: number, y0: number) => rows.forEach((row, y) => [...row].forEach((ch, x) => { g[y0 + y][x0 + x] = ch; }));
  for (let i = 0; i < COLS * ROWS; i++) {
    if (empty.has(i)) continue;
    const c = i % COLS, r = Math.floor(i / COLS), x0 = c * SX + 1, y0 = r * SY + 1;
    const big = bigLeftOf(i);
    if (big !== undefined) {
      if (big !== i) continue;
      const def = bigRoom(floor);
      stamp(mirror(def.rows, rng() < 0.5, rng() < 0.5), x0, y0);
      rooms.push({ x: x0, y: y0, w: SX + ROOM_W, h: ROOM_H, name: def.name });
      continue;
    }
    const nearby = [nameOf.get(i - 1), nameOf.get(i - COLS)];
    let def = pick(pool);
    for (let t = 0; t < 6 && nearby.includes(def.name); t++) def = pick(pool);
    nameOf.set(i, def.name);
    stamp(mirror(def.rows, rng() < 0.5, rng() < 0.5), x0, y0);
    rooms.push({ x: x0, y: y0, w: ROOM_W, h: ROOM_H, name: def.name });
  }

  // 3. doors: a random tree through the slots, plus some loops
  const parent = Array.from({ length: COLS * ROWS }, (_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  for (const b of bigs) parent[root(b + 1)] = root(b);
  const edges: [number, number][] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const i = slot(c, r);
    if (empty.has(i)) continue;
    if (c + 1 < COLS && !empty.has(i + 1) && !(bigLeftOf(i) === i && bigs.includes(i))) edges.push([i, i + 1]);
    if (r + 1 < ROWS && !empty.has(i + COLS)) edges.push([i, i + COLS]);
  }
  for (let i = edges.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [edges[i], edges[j]] = [edges[j], edges[i]]; }
  const door = ([a, b]: [number, number]) => {
    const c = a % COLS, r = Math.floor(a / COLS);
    if (b === a + 1) g[r * SY + 1 + 4][(c + 1) * SX] = ".";
    else g[(r + 1) * SY][c * SX + 1 + 6] = ".";
  };
  for (const e of edges) {
    const ra = root(e[0]), rb = root(e[1]);
    if (ra !== rb) { parent[ra] = rb; door(e); }
    else if (rng() < 0.22) door(e); // an extra door: a loop
  }

  // the floor tile of a room nearest its middle
  const centre = (r: Room): P => {
    const mx = r.x + Math.floor(r.w / 2), my = r.y + Math.floor(r.h / 2);
    let best: P = { x: mx, y: my }, bd = Infinity;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      const d = Math.abs(x - mx) + Math.abs(y - my);
      if (g[y][x] === "." && d < bd) { bd = d; best = { x, y }; }
    }
    return best;
  };

  // walking distances from a point
  const distFrom = (s: P) => {
    const d: number[][] = Array.from({ length: H }, () => Array(W).fill(-1));
    d[s.y][s.x] = 0;
    const q = [s];
    while (q.length) {
      const c = q.shift()!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = c.x + dx, ny = c.y + dy;
        if (g[ny]?.[nx] !== "." || d[ny][nx] >= 0) continue;
        d[ny][nx] = d[c.y][c.x] + 1;
        q.push({ x: nx, y: ny });
      }
    }
    return d;
  };
  // something solid (a person, the shop) may stand at `at` only if every open tile can still be reached
  const reach = (s: P) => { const d = distFrom(s); let n = 0; d.forEach((row) => row.forEach((v) => { if (v >= 0) n++; })); return n; };
  const placeSolid = (ch: string, candidates: P[], from: P): boolean => {
    const before = reach(from);
    for (const at of candidates) {
      if (g[at.y][at.x] !== ".") continue;
      g[at.y][at.x] = ch;
      if (reach(from) === before - 1) return true;
      g[at.y][at.x] = ".";
    }
    return false;
  };

  // 4. start: any room. Stairs: a random room at least MIN_EXIT steps away on foot (else the furthest)
  const startRoom = pick(rooms.filter((r) => r.name !== CORRIDOR_NAME[floor])); // a proper room: the shop and uplink wait there
  const start = centre(startRoom);
  const d0 = distFrom(start);
  // (never in a corridor piece: the stairs would sit in the only way through)
  const away = rooms.filter((r) => r !== startRoom && r.name !== CORRIDOR_NAME[floor]).map((r) => ({ r, d: d0[centre(r).y][centre(r).x] }));
  const far = away.filter((a) => a.d >= MIN_EXIT);
  const exitRoom = far.length ? pick(far).r : away.sort((a, b) => b.d - a.d)[0].r;
  // the stairs tile: near the room's middle, and never one you'd have to walk over to get anywhere
  // (with a mini-boss alive the stairs throw you back, so you can't pass them)
  const exitTiles: P[] = [];
  for (let y = exitRoom.y; y < exitRoom.y + exitRoom.h; y++) for (let x = exitRoom.x; x < exitRoom.x + exitRoom.w; x++) exitTiles.push({ x, y });
  const mid = centre(exitRoom);
  exitTiles.sort((a, b) => Math.abs(a.x - mid.x) + Math.abs(a.y - mid.y) - (Math.abs(b.x - mid.x) + Math.abs(b.y - mid.y)));
  const before = (() => { const d = distFrom(start); let n = 0; d.forEach((row) => row.forEach((v) => { if (v >= 0) n++; })); return n; })();
  let exit = mid;
  for (const t of exitTiles) {
    if (g[t.y][t.x] !== "." || (t.x === start.x && t.y === start.y)) continue;
    g[t.y][t.x] = "#";
    const d = distFrom(start); let n = 0; d.forEach((row) => row.forEach((v) => { if (v >= 0) n++; }));
    g[t.y][t.x] = ".";
    if (n === before - 1) { exit = t; break; }
  }
  g[start.y][start.x] = "@";
  g[exit.y][exit.x] = ">";

  // the shop and the uplink wait in the start room, against a wall, like on the hand-drawn floors
  const startWall: P[] = [];
  for (let y = startRoom.y; y < startRoom.y + startRoom.h; y++) for (let x = startRoom.x; x < startRoom.x + startRoom.w; x++) {
    const besideWall = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy][x + dx] === "#");
    if (besideWall && Math.abs(x - start.x) + Math.abs(y - start.y) >= 3) startWall.push({ x, y });
  }
  const count = (ch: string) => template.join("").split(ch).length - 1;
  for (const ch of ["$", "U"]) if (count(ch)) placeSolid(ch, startWall, start);

  // the way from the start to the stairs (to keep it clear of locked doors)
  const dExit = distFrom(exit);
  const total = d0[exit.y][exit.x];
  const onPath = (x: number, y: number) => d0[y][x] >= 0 && dExit[y][x] >= 0 && d0[y][x] + dExit[y][x] === total;

  // 5. side rooms with a single way in, off the main path: a locked door, loot inside
  const openings = (r: Room) => {
    const out: P[] = [];
    for (let x = r.x; x < r.x + r.w; x++) { if (g[r.y - 1][x] === ".") out.push({ x, y: r.y - 1 }); if (g[r.y + r.h][x] === ".") out.push({ x, y: r.y + r.h }); }
    for (let y = r.y; y < r.y + r.h; y++) { if (g[y][r.x - 1] === ".") out.push({ x: r.x - 1, y }); if (g[y][r.x + r.w] === ".") out.push({ x: r.x + r.w, y }); }
    return out;
  };
  const wantsDoors = count("D") > 0;
  let doors = 0;
  if (wantsDoors) {
    for (const r of rooms) {
      if (doors >= 2 || r === startRoom || r === exitRoom) continue;
      const ways = openings(r);
      const c = centre(r);
      if (ways.length !== 1 || onPath(c.x, c.y) || onPath(ways[0].x, ways[0].y)) continue;
      g[ways[0].y][ways[0].x] = "D";
      doors++;
    }
  }

  // her shrine (floor 2): a worn panel in a wall with a corridor right in front of it (north side)
  if (template.join("").includes("▓")) {
    const spots: P[] = [];
    for (let y = 2; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      if (g[y][x] === "#" && g[y - 1][x] === "." && g[y][x - 1] === "#" && g[y][x + 1] === "#" && !onPath(x, y - 1)) spots.push({ x, y });
    }
    const s = spots[Math.floor(rng() * spots.length)];
    if (s) g[s.y][s.x] = "▓";
  }

  // fixed people: the NPC about halfway, the mini-boss (if this floor has one) in a big room most of the way
  // there. Inside rooms only, where they can't block a corridor.
  const inRooms = (lo: number, hi: number) => {
    const cells: P[] = [];
    for (const r of rooms) for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
      const f = d0[y][x] / total;
      if (g[y][x] === "." && f >= lo && f <= hi) cells.push({ x, y });
    }
    for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
    return cells;
  };
  for (let i = 0; i < count("N"); i++) placeSolid("N", inRooms(0.25, 0.6), start);
  if (count("M")) {
    const big = [...rooms].filter((r) => r !== exitRoom && r !== startRoom).sort((a, b) => b.w * b.h - a.w * a.h)
      .find((r) => { const c = centre(r); return d0[c.y][c.x] / total > 0.4; });
    placeSolid("M", [...(big ? [centre(big)] : []), ...inRooms(0.5, 0.9)], start);
  }

  // the movable things: about 1.6x the hand-drawn floor's numbers (it's bigger), placed anywhere for now;
  // shuffleFloor() puts them properly
  const scale: Record<string, number> = { E: 1.7, "+": 1.6, W: 1, A: 1, X: 2, T: 1.5, "?": 1, K: 1 };
  const loose: P[] = [];
  // (never on the tile in front of her shrine panel: you have to stand there to push it)
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (g[y][x] === "." && g[y + 1][x] !== "▓") loose.push({ x, y });
  for (const [ch, k] of Object.entries(scale)) {
    const n = ch === "K" ? (doors > 0 ? 1 : 0) : Math.round(count(ch) * k);
    for (let i = 0; i < n && loose.length; i++) {
      const at = loose.splice(Math.floor(rng() * loose.length), 1)[0];
      g[at.y][at.x] = ch;
    }
  }
  return { rows: g.map((r) => r.join("")), rooms };
}
