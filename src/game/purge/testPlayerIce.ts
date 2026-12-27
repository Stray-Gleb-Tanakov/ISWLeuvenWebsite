/* How the test player gets past the ICE: around it, toward where it wants to go. Once the ice is thin it breaks
   it. */

import { angleDifference, angleTo, distanceBetween, hasLineOfSight, stepsAt } from "./geometry";
import { isSmashable, theIce } from "./iceWall";
import { isVoid } from "./level";
import { eyesOf } from "./player";
import { robotCentre } from "./robotBody";
import { useWeaponOn } from "./testPlayerHands";
import type { Game, Input, Robot } from "./types";
import { pressureOf, valveInReach } from "./valves";

const KEEPS_AWAY = 3;
const BREAKS_WITHIN = 6;
const LOOKS_AHEAD = 1.3;
const DIRECTIONS = 16;
/* How much a step toward the goal is worth, compared to a tile further away from the ICE. */
const STEP_IS_WORTH = 0.45;

interface Step {
  walkAngle: number | null;
  lookAngle: number;
  target?: Robot;
}

/* steps leads to where it wants to go. */
export function dodgeIce(game: Game, input: Input, steps: Int16Array): Step | null {
  const { player } = game;
  const ice = theIce(game);
  if (!ice) return null;
  const distance = distanceBetween(player, ice);
  if (isSmashable(ice) && distance < BREAKS_WITHIN) return breakIce(game, input, ice);
  if (distance > KEEPS_AWAY || !hasLineOfSight(game.level, eyesOf(player), robotCentre(ice))) return null;
  const valve = valveInReach(game);
  if (valve && pressureOf(game, valve) >= 1) input.use = !game.heldButtons.use;
  const angle = bestWayPast(game, ice, steps);
  if (angle === null) return null;
  input.run = distance < 2.2;
  return { walkAngle: angle, lookAngle: angle };
}

function breakIce(game: Game, input: Input, ice: Robot): Step {
  const { player } = game;
  const distance = distanceBetween(player, ice);
  const angle = angleTo(player, ice);
  useWeaponOn(game, input, "cutter", distance, angleDifference(angle, player.angle) < 0.4);
  if (distance < 1.35) return { walkAngle: angle + Math.PI, lookAngle: angle, target: ice };
  return { walkAngle: distance > 1.6 ? angle : null, lookAngle: angle, target: ice };
}

function bestWayPast(game: Game, ice: Robot, steps: Int16Array): number | null {
  const { player, level } = game;
  let best: number | null = null;
  let bestScore = -Infinity;
  for (let index = 0; index < DIRECTIONS; index++) {
    const angle = (index / DIRECTIONS) * Math.PI * 2;
    const place = { x: player.x + Math.cos(angle) * LOOKS_AHEAD, y: player.y + Math.sin(angle) * LOOKS_AHEAD };
    const isFree = hasLineOfSight(level, eyesOf(player), { ...place, z: player.z + 0.3 });
    if (!isFree || isVoid(level, place.x, place.y)) continue;
    const stepsLeft = steps.length > 0 ? stepsAt(level, steps, place) : 0;
    if (stepsLeft < 0) continue;
    const score = Math.min(KEEPS_AWAY, distanceBetween(place, ice)) - stepsLeft * STEP_IS_WORTH;
    if (score <= bestScore) continue;
    best = angle;
    bestScore = score;
  }
  return best;
}
