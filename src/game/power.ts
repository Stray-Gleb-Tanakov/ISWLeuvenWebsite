/* The lights. Generated floors start in the dark. Somewhere on a wall is the main switch, a small
   amber light in the dark. On deeper floors its fuses are gone: find those first, then flip it. */

import { distanceToWall, occupiedTiles, tileKey, walkingDistances, type Tile } from "@/game/grid";
import { GEN_H, GEN_W } from "@/game/mapgen";
import { hasMainSwitch, startsLit } from "@/game/modifiers";
import type { GameState, GroundItem } from "@/game/types";
import { liftSpot } from "@/game/walls";

const LOG_LIMIT = 60;
const MIN_SWITCH_STEPS = 20;
const MIN_FUSE_STEPS = 12;
const MIN_BATTERY_STEPS = 6;
/* Per floor. The first floor only has a switch. */
const FUSES = [0, 1, 1, 2, 2];
const BATTERIES = 3;
const BATTERIES_WITHOUT_SWITCH = 7;
export const BATTERY_CHARGE = 35;

type Random = () => number;

function hasLights(state: GameState, floor: number): boolean {
  const map = state.maps[floor];
  const isGenerated = map?.length === GEN_H && map[0]?.length === GEN_W;
  const isLastFloor = floor >= state.maps.length - 1;
  return isGenerated && !isLastFloor && !state.talk;
}

/* Sets up the darkness when the player arrives on a floor. */
export function planPower(state: GameState, floor: number, random: Random = Math.random): GameState {
  const { player } = state;
  if (!player || !hasLights(state, floor) || startsLit(state)) {
    return { ...state, powerOut: undefined };
  }

  const distances = walkingDistances(state.maps[floor], player);
  const mainSwitch = pickSwitchWall(state, floor, distances, random);
  if (!mainSwitch) return { ...state, powerOut: undefined };

  const withSwitch = hasMainSwitch(state);
  const fusesNeeded = withSwitch ? FUSES[floor] : 0;
  const supplies = placeSupplies(state, floor, distances, random, {
    fuses: fusesNeeded,
    batteries: withSwitch ? BATTERIES : BATTERIES_WITHOUT_SWITCH,
  });
  return {
    ...state,
    fuses: 0,
    groundItems: [...state.groundItems, ...supplies],
    /* Without a switch the wall is off the map, so nobody can find it. */
    powerOut: { floor, ...(withSwitch ? mainSwitch : { x: -1, y: -1 }), on: false, fusesNeeded },
    log: [...state.log, "", ...darknessLines(withSwitch, fusesNeeded), ""].slice(-LOG_LIMIT),
  };
}

function darknessLines(withSwitch: boolean, fusesNeeded: number): string[] {
  const first = ">> The power is out on this floor. [F] flashlight: watch its battery. <<";
  if (!withSwitch) return [first, "No switch this time. Batteries, though. Somewhere."];
  if (fusesNeeded === 0) return [first, "Somewhere on a wall: the main switch. Look for a small amber light."];
  const fuses = fusesNeeded === 1 ? "a fuse" : `${fusesNeeded} fuses`;
  return [first, `The main switch is missing ${fuses}. They glow. Find them, then the switch.`];
}

function pickSwitchWall(
  state: GameState,
  floor: number,
  distances: Map<number, number>,
  random: Random,
): Tile | null {
  const walls: Tile[] = [];
  const lift = liftSpot(state, floor);
  state.maps[floor].forEach((row, y) => {
    for (let x = 1; x < GEN_W - 1; x++) {
      if (row[x] !== "#" || y === 0 || y === GEN_H - 1) continue;
      if (lift?.x === x && lift.y === y) continue;
      const distance = distanceToWall(distances, { x, y });
      if (distance !== null && distance >= MIN_SWITCH_STEPS) walls.push({ x, y });
    }
  });
  return walls[Math.floor(random() * walls.length)] ?? null;
}

function placeSupplies(
  state: GameState,
  floor: number,
  distances: Map<number, number>,
  random: Random,
  amounts: { fuses: number; batteries: number },
): GroundItem[] {
  const occupied = occupiedTiles(state, floor);
  const supplies: GroundItem[] = [];

  const place = (type: "fuse" | "battery", index: number, minSteps: number) => {
    const free = [...distances].filter(([key, steps]) => {
      const tile = state.maps[floor][Math.floor(key / 1000)][key % 1000];
      return steps >= minSteps && tile === "." && !occupied.has(key);
    });
    const spot = free[Math.floor(random() * free.length)];
    if (!spot) return;
    const [key] = spot;
    occupied.add(key);
    supplies.push({
      id: `${type}-${floor}-${index}`,
      name: type === "fuse" ? "Fuse" : "Battery",
      description: type === "fuse" ? "For the main switch" : `Flashlight +${BATTERY_CHARGE}%`,
      type,
      value: type === "fuse" ? 1 : BATTERY_CHARGE,
      x: key % 1000,
      y: Math.floor(key / 1000),
      floor,
      picked: false,
    });
  };

  for (let index = 0; index < amounts.fuses; index++) place("fuse", index, MIN_FUSE_STEPS);
  for (let index = 0; index < amounts.batteries; index++) {
    place("battery", index, MIN_BATTERY_STEPS);
  }
  return supplies;
}

export function powerDark(state: GameState, floor = state.player?.floor): boolean {
  return !!state.powerOut && state.powerOut.floor === floor && !state.powerOut.on;
}

/* The key of the wall with the switch, or null when there is nothing to find. */
export function switchTile(state: GameState): number | null {
  if (!powerDark(state) || state.powerOut!.x < 0) return null;
  return tileKey(state.powerOut!.x, state.powerOut!.y);
}

export function breakerAt(state: GameState, floor: number, x: number, y: number): boolean {
  return powerDark(state, floor) && state.powerOut!.x === x && state.powerOut!.y === y;
}

export function missingFuses(state: GameState): number {
  return Math.max(0, (state.powerOut?.fusesNeeded ?? 0) - (state.fuses ?? 0));
}

/* What the player sees when looking at the switch. */
export function switchLines(state: GameState): string[] {
  const missing = missingFuses(state);
  const needed = state.powerOut?.fusesNeeded ?? 0;
  const first = "The main switch. A tiny amber light blinks above it. Everything is off.";
  if (missing > 0) {
    const slots = missing === 1 ? "One fuse slot is" : `${missing} fuse slots are`;
    return [first, `${slots} empty. Somebody took the fuses out. On purpose.`, "Come back with the fuses."];
  }
  const second =
    needed > 0
      ? "Your fuses fit. Of course they do."
      : "Someone taped a note across it: 'DON'T.' Someone else crossed it out.";
  return [first, second, "[E] again to turn the lights on"];
}

/* Flips the switch, if every fuse is there. */
export function restorePower(state: GameState): GameState {
  if (missingFuses(state) > 0) {
    const line = "CLICK. Nothing. It needs its fuses back first.";
    return { ...state, log: [...state.log, line].slice(-LOG_LIMIT) };
  }
  return {
    ...state,
    fuses: 0,
    powerOut: { ...state.powerOut!, on: true },
    log: [
      ...state.log,
      "",
      "CLUNK. CLUNK. CLUNK. The lights come on, one row at a time.",
      "Your flashlight clips into a charger as you walk.",
      "[ISW-Chan] ...you found it. i was going to turn them on anyway.",
      "",
    ].slice(-LOG_LIMIT),
  };
}
