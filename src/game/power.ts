/* ====================================================
   Power cuts (generated floors 2-5, regular game).
   Some floors start with the power out: pitch black, you
   only see a wall when you're right up against it. One
   wall somewhere has the breaker panel; it shows a faint
   amber light even in the dark. Find it, inspect it (E),
   flip it (E again), and the lights come back.
   ==================================================== */

import type { GameState } from "@/game/types";
import { GEN_W, GEN_H } from "@/game/mapgen";

export const POWER_CHANCE = 0.3;
export const POWER_DARK_R = 1.4;      // the 3D view: you only see a wall you're touching
export const POWER_FOG_RADIUS = 1.5;  // the map: the same
const MIN_BREAKER_STEPS = 20;

/* a new floor: maybe the power's out. The breaker goes on a wall at least 20 steps away on foot */
export function planPower(state: GameState, floor: number, rng: () => number = Math.random): GameState {
  const map = state.maps[floor];
  const p = state.player;
  if (!p || state.talk || floor < 1 || floor >= state.maps.length - 1 || map.length !== GEN_H || map[0]?.length !== GEN_W || rng() >= POWER_CHANCE) {
    return state.powerOut ? { ...state, powerOut: undefined } : state;
  }
  // walking distance from where you arrive
  const dist = new Map<number, number>([[p.y * 1000 + p.x, 0]]);
  const q = [[p.x, p.y]];
  while (q.length) {
    const [x, y] = q.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, c = map[ny]?.[nx], k = ny * 1000 + nx;
      if (!c || c === "#" || c === "D" || c === "▓" || dist.has(k)) continue;
      dist.set(k, dist.get(y * 1000 + x)! + 1);
      q.push([nx, ny]);
    }
  }
  // a wall tile with reachable floor next to it, far enough away
  const spots: { x: number; y: number }[] = [];
  map.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== "#" || x === 0 || y === 0 || x === GEN_W - 1 || y === GEN_H - 1) return;
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => dist.get((y + dy) * 1000 + x + dx)).filter((d): d is number => d !== undefined);
    if (near.length && Math.min(...near) >= MIN_BREAKER_STEPS) spots.push({ x, y });
  }));
  if (!spots.length) return state.powerOut ? { ...state, powerOut: undefined } : state;
  const at = spots[Math.floor(rng() * spots.length)];
  return {
    ...state,
    powerOut: { floor, ...at, on: false },
    log: [...state.log, "", ">> This floor's power is out. It's black in here. <<", "Somewhere far off, one small amber light. A breaker panel?", ""].slice(-60),
  };
}

export const powerDark = (state: GameState, floor = state.player?.floor) => !!state.powerOut && state.powerOut.floor === floor && !state.powerOut.on;
export const breakerAt = (state: GameState, floor: number, x: number, y: number) =>
  powerDark(state, floor) && state.powerOut!.x === x && state.powerOut!.y === y;
