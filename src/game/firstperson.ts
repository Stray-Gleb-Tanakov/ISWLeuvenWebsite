/* ====================================================
   The regular game in first person: the same raycaster
   as the talk run, pointed down whatever corridor you're
   facing. You still move tile by tile (so traps, stealth
   and enemies work exactly as before): W/S step forward
   and back, A/D turn 45°. Facing a diagonal, a step goes
   diagonally, but never squeezes between two wall corners.
   ==================================================== */

import { raycast, type Cell, type Sprite } from "@/game/raycaster";
import { PORTRAITS } from "@/game/portraits";
import { wallFeatures, LIFT } from "@/game/walls";
import { enemyArt } from "@/game/combatart";
import type { GameState } from "@/game/types";
import { cameraSprites, watchedTiles } from "@/game/cameraView";
import { flashlightRange, isDark } from "@/game/flashlight";
import { giftRoomOn, pinkTiles } from "@/game/giftRoom";
import { switchTile } from "@/game/power";
import { isChasingPlayer } from "@/game/sight";

export type Facing = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7; // north, north-east, east, ... clockwise in 45° steps
export const FACING_STEP: Record<Facing, { dx: number; dy: number }> = {
  0: { dx: 0, dy: -1 }, 1: { dx: 1, dy: -1 }, 2: { dx: 1, dy: 0 }, 3: { dx: 1, dy: 1 },
  4: { dx: 0, dy: 1 }, 5: { dx: -1, dy: 1 }, 6: { dx: -1, dy: 0 }, 7: { dx: -1, dy: -1 },
};
export const FACING_ARROW: Record<Facing, string> = { 0: "▲", 1: "▜", 2: "▶", 3: "▟", 4: "▼", 5: "▙", 6: "◀", 7: "▛" };
export const FACING_NAME: Record<Facing, string> = {
  0: "north", 1: "north-east", 2: "east", 3: "south-east", 4: "south", 5: "south-west", 6: "west", 7: "north-west",
};
const angle = (f: Facing) => -Math.PI / 2 + (f * Math.PI) / 4;

export const turn = (f: Facing, by: 1 | -1): Facing => (((f + by) % 8) + 8) % 8 as Facing;

/* Can you take this step? Straight steps: always try (the engine handles walls and bumping).
   Diagonal steps: only if both tiles beside the corner are open, so you can't slip through a gap
   that's only a corner wide. */
export function canStep(state: GameState, dx: number, dy: number): boolean {
  if (dx === 0 || dy === 0) return true;
  const m = solidMap(state);
  const p = state.player!;
  const open = (x: number, y: number) => { const c = m[y]?.[x]; return c !== undefined && c !== "#" && c !== "D"; };
  return open(p.x + dx, p.y) && open(p.x, p.y + dy);
}

/* Each thing in three sizes (far, a few tiles, right in front of you) and one or two frames,
   so it moves a little while you look at it. */
interface Look { s: string[][]; m?: string[][]; n?: string[][] }
const ART: Record<string, Look> = {
  enemy: {
    s: [
      [" ▄▄▄ ", "█▀█▀█", " ▀ ▀ "],
      [" ▄▄▄ ", "█▄█▄█", " ▀ ▀ "],
    ],
    m: [
      ["   ▄▄▄▄▄   ", " ▄█▀▀▀▀▀█▄ ", " █ ▙   ▟ █ ", " █  ▄▄▄  █ ", " ▀█▄▀▀▀▄█▀ ", "  ▐▌   ▐▌  ", " ▄█▌   ▐█▄ "],
      ["   ▄▄▄▄▄   ", " ▄█▀▀▀▀▀█▄ ", " █ ▄   ▄ █ ", " █  ▀▀▀  █ ", " ▀█▄▀▀▀▄█▀ ", "  ▐▌   ▐▌  ", " ▄█▌   ▐█▄ "],
    ],
    n: [
      ["      ▄▄▄▄▄▄▄▄▄        ", "   ▄██▀▀▀▀▀▀▀▀▀██▄     ", "  ██               ██  ", "  █   ▟█▙     ▟█▙   █  ", "  █   ▀▀▀     ▀▀▀   █  ", "  █      ▄▄▄▄▄      █  ", "  ██    ▐▀▀▀▀▀▌    ██  ", "   ▀██▄▄▄▄▄▄▄▄▄▄▄██▀   ", "  ▄▄▄  ▐▌     ▐▌  ▄▄▄  ", " ▐███▌ ▐▌     ▐▌ ▐███▌ ", "   ▄▄▄██▌     ▐██▄▄▄   "],
      ["      ▄▄▄▄▄▄▄▄▄        ", "   ▄██▀▀▀▀▀▀▀▀▀██▄     ", "  ██               ██  ", "  █   ▄▄▄     ▄▄▄   █  ", "  █   ▀▀▀     ▀▀▀   █  ", "  █      ▄▄▄▄▄      █  ", "  ██    ▐█████▌    ██  ", "   ▀██▄▄▄▄▄▄▄▄▄▄▄██▀   ", " ▄▄▄   ▐▌     ▐▌   ▄▄▄ ", "▐███▌  ▐▌     ▐▌  ▐███▌", "   ▄▄▄██▌     ▐██▄▄▄   "],
    ],
  },
  boss: {
    s: [
      ["▄▄▄▄▄▄▄", "█ ▙ ▟ █", "█ ▀▀▀ █", "▀▀▀▀▀▀▀"],
      ["▄▄▄▄▄▄▄", "█ ▟ ▙ █", "█ ▄▄▄ █", "▀▀▀▀▀▀▀"],
    ],
    m: [
      [" ▄▄█▄▄▄▄▄█▄▄ ", "█▀ ▙     ▟ ▀█", "█  ███ ███  █", "█     ▄     █", "█  ▄▀▀▀▀▀▄  █", "▀█▄ ▀▀▀▀▀ ▄█▀", " ▐█▌     ▐█▌ ", "▄██▌     ▐██▄"],
      [" ▄▄█▄▄▄▄▄█▄▄ ", "█▀ ▟     ▙ ▀█", "█  ███ ███  █", "█     ▄     █", "█  ▄█████▄  █", "▀█▄ ▀▀▀▀▀ ▄█▀", " ▐█▌     ▐█▌ ", "▄██▌     ▐██▄"],
    ],
  },
  npc: {
    s: [
      ["(o_o)"],
      ["(-_-)"],
    ],
    m: [
      ["  .---.  ", " ( o o ) ", "  \\ - /  ", " /|   |\\ ", "  |___|  ", "  /   \\  "],
      ["  .---.  ", " ( - - ) ", "  \\ - /  ", " /|   |\\ ", "  |___|  ", "  /   \\  "],
    ],
  },
  shop: {
    s: [
      ["($_$)"],
      ["($-$)"],
    ],
    m: [
      ["   .---.   ", "  ( $ $ )  ", "   \\ ▽ /   ", " ___|_|___ ", "|  SHOP   |", "|_________|"],
      ["   .---.   ", "  ( $ $ )  ", "   \\ u /   ", " ___|_|___ ", "|  SHOP   |", "|_________|"],
    ],
  },
  uplink: {
    s: [
      ["[::]", "|▒▒|", " || "],
      ["[..]", "|▒▒|", " || "],
    ],
    m: [
      ["   \\|/   ", "  [:::]  ", "  |▒▒▒|  ", "  |▒▒▒|  ", "   | |   ", "  _|_|_  "],
      ["   -*-   ", "  [:::]  ", "  |░▒░|  ", "  |▒░▒|  ", "   | |   ", "  _|_|_  "],
    ],
  },
  terminal: {
    s: [
      [".---.", "|>_ |", "'---'"],
      [".---.", "|>  |", "'---'"],
    ],
    m: [
      [".---------.", "| > hack_ |", "|         |", "'---------'", "   /___\\   "],
      [".---------.", "| > hack  |", "|         |", "'---------'", "   /___\\   "],
    ],
  },
  stairs: {
    s: [
      ["▛▀▀▀▜", "▌ ▼ ▐", "▙▄▄▄▟"],
    ],
    m: [
      ["▛▀▀▀▀▀▀▀▜", "▌   ▼   ▐", "▌       ▐", "▙▄▄▄▄▄▄▄▟"],
      ["▛▀▀▀▀▀▀▀▜", "▌       ▐", "▌   ▼   ▐", "▙▄▄▄▄▄▄▄▟"],
    ],
    n: [
      ["▛▀▀▀▀▀▀▀▀▀▀▀▀▀▜", "▌  DOWN  ▼▼   ▐", "▌         ▼▼  ▐", "▌             ▐", "▙▄▄▄▄▄▄▄▄▄▄▄▄▄▟"],
      ["▛▀▀▀▀▀▀▀▀▀▀▀▀▀▜", "▌  DOWN       ▐", "▌        ▼▼   ▐", "▌         ▼▼  ▐", "▙▄▄▄▄▄▄▄▄▄▄▄▄▄▟"],
    ],
  },
  runner: { // her fake runner (rival.ts): legs going, name tag up close
    s: [["o/"], ["o|"]],
    m: [[" o  ", "/|\\_", "/ \\ "], [" o  ", "<|\\ ", " /\\ "]],
    n: [["xX_human_Xx", "     O     ", "    /|\\_   ", "   / | \\   ", "    / \\    ", "   /   \\   "], ["xX_human_Xx", "     O     ", "   _/|\\    ", "     |\\    ", "    /  \\   ", "     \\  \\  "]],
  },
  body: {
    s: [["__o"]],
    m: [["   ______o ", "  /|      \\"]],
    n: [["                 ", "      ________O   ", "     / /|       \\_", "    ▔▔▔▔▔▔▔▔▔▔▔▔▔▔ "]],
  },
  ghost: {
    s: [["(°)"], ["(.)"]],
    m: [[" .-. ", "( ° )", " ) ( ", " ' ' "], [" .-. ", "( . )", " ) ( ", " . . "]],
    n: [["  .---.  ", " /     \\ ", "|  ° °  |", " \\  ~  / ", "  )   (  ", " /     \\ ", "' ' ' ' '"], ["  .---.  ", " /     \\ ", "|  . .  |", " \\  .  / ", "  :   :  ", " :     : ", ". . . . ."]],
  },
  plan: {
    s: [["[◫]"]],
    m: [["┌────┐", "│◫◫◫◫│", "│◫  ◫│", "└────┘"]],
    n: [["┌────────┐", "│ ◫◫ ◫◫◫│", "│ ◫    ◫│", "│ ◫◫◫◫ ◫│", "└────────┘", "FLOOR PLAN"]],
  },
  lift: {
    s: [["┌─┬─┐", "│▼│▼│", "└─┴─┘"]],
    m: [["┌──┬──┐", "│  │  │", "│ ▼│▼ │", "│  │  │", "└──┴──┘"], ["┌──┬──┐", "│  │  │", "│  │  │", "│ ▼│▼ │", "└──┴──┘"]],
    n: [["┌────┬────┐", "│    │    │", "│  ▼ │ ▼  │", "│    │    │", "│    │    │", "└────┴────┘", "   LIFT    "]],
  },
  heal: {
    s: [
      ["[+]"],
    ],
    m: [
      ["┌─────┐", "│  █  │", "│ ███ │", "│  █  │", "└─────┘"],
      ["┌─────┐", "│  ▓  │", "│ ▓▓▓ │", "│  ▓  │", "└─────┘"],
    ],
    n: [
      [" ┌───────────┐ ", " │     █     │ ", " │     █     │ ", " │  ███████  │ ", " │     █     │ ", " │     █     │ ", " └───────────┘ ", "    MEDKIT     "],
      [" ┌───────────┐ ", " │     ▓     │ ", " │     ▓     │ ", " │  ▓▓▓▓▓▓▓  │ ", " │     ▓     │ ", " │     ▓     │ ", " └───────────┘ ", "    MEDKIT     "],
    ],
  },
  key: {
    s: [
      ["o-┐"],
    ],
    m: [
      [" .-.        ", "( o )══════╗", " '-'      ╩╩"],
    ],
    n: [
      ["  .---.             ", " /     \\            ", "(   o   )══════════╗", " \\     /       ╔═╗ ║", "  '---'        ╩ ╩═╝", "     KEYCARD        "],
    ],
  },
  weapon: {
    s: [
      ["─╋─"],
    ],
    m: [
      ["      /\\  ", "=====╋  > ", "      \\/  "],
    ],
  },
  armor: {
    s: [
      ["[▓]"],
    ],
    m: [
      [" ▄▄   ▄▄ ", "█▓▓█▄█▓▓█", " █▓▓▓▓▓█ ", "  ▀▓▓▓▀  "],
    ],
  },
  fuse: {
    s: [["▐▌"]],
    m: [["╔══╗", "║▓▓║", "║▓▓║", "╚══╝"]],
    n: [["  ▄▄▄▄  ", " ██████ ", " ║ ▓▓ ║ ", " ║ ▓▓ ║ ", " ║ ▓▓ ║ ", " ██████ ", "  FUSE  "]],
  },
  battery: {
    s: [["[=]"]],
    m: [["  ▄▄  ", "┌────┐", "│ +  │", "│ ██ │", "└────┘"]],
    n: [["    ▄▄▄▄    ", "┌──────────┐", "│    ++    │", "│          │", "│  ██████  │", "│  ██████  │", "└──────────┘", "  BATTERY   "]],
  },
  gift: {
    s: [["▄╳▄", "█│█"]],
    m: [["  ╲╱   ", "┌──┬──┐", "├──┼──┤", "│  │  │", "└──┴──┘"]],
    n: [["    ╲╲ ╱╱    ", "     ╲╳╱     ", "┌─────┬─────┐", "├─────┼─────┤", "│     │     │", "│     │     │", "│     │     │", "└─────┴─────┘", "  for you :) "]],
  },
  stash: {
    s: [
      ["[◊]"],
    ],
    m: [
      ["┌──────┐", "│╲    ╱│", "│ ╲__╱ │", "└──────┘"],
    ],
    n: [
      ["┌──────────┐", "│╲        ╱│", "│ ╲      ╱ │", "│  ╲____╱  │", "│          │", "└──────────┘"],
    ],
  },
  diary: {
    s: [
      ["[?]"],
    ],
    m: [
      ["┌──────┐", "│ ~~~~ │", "│ ~~ ? │", "│ ~~~  │", "└──────┘"],
    ],
    n: [
      ["┌───────────┐", "│ dear diary│", "│ ~~~~ ~~~  │", "│ ~~ ~~~~ ? │", "│ ~~~  ~~   │", "│      - c  │", "└───────────┘"],
    ],
  },
};


/* What the raycaster should treat as solid: walls, locked doors and her worn wall. Open doors are floor. */
export function solidMap(state: GameState): string[] {
  const p = state.player!;
  const open = new Set(state.doors.filter((d) => d.floor === p.floor && !d.locked).map((d) => d.y * 1000 + d.x));
  return state.maps[p.floor].map((row, y) =>
    [...row].map((ch, x) => (ch === "▓" ? "#" : ch === "D" && open.has(y * 1000 + x) ? "." : ch)).join(""),
  );
}

/* A portrait shrunk into shaded blocks (dense ink becomes ▓, thin ink becomes : and .): used for NEXUS in his chamber */
const RAMP = " .:░▒▓█";
function shrink(art: string[], w: number, h: number): string[] {
  const W = Math.max(...art.map((l) => l.length)), H = art.length;
  const ink = (c: string) => (c === " " || c === undefined ? 0 : ".'`,".includes(c) ? 0.35 : ":;-~".includes(c) ? 0.6 : "#@MW8B%&$NQ".includes(c) ? 1.3 : 1);
  return Array.from({ length: h }, (_, j) => Array.from({ length: w }, (_, i) => {
    const x0 = Math.floor((i * W) / w), x1 = Math.max(x0 + 1, Math.floor(((i + 1) * W) / w));
    const y0 = Math.floor((j * H) / h), y1 = Math.max(y0 + 1, Math.floor(((j + 1) * H) / h));
    let sum = 0, n = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { sum += ink(art[y]?.[x]); n++; }
    return RAMP[Math.min(RAMP.length - 1, Math.floor(((sum / n) * 1.4 * RAMP.length) / 1.05))];
  }).join("").replace(/\s+$/, ""));
}
export const planSprite = (x: number, y: number): Sprite => thing(x, y, ART.plan, "cyan", 0);
export const lostSprite = (x: number, y: number): Sprite => ({ x: x + 0.5, y: y + 0.5, art: ["[•]"], mid: ["┌───┐", "│ • │", "└───┘"], near: ["┌─────┐", "│  •  │", "└─────┘", " lost "], color: "cyan" });
export const bodySprite = (x: number, y: number): Sprite => thing(x, y, ART.body, "bone", 0);
export const ghostSprite = (x: number, y: number, time: number): Sprite => thing(x, y, ART.ghost, "ghost", time);

/* Floor 6 is hers. She's written on it. */
const WRITING = ["TURN BACK", "stay.", "i see you", "don't.", "mine", "why are you still walking", "it's warm in here", "you came back"];
function floorWriting(state: GameState): Sprite[] {
  const p = state.player!;
  if (p.floor !== 5) return [];
  const map = state.maps[p.floor];
  const out: Sprite[] = [];
  map.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== "." || (x * 31 + y * 17) % 23 !== 0) return;
    const text = WRITING[(x + y * 3) % WRITING.length];
    out.push({ x: x + 0.5, y: y + 0.5, art: ["~~~"], mid: [text], near: [text.toUpperCase().split("").join(" ")], color: "pink" });
  }));
  return out.slice(0, 10);
}

/* One thing on the floor: its three sizes, on the frame it's showing right now.
   Neighbours don't all blink in step: each one's own position offsets its clock. */
function thing(x: number, y: number, look: Look, color: Sprite["color"], time: number, glows = false): Sprite {
  const clock = time + Math.round(x) * 3 + Math.round(y);
  const pick = (frames?: string[][]) => frames?.[clock % frames.length];
  return { x: x + 0.5, y: y + 0.5, art: pick(look.s)!, mid: pick(look.m), near: pick(look.n), color, glows };
}

/* An enemy's real picture, shrunk for the corridor (kept per kind: shrinking isn't free) */
const looks = new Map<string, { mid: string[]; near: string[] }>();
function enemyLook(e: { name: string; behavior?: string }): { mid: string[]; near: string[] } {
  const key = e.behavior === "leech" ? "leech" : e.name.replace(/^ISW-Chan \/\/ /, "").replace(/ swarm$/, "");
  let l = looks.get(key);
  if (!l) {
    const art = enemyArt(e as never).art;
    l = { mid: shrink(art, 16, 7), near: shrink(art, 26, 11) };
    looks.set(key, l);
  }
  return l;
}

/* An enemy that has spotted you gets a "!" over its head */
const withAlert = (art?: string[]) => {
  if (!art) return art;
  const w = Math.max(...art.map((l) => [...l].length));
  return [" ".repeat(Math.floor(w / 2)) + "!", ...art];
};

export interface EnemyView {
  pos?: (e: { id: string; x: number; y: number }) => { x: number; y: number }; // where to draw it (mid-slide)
  alerted?: Set<string>;                                                        // ids of enemies coming for you
}

/* Which enemies on your floor have noticed you */
export function alertedEnemies(state: GameState): Set<string> {
  const here = state.enemies.filter((e) => e.alive && e.floor === state.player!.floor);
  return new Set(here.filter((e) => isChasingPlayer(state, e)).map((e) => e.id));
}

export function fpSprites(state: GameState, time = 0, view: EnemyView = {}): Sprite[] {
  const p = state.player!;
  const here = <T extends { floor: number }>(list: T[]) => list.filter((o) => o.floor === p.floor);
  const out: Sprite[] = [];
  here(state.enemies).filter((e) => e.alive).forEach((e) => {
    const at = view.pos?.(e) ?? e;
    // far: the little blob; close: its real picture (the combat portrait, shrunk), so you know what you're fighting
    const real = enemyLook(e);
    const sp = { ...thing(at.x, at.y, e.isBoss ? ART.boss : ART.enemy, e.isBoss ? "pink" : "red", time), mid: real.mid, near: real.near };
    out.push(view.alerted?.has(e.id) ? { ...sp, art: withAlert(sp.art)!, mid: withAlert(sp.mid), near: withAlert(sp.near) } : sp);
  });
  here(state.npcs).forEach((n) => out.push(thing(n.x, n.y, ART.npc, "amber", time)));
  here(state.merchants).forEach((m) => out.push(thing(m.x, m.y, ART.shop, "amber", time)));
  here(state.uplinks).forEach((u) => out.push(thing(u.x, u.y, ART.uplink, "cyan", time)));
  here(state.puzzles).filter((z) => !z.solved).forEach((z) => out.push(thing(z.x, z.y, ART.terminal, "cyan", time, true)));
  // an item with an enemy standing on it is hidden behind the enemy (drawing both mashes them together)
  const occupied = new Set(here(state.enemies).filter((e) => e.alive).map((e) => e.y * 1000 + e.x));
  here(state.groundItems).filter((i) => !i.picked && !occupied.has(i.y * 1000 + i.x)).forEach((i) => out.push(thing(
    i.x, i.y,
    i.type === "fuse" ? ART.fuse : i.type === "battery" ? ART.battery : i.type === "stash" ? ART.stash : i.type === "diary" ? ART.diary : i.type === "keycard" ? ART.key : i.type === "weapon" ? ART.weapon : i.type === "armor" ? ART.armor : ART.heal,
    i.type === "fuse" ? "amber" : i.type === "battery" ? "cyan" : i.type === "diary" || i.type === "stash" ? (i.type === "stash" ? "amber" : "pink") : i.type === "keycard" ? "cyan" : "green", time,
    i.type === "fuse", // fuses glow in the dark
  )));
  const gift = giftRoomOn(state, p.floor);
  if (gift) out.push(thing(gift.box.x, gift.box.y, ART.gift, "pink", time, true));
  state.maps[p.floor].forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === ">") out.push(thing(x, y, ART.stairs, "green", time));
    if (ch === LIFT) out.push(thing(x, y, ART.lift, "amber", time)); // an opened secret lift
  }));
  out.push(...floorWriting(state));
  // the race: her "runner", if she's still in it on this floor
  const r = state.rival;
  if (r && !r.over && r.floor === p.floor) out.push(thing(r.x, r.y, ART.runner, "pink", time));
  return out.filter((sp) => !(Math.floor(sp.x) === p.x && Math.floor(sp.y) === p.y)); // not the thing you're standing on
}

/* The view from where you stand. The camera sits a little behind the centre of your tile,
   so whatever is right in front of you still fits on screen. `time` animates things,
   `bob` dips the view for a moment when you take a step. */
export function firstPersonView(
  state: GameState, facing: Facing, width: number, height: number, time = 0, bob = 0,
  extra: Sprite[] = [], chanLamps = false, enemyView: EnemyView = {},
): Cell[][] {
  const p = state.player!;
  const back = FACING_STEP[facing];
  const walls = wallFeatures(state, p.floor);
  const worn = new Set<number>();
  state.maps[p.floor].forEach((row, y) => [...row].forEach((ch, x) => { if (ch === "▓") worn.add(y * 1000 + x); }));
  return raycast(solidMap(state), p.x + 0.5 - back.dx * 0.35, p.y + 0.5 - back.dy * 0.35, angle(facing), width, height, [...fpSprites(state, time, enemyView), ...cameraSprites(state, facing), ...extra], undefined, {
    time, bob, chanLamps, racks: true, worn, watched: watchedTiles(state), dark: isDark(state), flashlight: flashlightRange(state), pink: pinkTiles(state),
    beacon: switchTile(state) ?? undefined,
    cyan: state.sideJob && !state.sideJob.complete && state.sideJob.floor === p.floor && state.sideJob.targets ? new Set(state.sideJob.targets.map((t) => t.y * 1000 + t.x)) : undefined, marks: new Set([...walls.scribbles.keys(), ...(walls.polaroid ? [walls.polaroid.y * 1000 + walls.polaroid.x] : [])]), amber: walls.lift ? walls.lift.y * 1000 + walls.lift.x : undefined,
  });
}

/* ----- The NEXUS fight, in first person -----
   A round chamber, you in the middle. He's somewhere around you (arena.him); you look where
   you're facing. Crouched: "!!" over him. Lying down after "sit": flat, snoring. Falling: the
   walls are the shaft. */
const CHAMBER = [
  "###########",
  "####...####",
  "##.......##",
  "##.......##",
  "#.........#",
  "#.........#",
  "#.........#",
  "##.......##",
  "##.......##",
  "####...####",
  "###########",
];
let nexusLook: { up: string[]; down: string[] } | null = null;
const nexusArt = () => (nexusLook ??= { up: shrink(PORTRAITS.nexus, 30, 12), down: shrink(PORTRAITS.nexus, 30, 5) });

export function arenaView(arena: { him: number; facing: number; charge: number; calm: number; falling?: number }, width: number, height: number, time: number): Cell[][] {
  const a = angle(arena.him as Facing);
  const art = nexusArt();
  const pad = (line: string, w: number) => " ".repeat(Math.max(0, Math.floor((w - line.length) / 2))) + line;
  const body = arena.calm > 0 ? [pad("z z Z", 30), ...art.down] : arena.charge === 1 ? [pad("!!", 30), ...art.up] : art.up;
  const him: Sprite = { x: 5.5 + Math.cos(a) * 2.6, y: 5.5 + Math.sin(a) * 2.6, art: body, mid: body, near: body, color: "red" };
  return raycast(CHAMBER, 5.5, 5.5, angle(arena.facing as Facing), width, height, [him], undefined, {
    falling: arena.falling !== undefined ? time * 1.7 : undefined, // (no wall lamps in his chamber)
  });
}
