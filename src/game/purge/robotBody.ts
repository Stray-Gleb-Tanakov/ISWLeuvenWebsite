/* How robots take up space: their size, where their eyes are, and how they move and fall. */

import { PLAYER, ROBOTS } from "./config";
import { applyGravity, moveAtAngle, moveWithCollision, type BodySize } from "./geometry";
import { waitsForDoor } from "./lessons";
import { ceilingAt, floorAt, isVoid } from "./level";
import { isFreeFalling, matchHeight } from "./shaft";
import { wayAround } from "./solidThings";
import { changeStorey, isHole } from "./storeys";
import type { Game, Point3, Robot } from "./types";

export const isFlying = ({ kind }: Robot) => kind === "drone" || kind === "caller";

/* How fast a flying robot goes up and down, in tiles per second. */
const DRONE_CLIMB_SPEED = 2.4;

export const heightOf = ({ kind, size }: Robot) => ROBOTS[kind].height * size;

export function robotBody(robot: Robot): BodySize {
  const { radius, height } = ROBOTS[robot.kind];
  return { radius, height: Math.min(height, 1.1) * robot.size };
}

/* The point it sees and shoots from, and that the player's shots aim for. */
export function robotCentre(robot: Robot): Point3 {
  return { x: robot.x, y: robot.y, z: robot.z + heightOf(robot) * 0.55 };
}

/* Returns true if something was in the way. */
export function moveRobot(game: Game, robot: Robot, angle: number, distance: number): boolean {
  robot.walked += distance;
  return moveAtAngle(game.level, robot, angle, distance, robotBody(robot));
}

/* How far ahead a robot looks for the void. */
const LOOK_AHEAD = 0.5;

/* Like moveRobot, but stops at the edge of the void. */
export function walkSafely(game: Game, robot: Robot, wanted: number, distance: number): boolean {
  const angle = isFlying(robot) ? wanted : wayAround(game, robot, wanted);
  const aheadX = robot.x + Math.cos(angle) * LOOK_AHEAD;
  const aheadY = robot.y + Math.sin(angle) * LOOK_AHEAD;
  const canFly = isFlying(robot) || isFreeFalling(game);
  /* Through a hole they only go when somebody is down there. */
  const isBadIdea = robot.awareness !== "hunting" && isHole(game.level, aheadX, aheadY);
  const wouldFall = !canFly && (isVoid(game.level, aheadX, aheadY) || isBadIdea);
  if (wouldFall || waitsForDoor(game, aheadX, aheadY)) return true;
  return moveRobot(game, robot, angle, distance);
}

export function applyPush(game: Game, robot: Robot, seconds: number) {
  const isMoving = Math.abs(robot.pushX) + Math.abs(robot.pushY) > 0.05;
  if (!isMoving) return;
  const body = robotBody(robot);
  moveWithCollision(game.level, robot, robot.pushX * seconds, robot.pushY * seconds, body);
  const slowdown = Math.exp(-7 * seconds);
  robot.pushX *= slowdown;
  robot.pushY *= slowdown;
}

export function updateRobotHeight(game: Game, robot: Robot, seconds: number) {
  if (isFreeFalling(game)) {
    matchHeight(game, robot, seconds);
    return;
  }
  if (!isFlying(robot)) {
    applyGravity(game.level, robot, robotBody(robot), PLAYER.gravity, seconds);
    return;
  }
  const isOverVoid = isVoid(game.level, robot.x, robot.y) || isHole(game.level, robot.x, robot.y);
  const floor = isOverVoid ? robot.z : floorAt(game.level, robot.x, robot.y);
  const floats = ROBOTS[robot.kind].floats * robot.size;
  const hover = isOverVoid ? floor : floor + floats;
  const isHunting = robot.awareness === "hunting";
  const wanted = isHunting ? Math.max(hover, game.player.z + floats) : hover;
  const highest = ceilingAt(game.level, robot.x, robot.y) - heightOf(robot);
  const maxChange = DRONE_CLIMB_SPEED * seconds;
  const change = Math.min(wanted, highest) - robot.z;
  robot.z += Math.max(-maxChange, Math.min(maxChange, change));
  changeStorey(game.level, robot);
}
