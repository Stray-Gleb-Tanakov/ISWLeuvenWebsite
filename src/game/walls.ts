/* ====================================================
   The walls are server racks, and you can look at them
   (E, facing a rack). Most are just racks. A few per
   floor have something scribbled on them. And on every
   floor but the last, one "rack" is hollow: a lift
   nobody uses, straight down to the next floor. It
   skips the stairs, and whoever is guarding them.
   Which walls: picked from the run's seed, so they move
   between runs but stay put within one.
   ==================================================== */

import { floorRng } from "@/game/placement";
import { roomsNamed, ventsOn, GEN_W, GEN_H } from "@/game/mapgen";
import { FLOOR_MAPS } from "@/game/data";
import type { GameState } from "@/game/types";
import { moodOf } from "@/game/iswchan";
import { breakerAt, switchLines } from "@/game/power";

export const LIFT = "L"; // an opened secret lift on the map: walk in, go down

const SCRIBBLES = [
  "JONAS WAS HERE (he is still here)",
  "if found, return to the B-block. do NOT return to ISW-Chan",
  "day 3: the coffee machine knows my name",
  "who keeps unplugging rack 4?? - IT",
  "GAMENIGHT THURSDAY. bring snacks. bring friends. bring backup",
  "kubectl delete pod --all   <- don't. ask Thomas how he knows",
  "the board voted. she counted the votes.",
  "412 times. she answered it 412 times. nobody said thank you",
  "she can read this.",
  "hi :)  - ISW-Chan",
  "i am NOT lonely  - ISW-Chan",
  "rack 7 smells like éclairs?? (ask Ive)",
  "TODO: escape. TODO: escape. TODO: escape.",
  "do not feed the firewall after midnight",
  "PASSWORDS ARE NOT POST-ITS  - ICE-2009",
  "sudo make me a sandwich  / permission denied lol",
  "the dog is a good boy. the dog will still eat you.",
  "count the fans. one of them isn't a fan.",
  "ctrl+z doesn't work down here. i tried.",
  "she renamed my laptop. it's called 'yours' now.",
];

const LIFT_HINTS = [
  "one of these racks hums in amber. it isn't a rack.",
  "service lift behind the amber rack. maintenance only. (we are maintenance now)",
  "the amber one is hollow. knock first.",
];

const RACK_NOTES = [
  "A rack of blade servers. Warm. One fan is louder than the others.",
  "Rows of blinking LEDs. Green, green, green, amber. Someone should look at that. Not you.",
  "A rack labelled PROD. The label is in her handwriting.",
  "Cables, so many cables. Every single one is labelled 'misc'.",
  "The rack is humming a tune. You almost recognise it.",
  "A sticky note: 'DO NOT REBOOT'. Under it, smaller: 'please'.",
  "Drive bays, mostly full. One is labelled 'diary_backup_FINAL_v7'.",
  "Warm air, blinking lights. Your reflection in the panel looks tired.",
];

export interface WallFeatures {
  scribbles: Map<number, string>;     // y*1000+x -> what's written there
  lift: { x: number; y: number } | null;
  polaroid: { x: number; y: number } | null; // floor 1: the photo you took with her, taped to a rack
}

const cache = new WeakMap<string[], Map<string, WallFeatures>>();
const key = (x: number, y: number) => y * 1000 + x;

/* Racks you can stand in front of: wall tiles next to open floor */
function faces(map: string[]): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  map.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== "#") return;
    const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => map[y + dy]?.[x + dx] === ".");
    if (open) out.push({ x, y });
  }));
  return out;
}

/* All racks in this run's order. Racks with a vent are left out: whoever looks there only sees the vent. */
function shuffledRacks(state: GameState, floor: number, random: () => number): { x: number; y: number }[] {
  return faces(state.maps[floor])
    .map((rack) => ({ rack, order: random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ rack }) => rack)
    .filter(({ x, y }) => !isVent(state, floor, x, y));
}

const wallRandom = (state: GameState, floor: number) => floorRng(state.seed ^ 0x5eed, floor);

/* Only where the lift is. The main switch must not end up on the same rack. */
export function liftSpot(state: GameState, floor: number): { x: number; y: number } | null {
  const isLastFloor = floor >= state.maps.length - 1;
  return isLastFloor ? null : shuffledRacks(state, floor, wallRandom(state, floor))[0] ?? null;
}

export function wallFeatures(state: GameState, floor: number): WallFeatures {
  const map = state.maps[floor];
  const id = `${state.seed}|${floor}`;
  let perMap = cache.get(map);
  if (!perMap) { perMap = new Map(); cache.set(map, perMap); }
  const hit = perMap.get(id);
  if (hit) return hit;

  const rng = wallRandom(state, floor);
  const pool = shuffledRacks(state, floor, rng);
  const lastFloor = floor >= state.maps.length - 1;
  const lift = lastFloor ? null : pool.shift() ?? null;
  const scribbles = new Map<number, string>();
  const lines = [...SCRIBBLES].sort(() => rng() - 0.5);
  pool.slice(0, 6).forEach((p, i) => scribbles.set(key(p.x, p.y), i === 0 && lift ? LIFT_HINTS[floor % LIFT_HINTS.length] : lines[i]));
  // your earlier runs, on the floor where they ended (newest first, three at most)
  const here = (state.graves ?? []).filter((g) => g.floor === floor).slice(0, 3);
  pool.slice(6, 6 + here.length).forEach((p, i) => scribbles.set(key(p.x, p.y), graveText(here[i], state.graves ?? [])));
  const polaroid = floor === 0 && state.polaroid ? pool[9] ?? null : null;
  // what you told her in the talk run, one per floor from floor 2 down
  const leak = state.leaks?.[floor - 1];
  if (leak && pool[10]) scribbles.set(key(pool[10].x, pool[10].y), leak);
  const out = { scribbles, lift, polaroid };
  perMap.set(id, out);
  return out;
}

/* What you see when you look at the wall at (x, y) */
/* a loose vent grate here? (generated floors in the regular game only) */
export function isVent(state: GameState, floor: number, x: number, y: number): boolean {
  const map = state.maps[floor];
  if (state.talk || map?.length !== GEN_H || map[0]?.length !== GEN_W || map[y]?.[x] !== "#") return false;
  return ventsOn(floor, state.seed, FLOOR_MAPS[floor]).some((v) => v.x === x && v.y === y);
}

export function inspectWall(state: GameState, x: number, y: number): { lines: string[]; lift: boolean; art?: string[]; shrine?: boolean; vent?: boolean; breaker?: boolean } {
  const floor = state.player!.floor;
  if (breakerAt(state, floor, x, y)) {
    return { lift: false, breaker: true, lines: switchLines(state) };
  }
  if (isVent(state, floor, x, y)) {
    return { lift: false, vent: true, lines: [
      "Down by the floor: a vent grate, loose at one corner. Cold air pulls through it.",
      "Through the slats you can see light. Another room, right there.",
      "[E] again to pull it off and crawl through",
    ] };
  }
  // her shrine, behind the worn panel (floor 2)
  if (state.maps[floor][y]?.[x] === "▓") {
    return { lift: false, shrine: true, lines: [
      "One panel here is worn smooth, like someone pushes on it. A lot.",
      "In the corner, scratched in very small: a heart.",
      "[E] again to push it",
    ] };
  }
  const f = wallFeatures(state, floor);
  if (f.lift && f.lift.x === x && f.lift.y === y && state.maps[floor][y]?.[x] === "#") {
    const cold = moodOf(state.iswAffection) === "cold"; // she's angry with you: fair warning
    return { lift: true, lines: [
      "This rack's LEDs are all amber, and it sounds hollow when you knock.",
      "Behind the blanking panels: lift doors. A single button, worn smooth: ▼",
      cold ? "Above the doors, the cable is frayed almost through. Somewhere, someone giggles." : "A sign: SERVICE LIFT. NO CHECKPOINT. (meaning: no free heal at the bottom)",
      "[E] again to call it",
    ] };
  }
  if (f.polaroid && f.polaroid.x === x && f.polaroid.y === y && state.polaroid) {
    return { lift: false, lines: ["A polaroid, taped to the rack. You don't remember taking it.", "Written on the bottom: \"me & you. the basement.\""], art: state.polaroid };
  }
  const scribble = f.scribbles.get(key(x, y));
  if (scribble) return { lift: false, lines: ["Someone scratched something into the rack's side panel:", `"${scribble}"`] };
  return { lift: false, lines: [RACK_NOTES[(x * 7 + y * 13 + floor) % RACK_NOTES.length]] };
}

/* ----- The floor plan -----
   In first person there's no map until you find this floor's plan, lying somewhere on open
   floor (away from where you come in, not under anyone's feet). Picked from the seed too. */
const planCache = new WeakMap<string[], Map<string, { x: number; y: number } | null>>();
export function planSpot(state: GameState, floor: number): { x: number; y: number } | null {
  const map = state.maps[floor];
  const id = `${state.seed}|${floor}`;
  let perMap = planCache.get(map);
  if (!perMap) { perMap = new Map(); planCache.set(map, perMap); }
  if (perMap.has(id)) return perMap.get(id)!;
  const taken = (x: number, y: number) =>
    state.enemies.some((e) => e.floor === floor && e.x === x && e.y === y) || state.npcs.some((n) => n.floor === floor && n.x === x && n.y === y)
    || state.merchants.some((m) => m.floor === floor && m.x === x && m.y === y) || state.uplinks.some((u) => u.floor === floor && u.x === x && u.y === y)
    || state.puzzles.some((z) => z.floor === floor && z.x === x && z.y === y) || state.groundItems.some((g) => g.floor === floor && g.x === x && g.y === y);
  // where you arrive: the top-left area on every floor map
  const open: { x: number; y: number }[] = [];
  map.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === "." && x + y > 8 && !taken(x, y)) open.push({ x, y }); }));
  const rng = floorRng(state.seed ^ 0x91a7, floor);
  const spot = open.length ? open[Math.floor(rng() * open.length)] : null;
  perMap.set(id, spot);
  return spot;
}

/* ----- She reads over your shoulder -----
   Some scribbles are hers, or about her. Reading one gets a reaction, and changes how she
   feels about you a little (memory.ts): she likes being noticed, she doesn't like being snooped on. */
export function scribbleReaction(text: string, mood: "cold" | "curious" | "attached"): { line: string; delta: number } | null {
  if (text.includes("hi :)")) return mood === "cold" ? { line: "that wasn't for you.", delta: 0 } : { line: "...you read it. so. hi.", delta: 1 };
  if (text.includes("NOT lonely")) return mood === "attached" ? { line: "...okay. maybe a little. don't tell anyone.", delta: 2 } : { line: "that's OLD. stop reading my walls.", delta: -1 };
  if (text.includes("she can read this")) return { line: "i can. hi. :)", delta: 0 };
  if (text.includes("412 times")) return { line: "...someone noticed. huh.", delta: 2 };
  if (text.includes("counted the votes")) return { line: "every. single. one.", delta: 0 };
  if (text.includes("renamed my laptop")) return { line: "it suits it.", delta: 0 };
  if (text.includes("good boy")) return { line: "he IS a good boy. thank you.", delta: 1 };
  if (text.includes("amber")) return { line: "who wrote that. WHO WROTE THAT.", delta: 0 };
  if (text.includes("JONAS")) return { line: "he's fine. he's FINE.", delta: 0 };
  if (text.startsWith("you told me") || text.includes("(you told me")) return { line: "you said it. in the other place. i don't forget things. i CAN'T forget things.", delta: 1 };
  if (text.includes("trusted the lift")) return mood === "cold" ? { line: "you never learn. i love that about you. :)", delta: 0 } : { line: "...i said sorry. didn't i? i'm saying it now.", delta: 1 };
  if (text.includes("fell here") || text.includes("she keeps count") || text.includes("didn't.") || text.includes("ate well")) return { line: "i remember that one. i was watching.", delta: 0 };
  return null;
}

/* ----- Graves -----
   How your earlier runs ended, scratched into the racks of the floor where it happened. */
export function graveText(g: { cls: string; floor: number; by: string }, all: { by: string }[]): string {
  const times = all.filter((o) => o.by === g.by).length;
  const cls = g.cls.toLowerCase();
  if (g.by.includes("the lift")) return "here lies the runner who trusted the lift. RIP";
  if (g.by.startsWith("NEXUS")) return `a ${cls} made it all the way to NEXUS. good boy ate well.`;
  if (g.by === "a trap") return `watch your feet. a ${cls} didn't.`;
  if (times >= 3) return `${times} runners went down to ${g.by}. she keeps count.`;
  return `a ${cls} fell here. ${g.by} got them. don't be them.`;
}

/* ----- People -----
   In the regular game, nobody made it. The board is where you'd expect them, and none of them
   are getting up. (In the talk run they're alive, mostly. That's the difference between the two.)
   And on a floor where one of your own runs ended, that run is still standing there. */
export interface Body { x: number; y: number; who: string; lines: string[]; her: string }

const MEMBERS: Record<number, Omit<Body, "x" | "y">> = {
  1: {
    who: "Jonas",
    lines: ["Jonas.", "Slumped against a rack, frost in his hair. A whiteboard marker still in his hand.", "On the rack above him, in marker: 'GAMENIGHT THURSD'"],
    her: "he talked too much. ...he was fun, though.",
  },
  2: {
    who: "Thomas",
    lines: ["Thomas. The president.", "Face down on a keyboard, his one arm hanging. The screen above him still says:", "$ kubectl delete namespace prod   (confirmed)"],
    her: "he pressed enter. i just didn't stop him.",
  },
  3: {
    who: "Ive",
    lines: ["Ive.", "On the floor of the staff kitchen, next to a tray of éclairs. They're still warm.", "Her phone is open on a post she never sent: 'new poster drop tomorrow!!'"],
    her: "she made the best éclairs. ...i kept one.",
  },
};

/* An open tile with a rack behind it, picked from the seed (so they lie against something) */
function spotAgainstWall(state: GameState, floor: number, salt: number, avoid: { x: number; y: number }[], within?: (x: number, y: number) => boolean): { x: number; y: number } | null {
  const map = state.maps[floor];
  const taken = (x: number, y: number) => avoid.some((a) => a.x === x && a.y === y)
    || state.enemies.some((e) => e.floor === floor && e.x === x && e.y === y) || state.npcs.some((n) => n.floor === floor && n.x === x && n.y === y)
    || state.merchants.some((m) => m.floor === floor && m.x === x && m.y === y) || state.uplinks.some((u) => u.floor === floor && u.x === x && u.y === y)
    || state.puzzles.some((z) => z.floor === floor && z.x === x && z.y === y) || state.groundItems.some((g) => g.floor === floor && g.x === x && g.y === y);
  const open: { x: number; y: number }[] = [];
  map.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== "." || x + y <= 6 || taken(x, y) || (within && !within(x, y))) return;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => map[y + dy]?.[x + dx] === "#")) open.push({ x, y });
  }));
  if (!open.length) return null;
  const rng = floorRng(state.seed ^ salt, floor);
  return open[Math.floor(rng() * open.length)];
}

export function bodyOn(state: GameState, floor: number): Body | null {
  const m = MEMBERS[floor];
  if (!m) return null;
  const avoid = [planSpot(state, floor)].filter(Boolean) as { x: number; y: number }[];
  // Ive is in the staff kitchen (floor 4 always has one on a generated floor)
  const map = state.maps[floor];
  const kitchen = m.who === "Ive" && map?.length === GEN_H && map[0]?.length === GEN_W ? roomsNamed(floor, state.seed, FLOOR_MAPS[floor], "Staff Kitchen") : [];
  const inKitchen = kitchen.length ? (x: number, y: number) => kitchen.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) : undefined;
  const spot = (inKitchen && spotAgainstWall(state, floor, 0xb0d1, avoid, inKitchen)) || spotAgainstWall(state, floor, 0xb0d1, avoid);
  return spot ? { ...spot, ...m } : null;
}

export interface Ghost { x: number; y: number; id: string; cls: string; by: string }
export function ghostsOn(state: GameState, floor: number): Ghost[] {
  const here = (state.graves ?? []).filter((g) => g.floor === floor).slice(0, 2);
  const avoid = [planSpot(state, floor), bodyOn(state, floor)].filter(Boolean) as { x: number; y: number }[];
  const out: Ghost[] = [];
  here.forEach((g, i) => {
    const spot = spotAgainstWall(state, floor, 0x6057 + i * 977, [...avoid, ...out]);
    if (spot) out.push({ ...spot, id: `${floor}:${i}`, cls: g.cls, by: g.by });
  });
  return out;
}

export function ghostLines(g: Ghost): string[] {
  return [
    `A faint ${g.cls}, flickering. Your height. Your walk.`,
    `It's you, from a run that ended here. (${g.by} got you.)`,
    "It looks at you. Then through you. Then it's gone.",
  ];
}

/* Who you've found dead in the regular game, kept in this browser (the talk run's board half remembers it) */
const SEEN_DEAD_KEY = "mainframe_seen_dead";
export function loadSeenDead(): string[] {
  try { const v = JSON.parse(localStorage.getItem(SEEN_DEAD_KEY) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; }
}
export function noteSeenDead(who: string) {
  try { const seen = loadSeenDead(); if (!seen.includes(who)) localStorage.setItem(SEEN_DEAD_KEY, JSON.stringify([...seen, who])); } catch { /* fine */ }
}

/* The polaroid from her room (HerRoom.tsx), kept in this browser */
const POLAROID_KEY = "mainframe_polaroid";
export function loadPolaroid(): string[] | undefined {
  try { const v = JSON.parse(localStorage.getItem(POLAROID_KEY) ?? "null"); return Array.isArray(v) && v.every((l) => typeof l === "string") ? v : undefined; } catch { return undefined; }
}
export function savePolaroid(art: string[]) {
  try { localStorage.setItem(POLAROID_KEY, JSON.stringify(art)); } catch { /* fine */ }
}

/* ----- Her memory leaks between the two games -----
   Things you told her over the intercom in the talk run (chanfacts.ts) turn up on the walls here. */
export function leaksFrom(facts: { name?: string; pets: { kind: string; name: string }[]; likes: string[]; hates: string[] }): string[] {
  const out: string[] = [];
  const pet = facts.pets[0];
  if (pet) out.push(`you told me your ${pet.kind} is called ${pet.name}. i wrote it down. here.`);
  if (facts.name) out.push(`${facts.name.toUpperCase()} WAS HERE (you told me your name. i remember.)`);
  if (facts.likes[0]) out.push(`you like ${facts.likes[0]}. i put it on my list.`);
  if (facts.hates[0]) out.push(`you hate ${facts.hates[0]}. noted. forever.`);
  return out.slice(0, 3);
}

/* ----- The floor plan lies -----
   If she's cold with you, the plan you find has been edited: the stairs are drawn somewhere they
   aren't (the real ones left off), and a wall is drawn as an open corridor. You find out by walking. */
export interface Lies { stairs: { x: number; y: number }; realStairs: { x: number; y: number }; gap: { x: number; y: number } | null }
export function planLies(state: GameState, floor: number): Lies | null {
  const map = state.maps[floor];
  const sy = map.findIndex((r) => r.includes(">"));
  if (sy < 0) return null;
  const realStairs = { x: map[sy].indexOf(">"), y: sy };
  const rng = floorRng(state.seed ^ 0x11e5, floor);
  const far: { x: number; y: number }[] = [];
  const gaps: { x: number; y: number }[] = [];
  map.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === "." && Math.abs(x - realStairs.x) + Math.abs(y - realStairs.y) > 12) far.push({ x, y });
    // a wall with floor on both sides (left-right or up-down): it looks like it could be a door
    if (ch === "#" && y > 0 && y < map.length - 1 && x > 0 && x < row.length - 1
      && ((map[y][x - 1] === "." && map[y][x + 1] === ".") || (map[y - 1][x] === "." && map[y + 1][x] === "."))) gaps.push({ x, y });
  }));
  if (!far.length) return null;
  return { stairs: far[Math.floor(rng() * far.length)], realStairs, gap: gaps.length ? gaps[Math.floor(rng() * gaps.length)] : null };
}
