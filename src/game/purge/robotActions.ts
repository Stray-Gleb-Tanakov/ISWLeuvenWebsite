/* Things that several kinds of robots can do: walk, chase and shoot. */

import { damageMultiplier, ROBOTS, WAY_UP } from "./config";
import { crossesVoid, followSteps, slopeTo } from "./geometry";
import { leadAngle } from "./lessons";
import { chestOf } from "./player";
import { isFlying, robotCentre, walkSafely } from "./robotBody";
import { placeSeenFrom } from "./seam";
import { isFreeFalling } from "./shaft";
import type { Game, Robot, Shot, ShotKind } from "./types";
import { HOUSE_SPEED } from "./specialConfig";

/* What a robot knows about the player in this step. */
export interface View {
  distance: number;
  angle: number;
  canSee: boolean;
}

const OVERCLOCKED_SPEED = 1.3;

export function robotSpeed(robot: Robot): number {
  const speed = ROBOTS[robot.kind].speed * (robot.size > 1 ? HOUSE_SPEED : 1);
  if (robot.isBroken) return speed * WAY_UP.brokenSpeed;
  return robot.isOverclocked ? speed * OVERCLOCKED_SPEED : speed;
}

/* Moves at the robot's own speed. Returns true if it hit a wall. */
export function walk(game: Game, robot: Robot, angle: number | null, seconds: number): boolean {
  if (angle === null) return false;
  return walkSafely(game, robot, angle, robotSpeed(robot) * seconds);
}

/* Straight at the player when nothing is in between, otherwise along the shortest route. Robots
   that can't get there come as close as they can. */
export function angleToChase(game: Game, robot: Robot, view: View): number | null {
  if (isFreeFalling(game)) return view.angle;
  const isSameHeight = Math.abs(robot.z - game.player.z) < 0.4;
  const canGoStraight = isSameHeight && !crossesVoid(game.level, robot, game.player);
  if (view.canSee && (canGoStraight || isFlying(robot))) return view.angle;
  const route = followSteps(game.level, game.stepsToPlayer, robot, "closer");
  return route ?? (view.canSee && view.distance > 1.5 ? view.angle : null);
}

export const scaleDamage = (game: Game, damage: number) =>
  Math.round(damage * damageMultiplier(game.floor));

type ShotStats = Pick<Shot, "damage" | "radius"> & { speed: number };

export function shoot(
  game: Game,
  robot: Robot,
  kind: ShotKind,
  angle: number,
  { speed, damage, radius }: ShotStats,
) {
  const centre = robotCentre(robot);
  const chest = chestOf(game.player);
  const slope = slopeTo(centre, { ...chest, ...placeSeenFrom(game.level.seam, centre, chest) });
  const aim = angle + leadAngle(game, centre, speed);
  addRobotShot(game, robot, aim, {
    kind,
    speedX: Math.cos(aim) * speed,
    speedY: Math.sin(aim) * speed,
    speedZ: slope * speed,
    damage: scaleDamage(game, damage),
    radius,
  });
}

type NewShot = Pick<Shot, "kind" | "speedX" | "speedY" | "speedZ" | "damage" | "radius"> &
  Partial<Shot>;

/* Adds a shot that leaves from the front of the robot. */
export function addRobotShot(game: Game, robot: Robot, angle: number, shot: NewShot) {
  const muzzle = ROBOTS[robot.kind].radius * 0.8;
  const centre = robotCentre(robot);
  game.shots.push({
    id: game.nextId++,
    x: robot.x + Math.cos(angle) * muzzle,
    y: robot.y + Math.sin(angle) * muzzle,
    z: centre.z,
    fromPlayer: false,
    timeLeft: 6,
    bouncesLeft: 0,
    ...shot,
  });
}
