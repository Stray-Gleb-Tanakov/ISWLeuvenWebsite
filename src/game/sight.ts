/* When enemies notice the player. */

import { eventActive } from "@/game/events";
import { flashlightRange, isDark } from "@/game/flashlight";
import { hasClearLine } from "@/game/grid";
import type { Enemy, GameState } from "@/game/types";

export const AGGRO_RANGE = 7;
/* In the dark, without a flashlight, they have to be much closer. */
const DARK_AGGRO_RANGE = 4;
/* Closer than this they hear the player, wall or no wall. */
const HEARING_RANGE = 2;
/* Steps an enemy keeps chasing after losing sight of the player. */
export const CHASE_STEPS = 4;

/* The whole floor knows where the player is. */
function isEverybodyWarned(state: GameState): boolean {
  return state.huntedFloor === state.player!.floor || eventActive(state, "alarm");
}

function noticeRange(state: GameState): number {
  const { stealthMode, stealth } = state.player!;
  let range = AGGRO_RANGE;
  if (isEverybodyWarned(state)) range = AGGRO_RANGE * 2;
  else if (isDark(state) && flashlightRange(state) === 0) range = DARK_AGGRO_RANGE;
  return stealthMode ? Math.max(2, range - Math.floor(stealth / 20)) : range;
}

export function canSeePlayer(state: GameState, enemy: Enemy): boolean {
  const player = state.player!;
  const distance = Math.abs(enemy.x - player.x) + Math.abs(enemy.y - player.y);
  if (distance > noticeRange(state)) return false;
  if (distance <= HEARING_RANGE || isEverybodyWarned(state)) return true;
  return hasClearLine(state.maps[player.floor], enemy, player);
}

export function isChasingPlayer(state: GameState, enemy: Enemy): boolean {
  return canSeePlayer(state, enemy) || (enemy.chasing ?? 0) > 0;
}
