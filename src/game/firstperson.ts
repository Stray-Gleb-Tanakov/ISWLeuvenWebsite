/* ====================================================
   The regular game in first person: the same raycaster
   as the talk run, pointed down whatever corridor you're
   facing. You still move tile by tile (so traps, stealth
   and enemies work exactly as before): W/S step forward
   and back, A/D turn a quarter.
   ==================================================== */

import { raycast, type Cell, type Sprite } from "@/game/raycaster";
import type { GameState } from "@/game/types";

export type Facing = 0 | 1 | 2 | 3; // north, east, south, west
export const FACING_STEP: Record<Facing, { dx: number; dy: number }> = {
  0: { dx: 0, dy: -1 }, 1: { dx: 1, dy: 0 }, 2: { dx: 0, dy: 1 }, 3: { dx: -1, dy: 0 },
};
export const FACING_ARROW: Record<Facing, string> = { 0: "▲", 1: "▶", 2: "▼", 3: "◀" };
const ANGLE: Record<Facing, number> = { 0: -Math.PI / 2, 1: 0, 2: Math.PI / 2, 3: Math.PI };

export const turn = (f: Facing, by: 1 | -1): Facing => (((f + by) % 4) + 4) % 4 as Facing;

const ART = {
  enemy: [" ▄▄▄ ", "█▀█▀█", " ▀ ▀ "],
  boss: ["▄▄▄▄▄▄▄", "█ ◣ ◢ █", "█ ▀▀▀ █", "▀▀▀▀▀▀▀"],
  npc: ["(o_o)"],
  shop: ["($_$)"],
  uplink: ["[::]", "|▒▒|", " || "],
  terminal: [".---.", "|>_ |", "'---'"],
  stairs: ["▛▀▀▀▜", "▌ ▼ ▐", "▙▄▄▄▟"],
  heal: ["[+]"],
  key: ["o-┐"],
  weapon: ["─╋─"],
  armor: ["[▓]"],
  diary: ["[?]"],
};

/* What the raycaster should treat as solid: walls, locked doors and her worn wall. Open doors are floor. */
export function solidMap(state: GameState): string[] {
  const p = state.player!;
  const open = new Set(state.doors.filter((d) => d.floor === p.floor && !d.locked).map((d) => d.y * 1000 + d.x));
  return state.maps[p.floor].map((row, y) =>
    [...row].map((ch, x) => (ch === "▓" ? "#" : ch === "D" && open.has(y * 1000 + x) ? "." : ch)).join(""),
  );
}

export function fpSprites(state: GameState): Sprite[] {
  const p = state.player!;
  const here = <T extends { floor: number }>(list: T[]) => list.filter((o) => o.floor === p.floor);
  const at = (o: { x: number; y: number }) => ({ x: o.x + 0.5, y: o.y + 0.5 });
  const out: Sprite[] = [];
  here(state.enemies).filter((e) => e.alive).forEach((e) => out.push({ ...at(e), art: e.isBoss ? ART.boss : ART.enemy, color: e.isBoss ? "pink" : "red" }));
  here(state.npcs).forEach((n) => out.push({ ...at(n), art: ART.npc, color: "amber" }));
  here(state.merchants).forEach((m) => out.push({ ...at(m), art: ART.shop, color: "amber" }));
  here(state.uplinks).forEach((u) => out.push({ ...at(u), art: ART.uplink, color: "cyan" }));
  here(state.puzzles).filter((z) => !z.solved).forEach((z) => out.push({ ...at(z), art: ART.terminal, color: "cyan" }));
  here(state.groundItems).filter((i) => !i.picked).forEach((i) => out.push({
    ...at(i),
    art: i.type === "diary" ? ART.diary : i.type === "keycard" ? ART.key : i.type === "weapon" ? ART.weapon : i.type === "armor" ? ART.armor : ART.heal,
    color: i.type === "diary" ? "pink" : i.type === "keycard" ? "cyan" : "green",
  }));
  state.maps[p.floor].forEach((row, y) => [...row].forEach((ch, x) => { if (ch === ">") out.push({ x: x + 0.5, y: y + 0.5, art: ART.stairs, color: "green" }); }));
  return out.filter((s) => !(Math.floor(s.x) === p.x && Math.floor(s.y) === p.y)); // not the thing you're standing on
}

/* The view from where you stand. The camera sits a little behind the centre of your tile,
   so whatever is right in front of you still fits on screen. */
export function firstPersonView(state: GameState, facing: Facing, width: number, height: number): Cell[][] {
  const p = state.player!;
  const back = FACING_STEP[facing];
  return raycast(solidMap(state), p.x + 0.5 - back.dx * 0.35, p.y + 0.5 - back.dy * 0.35, ANGLE[facing], width, height, fpSprites(state));
}
