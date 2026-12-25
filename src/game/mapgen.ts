/* ====================================================
   Floors 1-5 are built per run from hand-made rooms
   (rooms.ts) shuffled onto a grid; floor 6, the NEXUS
   chamber, stays hand-made.
   1. a 5 x 4 grid of slots, every one a room; now and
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
import { roomPool, bigRoom, mirror, mazeRoom, shapeRoom, tidy, KITCHEN, ROOM_W, ROOM_H, CORRIDOR_NAME, TALL_NAME, L_NAME } from "@/game/rooms";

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
const made = new Map<string, { rows: string[]; rooms: Room[]; vents: P[] }>();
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
/* where a room is on a generated floor (all its parts) */
export function roomsNamed(floor: number, seed: number, template: string[], name: string): { x: number; y: number; w: number; h: number }[] {
  return build(floor, seed, template).rooms.filter((r) => r.name === name);
}
/* Each room has its own light (3D view): mostly normal; some dim, some flickering, a few under the red
   alarm light. Picked from the run's seed and where the room is, so parts of one tall or L room may differ:
   that's fine, it's a big room with more than one light. The start room is always normal (the shop's there). */
export type RoomLight = "normal" | "dim" | "flicker" | "alarm";
export function roomLightAt(floor: number, seed: number, template: string[], x: number, y: number): RoomLight | null {
  const built = build(floor, seed, template);
  const r = built.rooms.find((o) => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h);
  if (!r) return null;
  if (built.rows.slice(r.y, r.y + r.h).some((row) => row.slice(r.x, r.x + r.w).includes("@"))) return "normal";
  // a properly mixed hash (plain xor of the coordinates clumps: whole floors came out dim)
  let h = (seed ^ Math.imul(r.x + 1, 0x9e3779b1) ^ Math.imul(r.y + 1, 0x85ebca77) ^ Math.imul(floor + 1, 0xc2b2ae3d)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
  h = ((h ^ (h >>> 16)) >>> 0) % 100;
  return h < 60 ? "normal" : h < 75 ? "dim" : h < 90 ? "flicker" : "alarm";
}
/* every room on a generated floor (its parts: a tall or L room is several), for labelling the plan */
export function roomsOn(floor: number, seed: number, template: string[]): { x: number; y: number; w: number; h: number; name: string }[] {
  return build(floor, seed, template).rooms;
}
/* the loose vent grates on a generated floor (mapgen 5c): wall until you find and open them */
export function ventsOn(floor: number, seed: number, template: string[]): { x: number; y: number }[] {
  return build(floor, seed, template).vents;
}
/* the name of the room you're standing in (null between rooms, in a doorway) */
export function roomNameAt(floor: number, seed: number, template: string[], x: number, y: number): string | null {
  const r = build(floor, seed, template).rooms.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  return r?.name ?? null;
}

/* One step of the build, for explaining it (generationSteps). Marks: doors made by the tree / for loops,
   rooms far enough for the stairs. */
export interface BuildStep { label: string; rows: string[]; dist?: number[][]; marks?: { x: number; y: number; kind: string }[]; slots?: { c: number; r: number; kind: string; name?: string }[] }
/* The same build, with a snapshot after every step (nothing is cached; for showing how it works) */
export function generationSteps(floor: number, seed: number, template: string[]): BuildStep[] {
  const steps: BuildStep[] = [];
  buildFloor(floor, seed, template, (st) => steps.push(st));
  return steps;
}

function buildFloor(floor: number, seed: number, template: string[], snap?: (s: BuildStep) => void): { rows: string[]; rooms: Room[]; vents: P[] } {
  const rows = () => g.map((r) => r.join(""));
  const rng = floorRng(seed ^ 0x6a9e, floor);
  const rnd = (lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
  const pick = <T,>(xs: T[]) => xs[Math.floor(rng() * xs.length)];
  const W = GEN_W, H = GEN_H;
  const g: string[][] = Array.from({ length: H }, () => Array(W).fill("#"));
  const slot = (c: number, r: number) => r * COLS + c;

  // 1. rooms that take more than one slot: wide (2 side by side), tall (2 stacked), an L (3 of a 2 x 2)
  type Multi = { kind: "big" | "tall" | "L"; slots: number[]; c: number; r: number; miss?: number };
  const owner = new Map<number, Multi>();
  const multis: Multi[] = [];
  const kinds: Multi["kind"][] = (["big", "tall", "L"] as const).filter(() => rng() < 0.6);
  if (!kinds.length) kinds.push(pick(["big", "tall", "L"] as const));
  for (const kind of kinds) for (let t = 0; t < 30; t++) {
    const c = rnd(0, kind === "tall" ? COLS - 1 : COLS - 2), r = rnd(0, kind === "big" ? ROWS - 1 : ROWS - 2);
    let ss: number[], miss: number | undefined;
    if (kind === "big") ss = [slot(c, r), slot(c + 1, r)];
    else if (kind === "tall") ss = [slot(c, r), slot(c, r + 1)];
    else { miss = rnd(0, 3); ss = [slot(c, r), slot(c + 1, r), slot(c, r + 1), slot(c + 1, r + 1)].filter((_, k) => k !== miss); }
    if (ss.some((i) => owner.has(i))) continue;
    const m: Multi = { kind, slots: ss, c, r, miss };
    multis.push(m);
    ss.forEach((i) => owner.set(i, m));
    break;
  }
  snap?.({ label: "1. the grid", rows: rows(), slots: [...Array(COLS * ROWS).keys()].map((i) => ({ c: i % COLS, r: Math.floor(i / COLS), kind: owner.get(i)?.kind ?? "room" })) });

  // 2. a room in every slot (no two the same side by side, if the pool allows)
  const pool = roomPool(floor);
  const rooms: Room[] = [];
  const nameOf = new Map<number, string>();
  const stamp = (rows: string[], x0: number, y0: number) => rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== " ") g[y0 + y][x0 + x] = ch; }));
  const slotRect = (i: number, name: string): Room => ({ x: (i % COLS) * SX + 1, y: Math.floor(i / COLS) * SY + 1, w: ROOM_W, h: ROOM_H, name });
  for (const m of multis) {
    const x0 = m.c * SX + 1, y0 = m.r * SY + 1;
    if (m.kind === "big") {
      const def = bigRoom(floor);
      stamp(mirror(def.rows, rng() < 0.5, rng() < 0.5), x0, y0);
      rooms.push({ x: x0, y: y0, w: SX + ROOM_W, h: ROOM_H, name: def.name });
    } else if (m.kind === "tall") {
      stamp(shapeRoom(floor, 1, 2, [true, true]), x0, y0);
      m.slots.forEach((i) => rooms.push(slotRect(i, TALL_NAME[Math.min(floor, TALL_NAME.length - 1)])));
    } else {
      stamp(shapeRoom(floor, 2, 2, [0, 1, 2, 3].map((k) => k !== m.miss)), x0, y0);
      m.slots.forEach((i) => rooms.push(slotRect(i, L_NAME[Math.min(floor, L_NAME.length - 1)])));
    }
  }
  // floor 4 always has the staff kitchen (in one of the plain slots)
  const kitchenAt = floor === 3 ? pick([...Array(COLS * ROWS).keys()].filter((i) => !owner.has(i))) : -1;
  for (let i = 0; i < COLS * ROWS; i++) {
    if (owner.has(i)) continue;
    const x0 = (i % COLS) * SX + 1, y0 = Math.floor(i / COLS) * SY + 1;
    if (i === kitchenAt) { stamp(KITCHEN.rows, x0, y0); nameOf.set(i, KITCHEN.name); rooms.push({ x: x0, y: y0, w: ROOM_W, h: ROOM_H, name: KITCHEN.name }); continue; }
    const nearby = [nameOf.get(i - 1), nameOf.get(i - COLS)];
    let def = pick(pool);
    for (let t = 0; t < 6 && nearby.includes(def.name); t++) def = pick(pool);
    nameOf.set(i, def.name);
    // corridor slots are a fresh thin-walled maze each time (no big blocks of wall)
    stamp(def.name === CORRIDOR_NAME[floor] ? mazeRoom(rng) : mirror(def.rows, rng() < 0.5, rng() < 0.5), x0, y0);
    rooms.push({ x: x0, y: y0, w: ROOM_W, h: ROOM_H, name: def.name });
  }

  snap?.({ label: "2. rooms", rows: rows(), slots: rooms.map((r) => ({ c: Math.floor((r.x - 1) / SX), r: Math.floor((r.y - 1) / SY), kind: r.w > ROOM_W ? "big" : "room", name: r.name })) });

  // 3. doors: a random tree through the rooms, plus some loops. A door goes anywhere along the shared wall
  //    where both sides are floor: mostly one tile, sometimes two or three. Now and then the whole wall
  //    between two rooms comes out instead, and they flow into each other.
  const parent = Array.from({ length: COLS * ROWS }, (_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  for (const m of multis) for (const i of m.slots) parent[root(i)] = root(m.slots[0]);
  const edges: [number, number][] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const i = slot(c, r);
    const same = (j: number) => owner.has(i) && owner.get(i) === owner.get(j);
    if (c + 1 < COLS && !same(i + 1)) edges.push([i, i + 1]);
    if (r + 1 < ROWS && !same(i + COLS)) edges.push([i, i + COLS]);
  }
  for (let i = edges.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [edges[i], edges[j]] = [edges[j], edges[i]]; }
  const doorMarks: { x: number; y: number; kind: string }[] = [];
  const door = ([a, b]: [number, number], kind: string) => {
    const c = a % COLS, r = Math.floor(a / COLS);
    const across = b === a + 1; // the wall between them runs up and down
    const spots: P[] = across
      ? Array.from({ length: ROOM_H }, (_, k) => ({ x: (c + 1) * SX, y: r * SY + 1 + k }))
      : Array.from({ length: ROOM_W }, (_, k) => ({ x: c * SX + 1 + k, y: (r + 1) * SY }));
    const ok = spots.map((p) => (across ? g[p.y][p.x - 1] === "." && g[p.y][p.x + 1] === "." : g[p.y - 1][p.x] === "." && g[p.y + 1][p.x] === "."));
    const cand = spots.map((p, k) => ({ p, k })).filter((o) => ok[o.k]);
    let chosen: P[];
    if (!cand.length) { // can't happen with these rooms (their doorway spots are floor), but never leave rooms cut off
      const mid = spots[Math.floor(spots.length / 2)];
      chosen = [mid];
      if (across) { g[mid.y][mid.x - 1] = "."; g[mid.y][mid.x + 1] = "."; } else { g[mid.y - 1][mid.x] = "."; g[mid.y + 1][mid.x] = "."; }
    } else if (kind === "open") chosen = cand.map((o) => o.p);
    else {
      const width = rng() < 0.6 ? 1 : rng() < 0.7 ? 2 : 3;
      const first = pick(cand).k;
      chosen = [];
      for (let k = first; k < spots.length && k < first + width && ok[k]; k++) chosen.push(spots[k]);
    }
    for (const p of chosen) { g[p.y][p.x] = "."; doorMarks.push({ ...p, kind }); }
  };
  for (const e of edges) {
    const ra = root(e[0]), rb = root(e[1]);
    if (ra !== rb) { parent[ra] = rb; door(e, rng() < 0.15 ? "open" : "tree"); }
    else if (rng() < 0.22) door(e, rng() < 0.3 ? "open" : "loop"); // an extra way through: a loop
  }
  // tidy: no single-tile stubs, nothing touching only at a corner (where a maze wall meets a doorway,
  // say). Only removes wall; the walls between rooms stay.
  tidy(g, (x, y) => x % SX === 0 || y % SY === 0);
  snap?.({ label: "3. doors", rows: rows(), marks: doorMarks });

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
  // (a proper room: the shop and uplink wait there. Never a corridor maze for either end.) A start room
  // with nothing far enough away (it's a well-connected floor) is passed over for another.
  const proper = rooms.filter((r) => r.name !== CORRIDOR_NAME[floor]);
  const order = [...proper];
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  let best: { startRoom: Room; d0: number[][]; far: { r: Room; d: number }[]; furthest: { r: Room; d: number } } | null = null;
  for (const sr of order) {
    const dd = distFrom(centre(sr));
    const away = proper.filter((r) => r !== sr && r.name !== sr.name).map((r) => ({ r, d: dd[centre(r).y][centre(r).x] }));
    const far = away.filter((a) => a.d >= MIN_EXIT);
    const furthest = away.reduce((a, b) => (b.d > a.d ? b : a), away[0]);
    if (!best || far.length > 0 || furthest.d > best.furthest.d) best = { startRoom: sr, d0: dd, far, furthest };
    if (far.length) break;
  }
  const { startRoom, d0, far } = best!;
  const start = centre(startRoom);
  const exitRoom = far.length ? pick(far).r : best!.furthest.r;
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
  snap?.({ label: "4. start and stairs", rows: rows(), dist: d0, marks: far.map((a) => ({ x: centre(a.r).x, y: centre(a.r).y, kind: "far" })) });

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
  const lootRooms: Room[] = [];
  if (wantsDoors) {
    for (const r of rooms) {
      if (doors >= 2 || r === startRoom || r === exitRoom) continue;
      const ways = openings(r);
      const c = centre(r);
      if (ways.length !== 1 || onPath(c.x, c.y) || onPath(ways[0].x, ways[0].y)) continue;
      g[ways[0].y][ways[0].x] = "D";
      doors++;
      lootRooms.push(r);
    }
  }

  // 5b. shortcuts: a locked door straight through a wall where it would save a long walk to the stairs.
  //     The keycard opens one door, so it's a choice: the loot room, or the quick way in.
  const walkLen = () => {
    const d = distFrom(start);
    let best = Infinity;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = d[exit.y + dy]?.[exit.x + dx]; if (v !== undefined && v >= 0) best = Math.min(best, v + 1); }
    return best;
  };
  const inLoot = (x: number, y: number) => lootRooms.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  const baseLen = walkLen();
  const shortcutOptions: { p: P; gain: number }[] = [];
  for (const [a, b] of edges) {
    const c = a % COLS, r = Math.floor(a / COLS), across = b === a + 1;
    const spots: P[] = across
      ? Array.from({ length: ROOM_H }, (_, k) => ({ x: (c + 1) * SX, y: r * SY + 1 + k }))
      : Array.from({ length: ROOM_W }, (_, k) => ({ x: c * SX + 1 + k, y: (r + 1) * SY }));
    if (spots.some((p) => g[p.y][p.x] !== "#")) continue; // this wall already has a way through
    const sides = (p: P) => (across ? [{ x: p.x - 1, y: p.y }, { x: p.x + 1, y: p.y }] : [{ x: p.x, y: p.y - 1 }, { x: p.x, y: p.y + 1 }]);
    const cand = spots.filter((p) => sides(p).every((q) => g[q.y][q.x] === "." && !inLoot(q.x, q.y)));
    if (!cand.length) continue;
    const p = pick(cand);
    g[p.y][p.x] = ".";
    const gain = baseLen - walkLen();
    g[p.y][p.x] = "#";
    if (gain >= 12) shortcutOptions.push({ p, gain });
  }
  shortcutOptions.sort((x, y) => y.gain - x.gain);
  const shortcuts = shortcutOptions.slice(0, rnd(1, 2));
  for (const sc of shortcuts) g[sc.p.y][sc.p.x] = "D";

  // 5c. vents: a loose grate in a wall between two rooms (still wall on the map). Inspect the wall to find
  //     it, then crawl through. Free, unlike the shortcuts, but you have to look.
  const ventOptions = shortcutOptions.filter((o) => g[o.p.y][o.p.x] === "#");
  for (const [a, b] of edges) { // and some that just save a bit of walking
    if (ventOptions.length >= 6) break;
    const c = a % COLS, r = Math.floor(a / COLS), across = b === a + 1;
    const spots: P[] = across
      ? Array.from({ length: ROOM_H }, (_, k) => ({ x: (c + 1) * SX, y: r * SY + 1 + k }))
      : Array.from({ length: ROOM_W }, (_, k) => ({ x: c * SX + 1 + k, y: (r + 1) * SY }));
    if (spots.some((p) => g[p.y][p.x] !== "#")) continue;
    const both = spots.filter((p) => (across ? [[p.x - 1, p.y], [p.x + 1, p.y]] : [[p.x, p.y - 1], [p.x, p.y + 1]]).every(([x, y]) => g[y][x] === "." && !inLoot(x, y)));
    if (both.length) ventOptions.push({ p: pick(both), gain: 0 });
  }
  const vents = ventOptions.filter((o, i) => i === 0 || rng() < 0.5).slice(0, 2).map((o) => o.p);

  // her shrine (floor 2): a worn panel in a wall with a corridor right in front of it (north side)
  if (template.join("").includes("▓")) {
    const spots: P[] = [];
    for (let y = 2; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      if (g[y][x] === "#" && g[y - 1][x] === "." && g[y][x - 1] === "#" && g[y][x + 1] === "#" && !onPath(x, y - 1) && !vents.some((v) => v.x === x && v.y === y)) spots.push({ x, y });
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

  snap?.({ label: "5. locks, people, her shrine", rows: rows() });

  // the movable things: about 1.6x the hand-drawn floor's numbers (it's bigger), placed anywhere for now;
  // shuffleFloor() puts them properly
  const scale: Record<string, number> = { E: 1.7, "+": 1.6, W: 1, A: 1, X: 2, T: 1.5, "?": 1, K: 1 };
  const loose: P[] = [];
  // (never on the tile in front of her shrine panel: you have to stand there to push it)
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (g[y][x] === "." && g[y + 1][x] !== "▓") loose.push({ x, y });
  for (const [ch, k] of Object.entries(scale)) {
    const n = ch === "K" ? (doors + shortcuts.length > 0 ? 1 : 0) : Math.round(count(ch) * k);
    for (let i = 0; i < n && loose.length; i++) {
      const at = loose.splice(Math.floor(rng() * loose.length), 1)[0];
      g[at.y][at.x] = ch;
    }
  }
  // dead ends always have something: a stash (a little story, or a random find; stash.ts). The ones
  // furthest off the way to the stairs first, a few per floor. With wide hallways real dead ends are
  // rarer, so tucked-away corners (two walls meeting) count too, after the dead ends.
  const deadEnds: { p: P; off: number }[] = [];
  const open = (x: number, y: number) => g[y][x] !== "#" && g[y][x] !== "▓";
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (g[y][x] !== "." || g[y + 1][x] === "▓" || d0[y][x] < 0) continue;
    const ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => open(x + dx, y + dy));
    const corner = ways.length === 2 && ways[0][0] !== -ways[1][0] && ways[0][1] !== -ways[1][1];
    if (ways.length !== 1 && !corner) continue;
    deadEnds.push({ p: { x, y }, off: d0[y][x] + dExit[y][x] - total + (ways.length === 1 ? 1000 : 0) });
  }
  deadEnds.sort((a, b) => b.off - a.off || (rng() - 0.5));
  // at most one per room, so they're spread over the floor
  const stashRooms = new Set<number>();
  for (const de of deadEnds) {
    if (stashRooms.size >= 4) break;
    const room = Math.floor((de.p.y - 1) / SY) * COLS + Math.floor((de.p.x - 1) / SX);
    if (stashRooms.has(room)) continue;
    stashRooms.add(room);
    g[de.p.y][de.p.x] = "S";
  }

  snap?.({ label: "6. the stuff", rows: rows() });
  return { rows: g.map((r) => r.join("")), rooms, vents };
}
