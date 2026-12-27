/* How the test player gets from one storey of the fourth floor to another: it drops through holes, stands on
   ventilators, and steps in and out of the lift that never stops. */

import { angleDifference, angleTo, countStepsFrom, stepsAt } from "./geometry";
import { floorAt, surfaceAt, tileIndex } from "./level";
import { cabinOffset, findRider, riderInReach } from "./paternoster";
import { SHAFTS, STOREYS } from "./storeyConfig";
import { floorOfStorey, isHole, storeyOf } from "./storeys";
import type { Game, Input, Point } from "./types";

interface Step {
  /* Null to wait. */
  walkAngle: number | null;
  lookAngle: number | null;
}

const WAITING: Step = { walkAngle: null, lookAngle: null };

const rowOf = (storey: number): number => SHAFTS.y + storey * STOREYS.pitch;

/* Null when it only has to walk. steps leads to where it wants to go. */
export function crossStoreys(game: Game, input: Input, steps: Int16Array): Step | null {
  const { level, player } = game;
  if (!level.storeys) return null;
  if (game.ride) {
    if (riderInReach(game)) input.use = !game.heldButtons.use;
    return WAITING;
  }
  const storey = storeyOf(level, player);
  if (surfaceAt(level, player.x, player.y) === "cabin") return rideCabin(game, steps, storey);
  if (isHole(level, player.x, player.y)) return leaveHole(game, steps, storey);

  const here = tileIndex(level, player.x, player.y);
  const link = level.links.find(({ from, to, forRobots }) => {
    return !forRobots && from === here && steps[to] >= 0 && steps[to] < stepsAt(level, steps, player);
  });
  if (!link) return null;
  if (surfaceAt(level, player.x, player.y) === "fan") return WAITING;
  return enterCabin(game, link.to > link.from ? "up" : "down", storey);
}

/* In the air over a ventilator: to the edge that is closest to where it wants to go. */
function leaveHole({ level, player }: Game, steps: Int16Array, storey: number): Step {
  if (player.z < floorOfStorey(level, storey) - 0.1) return WAITING;
  let best: { place: Point; steps: number } | null = null;
  for (let y = Math.floor(player.y) - 2; y <= player.y + 2; y++) {
    for (let x = Math.floor(player.x) - 2; x <= player.x + 2; x++) {
      const place = { x: x + 0.5, y: y + 0.5 };
      const count = stepsAt(level, steps, place);
      const isLanding = Math.abs(floorAt(level, x, y) - floorOfStorey(level, storey)) < 0.1;
      if (count < 0 || !isLanding || (best && best.steps <= count)) continue;
      best = { place, steps: count };
    }
  }
  if (!best) return WAITING;
  const angle = angleTo(player, best.place);
  return { walkAngle: angle, lookAngle: angle };
}

/* Robots can't go up, so the routes that the game makes for them are no use here. */
const routes = new WeakMap<Game, { madeAt: number; steps: Int16Array }>();
const ROUTE_LIFETIME = 0.7;

export function stepsFromPlayer(game: Game): Int16Array {
  const { level, player, time } = game;
  const known = routes.get(game);
  if (known && time - known.madeAt < ROUTE_LIFETIME) return known.steps;
  const steps = countStepsFrom(level, player);
  routes.set(game, { madeAt: time, steps });
  return steps;
}

/* ---------- the lift that never stops ---------- */

/* In when the floor of the cabin is nearly level, or a bit lower. */
function enterCabin(game: Game, way: "up" | "down", storey: number): Step {
  const { player, time } = game;
  const shaft = { x: SHAFTS[way] + 0.5, y: rowOf(storey) + 0.6 };
  const waitsAt = { x: shaft.x, y: rowOf(storey) - 0.45 };
  const angle = angleTo(player, shaft);
  const offset = cabinOffset(time, way);
  const isReady = way === "up" ? offset > -0.7 && offset < 0.1 : offset < 0.25 && offset > -0.5;
  if (Math.abs(player.x - shaft.x) > 0.12) return { walkAngle: angleTo(player, waitsAt), lookAngle: angle };
  const isTurned = angleDifference(angle, player.angle) < 0.3;
  return { walkAngle: isReady && isTurned ? angle : null, lookAngle: angle };
}

/* Out again on the right storey. */
function rideCabin(game: Game, steps: Int16Array, storey: number): Step {
  const { level, player } = game;
  const inFront = { x: Math.floor(player.x) + 0.5, y: rowOf(storey) - 0.6 };
  const angle = angleTo(player, inFront);
  const count = stepsAt(level, steps, inFront);
  const wantsOverTheTop = count === OVER_THE_TOP;
  const isUp = Math.floor(player.x) === SHAFTS.up;
  const next = storey + (isUp ? 1 : -1);
  const nextCount = isStorey(next) ? stepsAt(level, steps, { x: inFront.x, y: rowOf(next) - 0.6 }) : Infinity;
  const isHere = count >= 0 && count <= nextCount + (isStorey(next) ? 0 : 1);
  const isLevel = player.z > floorOfStorey(level, storey) - 0.3;
  const walksOut = !wantsOverTheTop && isHere && isLevel;
  /* All the way in, so that nothing sticks out. */
  const isInside = player.y - rowOf(storey) > 0.45;
  if (walksOut) return { walkAngle: angle, lookAngle: angle };
  return { walkAngle: isInside ? null : angle + Math.PI, lookAngle: angle };
}

const isStorey = (storey: number): boolean => storey >= 0 && storey < STOREYS.count;

/* ---------- somebody at the top ---------- */

/* What a place counts that can only be reached by staying in the cabin. */
const OVER_THE_TOP = 0;

/* In front of the cabins that go up, on the highest storey. Null when nobody up there has anything. */
export function placeForRider(game: Game): Point | null {
  const rider = findRider(game);
  if (!rider || rider.isEmpty) return null;
  return { x: SHAFTS.up + 0.5, y: rowOf(STOREYS.count - 1) - 0.5 };
}

/* Steps into the cabin on the highest storey, and stays there. */
export function rideToRider(game: Game): Step {
  return enterCabin(game, "up", STOREYS.count - 1);
}
