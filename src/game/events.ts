/* ====================================================
   Floor events: on about 40% of floors (not NEXUS's),
   somewhere between 15 and 40 steps in, something happens:
   - power surge: everything on the floor freezes (25 steps)
   - alarm: every enemy notices you from twice as far (30 steps)
   - blackout: the lights go out (30 steps)
   - courier: a bot carrying credits shows up nearby; catch it for triple
   ==================================================== */

import type { GameState, FloorEvent } from "@/game/types";
import { createRandomEnemy } from "@/game/data";

export const EVENT_CHANCE = 0.4;
const KINDS: FloorEvent["kind"][] = ["surge", "alarm", "blackout", "courier"];
const LENGTH: Record<FloorEvent["kind"], number> = { surge: 25, alarm: 30, blackout: 30, courier: 0 };
const add = (s: GameState, ...lines: string[]): GameState => ({ ...s, log: [...s.log, ...lines].slice(-60) });

/* A new floor: maybe plan something for it */
export function planEvent(state: GameState, floor: number, rng: () => number = Math.random): GameState {
  if (floor >= state.maps.length - 1 || state.talk || rng() >= EVENT_CHANCE) return { ...state, floorEvent: undefined, floorSteps: 0 };
  const kind = KINDS[Math.floor(rng() * KINDS.length)];
  return { ...state, floorSteps: 0, floorEvent: { floor, kind, at: 15 + Math.floor(rng() * 26), until: 0, started: false } };
}

export const eventActive = (state: GameState, kind: FloorEvent["kind"]) => {
  const e = state.floorEvent;
  return !!e && e.kind === kind && e.started && e.floor === state.player?.floor && (state.floorSteps ?? 0) < e.until;
};

/* You took a step: count it, and maybe it's time */
export function stepEvent(state: GameState): GameState {
  const steps = (state.floorSteps ?? 0) + 1;
  let s: GameState = { ...state, floorSteps: steps };
  const e = s.floorEvent;
  if (!e || e.started || e.floor !== s.player?.floor || steps < e.at) {
    if (e?.started && e.until > 0 && steps === e.until) s = add(s, e.kind === "surge" ? ">> The power comes back. Everything starts moving again. <<" : e.kind === "alarm" ? ">> The alarm stops. <<" : ">> The lights come back on. <<");
    return s;
  }
  const started = { ...e, started: true, until: steps + LENGTH[e.kind] };
  s = { ...s, floorEvent: started };
  if (e.kind === "surge") return add(s, "", "⚡ POWER SURGE. Every screen flares white. Everything on this floor freezes. (25 steps)");
  if (e.kind === "alarm") return add(s, "", "🚨 ALARM. Red lights, a siren, and every enemy on this floor knows where you are. (30 steps)");
  if (e.kind === "blackout") return add(s, "", ">> BLACKOUT. The lights on this floor die. (30 steps) <<");
  // courier: a bot carrying credits appears a few tiles away
  const p = s.player!;
  const map = s.maps[p.floor];
  const spots: { x: number; y: number }[] = [];
  map.forEach((row, y) => [...row].forEach((ch, x) => {
    const d = Math.abs(x - p.x) + Math.abs(y - p.y);
    if (ch === "." && d >= 4 && d <= 9 && !s.enemies.some((en) => en.alive && en.floor === p.floor && en.x === x && en.y === y)) spots.push({ x, y });
  }));
  if (!spots.length) return s;
  const at = spots[Math.floor(Math.random() * spots.length)];
  const bot = { ...createRandomEnemy(p.floor, at.x, at.y, `courier-${steps}`), name: "Courier Bot", bounty: true, trait: undefined, swarm: undefined, behavior: undefined };
  return add({ ...s, enemies: [...s.enemies, bot] }, "", "💰 A COURIER BOT rolls out nearby, loaded with credits. Catch it: triple pay.");
}
