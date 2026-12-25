/* Things that several kinds of robots can do: walk, chase and shoot. */

import { damageMultiplier, ROBOTS } from "./config";
import { followSteps, slopeTo } from "./geometry";
import { chestOf } from "./player";
import { moveRobot, robotCentre } from "./robotBody";
import type { Game, Robot, Shot, ShotKind } from "./types";

/* What a robot knows about the player in this step. */
export interface View {
  distance: number;
  angle: number;
  canSee: boolean;
}

const OVERCLOCKED_SPEED = 1.3;

export function robotSpeed(robot: Robot): number {
  const { speed } = ROBOTS[robot.kind];
  return robot.isOverclocked ? speed * OVERCLOCKED_SPEED : speed;
}

/* Moves at the robot's own speed. Returns true if it hit a wall. */
export function walk(game: Game, robot: Robot, angle: number | null, seconds: number): boolean {
  if (angle === null) return false;
  return moveRobot(game, robot, angle, robotSpeed(robot) * seconds);
}

/* Straight at the player when nothing is in between, otherwise along the shortest route. Robots
   that can't get there come as close as they can. */
export function angleToChase(game: Game, robot: Robot, view: View): number | null {
  const isSameHeight = Math.abs(robot.z - game.player.z) < 0.4;
  if (view.canSee && (isSameHeight || robot.kind === "drone")) return view.angle;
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
  const slope = slopeTo(centre, chestOf(game.player));
  addRobotShot(game, robot, angle, {
    kind,
    speedX: Math.cos(angle) * speed,
    speedY: Math.sin(angle) * speed,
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
