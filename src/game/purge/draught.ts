/* The second floor is cold, and it gets colder towards the lift. Nobody says why. Behind that lift is the bridge,
   and it snows under the bridge, but the player doesn't know that yet. */

import { angleTo, distanceBetween } from "./geometry";
import type { Game, Point } from "./types";
import type { AirFlow } from "./snowParticles";
import type { WindAround } from "./windSound";

const COLD_FLOOR = 1;
/* In tiles from the lift. */
const FELT_FROM = 28;
const STRONGEST_WITHIN = 5;
/* Compared to a storm. */
const STRENGTH = 0.34;
/* From here on the player can see their own breath, and she says something about it. */
export const SEES_BREATH = 0.35;
/* So close to the lift that nobody can miss what's lying there. */
const IS_NEXT_TO_LIFT = 0.8;

export const hasDraught = ({ floor, special, wayUp }: Game): boolean => {
  return floor === COLD_FLOOR && special === null && wayUp === null;
};
export const liftOf = ({ exit }: Game): Point => ({ x: exit.x + 0.5, y: exit.y + 0.5 });

function draughtAt(distance: number): number {
  const share = (FELT_FROM - distance) / (FELT_FROM - STRONGEST_WITHIN);
  return Math.max(0, Math.min(1, share));
}

export function updateDraught(game: Game) {
  const before = game.draught;
  game.draught = hasDraught(game) ? draughtAt(distanceBetween(liftOf(game), game.player)) : 0;
  const hasReached = (limit: number) => before < limit && game.draught >= limit;
  if (hasReached(SEES_BREATH)) game.events.push({ type: "draughtFelt", isNextToLift: false });
  if (hasReached(IS_NEXT_TO_LIFT)) game.events.push({ type: "draughtFelt", isNextToLift: true });
}

/* Always away from the lift. */
export function windOfDraught(game: Game): AirFlow {
  return { angle: angleTo(liftOf(game), game.player), strength: game.draught * STRENGTH };
}

/* What it sounds like: far away it's only a hum behind the walls. */
export function draughtAround(game: Game, comesFrom: number): WindAround {
  return {
    strength: game.draught * STRENGTH,
    pan: Math.sin(comesFrom) * 0.65,
    shelter: 1 - game.draught,
    loudness: game.draught,
  };
}
