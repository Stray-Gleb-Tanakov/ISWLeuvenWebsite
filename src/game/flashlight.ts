/* The player's flashlight: how far it shines, what it lights up and how long it lasts. */

import { eventActive } from "@/game/events";
import { hasClearLine, type Tile } from "@/game/grid";
import { powerDark } from "@/game/power";
import type { GameState } from "@/game/types";

const LOG_LIMIT = 60;
const FULL_BATTERY = 100;
/* Percent of the battery per step, while it's on and while the floor's lights charge it. */
const DRAIN_PER_STEP = 1;
const CHARGE_PER_STEP = 2;
const WEAK_BATTERY = 20;
/* Every floor starts with at least this much, so nobody begins in total darkness. */
const MIN_BATTERY_ON_ARRIVAL = 50;

const RANGE = 8;
const WEAK_RANGE = 4.5;
/* Half the width of the beam on the map, in radians. */
const HALF_BEAM = (38 * Math.PI) / 180;
/* Without any light the player still feels the tiles around them. */
const TOUCH_RANGE = 1.5;

export function flashlightOf(state: GameState) {
  return state.flashlight ?? { on: true, battery: FULL_BATTERY };
}

/* Any reason why the lights on this floor are off. */
export function isDark(state: GameState): boolean {
  const floor = state.player?.floor;
  if (floor === undefined || state.talk) return false;
  const isHiding = state.hide?.status === "hiding" && state.hide.floor === floor;
  return (
    powerDark(state) || isHiding || state.darkFloor === floor || eventActive(state, "blackout")
  );
}

/* How far the flashlight reaches right now. 0 when it's off. */
export function flashlightRange(state: GameState): number {
  const { on, battery } = flashlightOf(state);
  if (!on || battery <= 0) return 0;
  return battery < WEAK_BATTERY ? WEAK_RANGE : RANGE;
}

/* For the map view: can the player see this tile in the dark? */
export function isTileLit(state: GameState, tile: Tile): boolean {
  const player = state.player!;
  const offsetX = tile.x - player.x;
  const offsetY = tile.y - player.y;
  const distance = Math.hypot(offsetX, offsetY);
  if (distance <= TOUCH_RANGE) return true;
  if (distance > flashlightRange(state)) return false;

  const facing = ((state.facing ?? 2) * Math.PI) / 4;
  const alongBeam = offsetX * Math.sin(facing) - offsetY * Math.cos(facing);
  const isInBeam = alongBeam / distance >= Math.cos(HALF_BEAM);
  return isInBeam && hasClearLine(state.maps[player.floor], player, tile);
}

export function toggleFlashlight(state: GameState): GameState {
  const flashlight = flashlightOf(state);
  if (flashlight.battery <= 0) {
    const line = "Click. Click. The flashlight's battery is empty.";
    return { ...state, log: [...state.log, line].slice(-LOG_LIMIT) };
  }
  return { ...state, flashlight: { ...flashlight, on: !flashlight.on } };
}

export function chargeFlashlight(state: GameState, amount: number): GameState {
  const { on, battery } = flashlightOf(state);
  /* A dead flashlight switches itself back on with a fresh battery. */
  const wasEmpty = battery <= 0;
  return {
    ...state,
    flashlight: { on: on || wasEmpty, battery: Math.min(FULL_BATTERY, battery + amount) },
  };
}

export function prepareFlashlight(state: GameState): GameState {
  const { battery } = flashlightOf(state);
  return {
    ...state,
    flashlight: { on: true, battery: Math.max(MIN_BATTERY_ON_ARRIVAL, battery) },
  };
}

/* Called for every step the player takes. */
export function spendBattery(state: GameState): GameState {
  const { on, battery } = flashlightOf(state);
  if (!isDark(state)) {
    return battery < FULL_BATTERY ? chargeFlashlight(state, CHARGE_PER_STEP) : state;
  }
  if (!on || battery <= 0) return state;

  const left = Math.max(0, battery - DRAIN_PER_STEP);
  const next = { ...state, flashlight: { on: left > 0, battery: left } };
  const line = batteryWarning(left);
  return line ? { ...next, log: [...state.log, line].slice(-LOG_LIMIT) } : next;
}

function batteryWarning(battery: number): string | null {
  if (battery === WEAK_BATTERY) return "Your flashlight gets weaker. The battery is almost empty.";
  if (battery === 0) return "Your flashlight dies. It's you and the dark now.";
  return null;
}
