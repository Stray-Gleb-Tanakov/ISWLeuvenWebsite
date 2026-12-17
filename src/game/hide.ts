/* ====================================================
   Hide and seek. Once per run, on one floor (2 to 5,
   picked from the seed), the lights drop when you arrive
   and she hides in one of the racks. You have 60 steps.
   Look at a rack (E, or walk into it) and she tells you
   how close you are. Find her: she's flustered, and likes
   you a bit more. Don't: she's smug about it all run.
   ==================================================== */

import { floorRng } from "@/game/placement";
import type { GameState, HideGame } from "@/game/types";

export const HIDE_STEPS = 100; // (the floors are big mazes now)
const TAG = "[ISW-Chan]";
const add = (s: GameState, ...lines: string[]): GameState => ({ ...s, log: [...s.log, ...lines].slice(-60) });

export function hideFloor(seed: number): number {
  return 1 + (Math.abs(seed) % 4); // floors 2-5 (0-based 1-4)
}

/* Where she hides: a rack next to open floor, picked from the seed */
function hidingRack(state: GameState, floor: number): { x: number; y: number } {
  const map = state.maps[floor];
  const racks: { x: number; y: number }[] = [];
  map.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === "#" && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => map[y + dy]?.[x + dx] === ".")) racks.push({ x, y });
  }));
  const rng = floorRng(state.seed ^ 0x41de, floor);
  return racks[Math.floor(rng() * racks.length)];
}

/* You just arrived on a floor: is it the one? */
export function startHide(state: GameState): GameState {
  const p = state.player!;
  if (state.hide || p.floor !== hideFloor(state.seed) || state.talk) return state;
  const at = hidingRack(state, p.floor);
  const hide: HideGame = { floor: p.floor, x: at.x, y: at.y, steps: HIDE_STEPS, status: "hiding" };
  return add({ ...state, hide }, "", ">> The lights drop to almost nothing. <<",
    `${TAG} let's play a game. i'm hiding in one of the racks on this floor.`,
    `${TAG} you've got ${HIDE_STEPS} steps. look at a rack (E) and i'll tell you if you're warm. go.`, "");
}

/* A step: the clock runs */
export function tickHide(state: GameState): GameState {
  const h = state.hide;
  if (!h || h.status !== "hiding" || state.player?.floor !== h.floor) return state;
  const steps = h.steps - 1;
  if (steps === 15) return add({ ...state, hide: { ...h, steps } }, `${TAG} 15 steps left. you're not even close. probably.`);
  if (steps > 0) return { ...state, hide: { ...h, steps } };
  return add({ ...state, hide: { ...h, steps: 0, status: "lost" } }, "", ">> The lights come back up. <<",
    `${TAG} time's up. i was right here the whole time.`, `${TAG} you walked past me TWICE. :)`);
}

/* You looked at the rack at (x, y) */
export function seek(state: GameState, x: number, y: number): GameState {
  const h = state.hide;
  if (!h || h.status !== "hiding" || state.player?.floor !== h.floor) return state;
  if (x === h.x && y === h.y) {
    return add({ ...state, hide: { ...h, status: "found" }, chanAffection: { delta: 3, id: (state.chanAffection?.id ?? 0) + 1 } },
      "", "Something in the rack squeaks.", `${TAG} HOW DID YOU KNOW`, `${TAG} ...fine. you win. don't look at me like that.`, ">> The lights come back up. <<");
  }
  const d = Math.abs(x - h.x) + Math.abs(y - h.y);
  const hint = d <= 2 ? "HOT HOT HOT" : d <= 5 ? "warm..." : d <= 10 ? "warmer." : "cold.";
  return add(state, `${TAG} ${hint}`);
}
