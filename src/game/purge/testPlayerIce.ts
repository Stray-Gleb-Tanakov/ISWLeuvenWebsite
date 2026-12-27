/* How the test player deals with the ICE: it waits at a heater until the ICE is close enough, opens the valve, and
   breaks what's left. Without a heater it goes around it, toward where it wants to go. */

import {
  angleDifference,
  angleTo,
  countStepsTo,
  distanceBetween,
  followSteps,
  hasLineOfSight,
  stepsAt,
} from "./geometry";
import { theIce } from "./iceCold";
import { VALVE } from "./iceConfig";
import { isSmashable } from "./iceWall";
import { isVoid } from "./level";
import { eyesOf } from "./player";
import { robotCentre } from "./robotBody";
import { useWeaponOn } from "./testPlayerHands";
import type { Game, Input, Prop, Robot } from "./types";
import { isSteaming, pressureOf, valveInReach } from "./valves";

const KEEPS_AWAY = 3;
const BREAKS_WITHIN = 6;
const LOOKS_AHEAD = 1.3;
/* From here on it thinks about a heater, and that's how far away the heater may be. */
const LURES_WITHIN = 8;
const HEATER_WITHIN = 13;
const MOST_STEPS_TO_HEATER = 18;
const STANDS_AT_HEATER = 0.75;
const BACKS_OFF = 2.4;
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
  const lure = distance < LURES_WITHIN ? lureIce(game, input, ice) : null;
  if (lure) return lure;
  if (distance > KEEPS_AWAY || !hasLineOfSight(game.level, eyesOf(player), robotCentre(ice))) return null;
  if (game.stuckToIce) return null;
  const valve = valveInReach(game);
  if (valve && pressureOf(game, valve) >= 1) input.use = !game.heldButtons.use;
  const angle = bestWayPast(game, ice, steps);
  if (angle === null) return null;
  input.run = distance < 2.2;
  return { walkAngle: angle, lookAngle: angle };
}

/* So it doesn't have to be worked out again in every step. */
const routes = new WeakMap<Prop, Int16Array>();

function routeTo({ level }: Game, valve: Prop): Int16Array {
  let route = routes.get(valve);
  if (!route) {
    /* The heater hangs a bit in front of its wall, so it's still on a tile that can be walked on. */
    route = countStepsTo(level, valve);
    routes.set(valve, route);
  }
  return route;
}

function closestHeater(game: Game): Prop | null {
  const { props, player, level } = game;
  const ready = props.filter((prop) => {
    const isReady = isSteaming(game, prop) || pressureOf(game, prop) >= 1;
    if (prop.kind !== "valve" || !isReady || distanceBetween(prop, player) > HEATER_WITHIN) return false;
    const steps = stepsAt(level, routeTo(game, prop), player);
    return steps >= 0 && steps < MOST_STEPS_TO_HEATER;
  });
  ready.sort((first, second) => distanceBetween(first, player) - distanceBetween(second, player));
  return ready[0] ?? null;
}

function lureIce(game: Game, input: Input, ice: Robot): Step | null {
  const { player, level } = game;
  const valve = closestHeater(game);
  if (!valve) return null;
  const toIce = angleTo(player, ice);
  if (isSteaming(game, valve)) {
    const isTooClose = distanceBetween(player, ice) < BACKS_OFF;
    return { walkAngle: isTooClose ? toIce + Math.PI : null, lookAngle: toIce };
  }
  if (distanceBetween(player, valve) > STANDS_AT_HEATER) {
    const angle = followSteps(level, routeTo(game, valve), player, "closer") ?? angleTo(player, valve);
    input.run = distanceBetween(player, ice) < KEEPS_AWAY;
    return { walkAngle: angle, lookAngle: angle };
  }
  /* Not too early: the steam doesn't last. */
  const isInSteam = distanceBetween(ice, valve) < VALVE.steamReaches - 0.3;
  if (!isInSteam) return { walkAngle: null, lookAngle: toIce };
  if (valveInReach(game) === valve) input.use = !game.heldButtons.use;
  return { walkAngle: null, lookAngle: angleTo(player, valve) };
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
