/* ====================================================
   Side jobs: one optional job per floor (1 to 5). You
   still need the exit; these pay a bit extra.
   - reboot: three racks with a cyan light; walk into them (or E)
   - fetch:  something somebody lost on this floor; walk over it
   - clear:  take down three enemies on this floor
   Done: credits, a little HP, and a word from her.
   ==================================================== */

import { floorRng } from "@/game/placement";
import type { GameState, SideJob } from "@/game/types";

const LOST = ["Jonas's USB stick", "Ive's lanyard", "Thomas's spare keyboard key", "the kitchen's coffee mug", "a sticky note with a password on it"];
const REWARD = 60;
const add = (s: GameState, ...lines: string[]): GameState => ({ ...s, log: [...s.log, ...lines].slice(-60) });

export function planSideJob(state: GameState, floor: number): GameState {
  if (floor >= state.maps.length - 1 || state.talk) return { ...state, sideJob: undefined };
  const rng = floorRng(state.seed ^ 0x51de, floor);
  const kind = (["reboot", "fetch", "clear"] as const)[Math.floor(rng() * 3)];
  const map = state.maps[floor];
  const start = state.player!;
  const far = (x: number, y: number) => Math.abs(x - start.x) + Math.abs(y - start.y) > 8;
  if (kind === "reboot") {
    const racks: { x: number; y: number }[] = [];
    map.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === "#" && far(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => map[y + dy]?.[x + dx] === ".")) racks.push({ x, y });
    }));
    const targets: { x: number; y: number }[] = [];
    while (targets.length < 3 && racks.length) targets.push(racks.splice(Math.floor(rng() * racks.length), 1)[0]);
    return add({ ...state, sideJob: { floor, kind, need: targets.length, done: 0, targets, complete: false } }, "[side job] Three racks on this floor are hung. Reboot them (walk into the ones with a cyan light).");
  }
  if (kind === "fetch") {
    const open: { x: number; y: number }[] = [];
    map.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === "." && far(x, y) && !state.enemies.some((e) => e.floor === floor && e.x === x && e.y === y)) open.push({ x, y });
    }));
    const at = open[Math.floor(rng() * open.length)];
    const what = LOST[Math.floor(rng() * LOST.length)];
    return add({ ...state, sideJob: { floor, kind, need: 1, done: 0, item: { ...at, name: what }, complete: false } }, `[side job] Somebody lost ${what} on this floor. Find it.`);
  }
  return add({ ...state, sideJob: { floor, kind, need: 3, done: 0, complete: false } }, "[side job] Take down three things on this floor.");
}

function progress(state: GameState, by = 1): GameState {
  const j = state.sideJob!;
  const done = Math.min(j.need, j.done + by);
  if (done < j.need) return add({ ...state, sideJob: { ...j, done } }, `[side job] ${done}/${j.need}.`);
  const p = state.player!;
  const heal = Math.round(p.stats.maxHp * 0.15);
  return add(
    { ...state, sideJob: { ...j, done, complete: true }, player: { ...p, credits: p.credits + REWARD, stats: { ...p.stats, hp: Math.min(p.stats.maxHp, p.stats.hp + heal) } } },
    `[side job] Done. +${REWARD} credits, +${heal} HP.`, "[ISW-Chan] ...you did a chore. for free. who ARE you.",
  );
}

const active = (state: GameState) => !!state.sideJob && !state.sideJob.complete && state.sideJob.floor === state.player?.floor;

/* walked into (or looked at) the rack at (x, y) */
export function touchRack(state: GameState, x: number, y: number): GameState {
  if (!active(state) || state.sideJob!.kind !== "reboot") return state;
  const j = state.sideJob!;
  const i = j.targets!.findIndex((t) => t.x === x && t.y === y);
  if (i < 0) return state;
  const left = j.targets!.filter((_, k) => k !== i);
  return progress(add({ ...state, sideJob: { ...j, targets: left } }, "You hold the reset button. Fans spin down... and back up. Rebooted."));
}

/* stepped onto a tile */
export function stepOn(state: GameState): GameState {
  if (!active(state) || state.sideJob!.kind !== "fetch") return state;
  const it = state.sideJob!.item!;
  const p = state.player!;
  if (it.x !== p.x || it.y !== p.y) return state;
  return progress(add(state, `You pick up ${it.name}.`));
}

/* enemies went down on this floor */
export function kills(state: GameState, n: number): GameState {
  if (!active(state) || state.sideJob!.kind !== "clear" || n <= 0) return state;
  return progress(state, n);
}

export function jobLine(j: SideJob | undefined, floor: number): string | null {
  if (!j || j.floor !== floor) return null;
  const what = j.kind === "reboot" ? "reboot the hung racks (cyan light)" : j.kind === "fetch" ? `find ${j.item!.name}` : "take down three things";
  return j.complete ? `SIDE JOB: ${what} ✓` : `SIDE JOB: ${what} (${j.done}/${j.need})`;
}
