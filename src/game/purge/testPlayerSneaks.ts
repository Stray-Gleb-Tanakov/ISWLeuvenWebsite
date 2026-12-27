/* When the test player is quiet, and when it doesn't have to be. */

import { angleTo, distanceBetween } from "./geometry";
import { surfaceAt } from "./level";
import type { Game, Input, Robot } from "./types";

const LISTENS_WITHIN = 7;
/* Too late to be quiet. */
const RUNS_WITHIN = 1.9;

export const theBlindOne = ({ robots }: Game): Robot | null => {
  const isAfterSomebody = ({ kind, health, awareness }: Robot) => {
    return kind === "dialup" && health > 0 && awareness === "hunting";
  };
  return robots.find(isAfterSomebody) ?? null;
};

interface Step {
  walkAngle: number;
  lookAngle: number;
}

/* What it can see coming, but not stop: out of the way of it. */
export function stepAside(game: Game, input: Input): Step | null {
  const { player, robots } = game;
  const isDrilling = ({ kind, windup, patrolGoal }: Robot) => {
    return kind === "auger" && windup > 0 && patrolGoal !== null && distanceBetween(patrolGoal, player) < 1.3;
  };
  const drill = robots.find(isDrilling);
  if (drill) {
    const away = angleTo(drill.patrolGoal!, player);
    input.run = true;
    return { walkAngle: away, lookAngle: away };
  }
  const isComing = ({ kind, action }: Robot) => kind === "plow" && (action === "charge" || action === "crouch");
  const plow = robots.find((robot) => isComing(robot) && distanceBetween(robot, player) < 7);
  if (!plow) return null;
  const aside = angleTo(plow, player) + Math.PI / 2;
  input.run = true;
  return { walkAngle: aside, lookAngle: aside };
}

/* Outside it's far, and cold, and nobody walks who can run. */
export function hasRoomToRun(game: Game): boolean {
  const { snow, player, robots, level } = game;
  if (!snow || surfaceAt(level, player.x, player.y) === "ice") return false;
  return !robots.some((robot) => robot.health > 0 && distanceBetween(robot, player) < LISTENS_WITHIN);
}

/* It's blind, so nobody has to fight it. It goes to where the sound was, so that's where nobody should be. Null
   when it's fine to go on, but quietly. */
export function hideFromDialUp(game: Game, input: Input): Step | null {
  const robot = theBlindOne(game);
  const { player } = game;
  if (!robot || distanceBetween(robot, player) > LISTENS_WITHIN) return null;
  const isTooClose = distanceBetween(robot, player) < RUNS_WITHIN;
  if (isTooClose) input.run = true;
  else input.crouch = true;
  const isInItsWay = robot.patrolGoal !== null && distanceBetween(player, robot.patrolGoal) < 2.4;
  if (!isTooClose && !isInItsWay) return null;
  const aside = angleTo(robot, player) + (isTooClose ? 0.4 : 1.1);
  return { walkAngle: aside, lookAngle: aside };
}
