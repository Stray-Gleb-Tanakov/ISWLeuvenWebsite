/* How robots take up space: their size, where their eyes are, and how they move and fall. */

import { PLAYER, ROBOTS } from "./config";
import { applyGravity, moveAtAngle, type BodySize } from "./geometry";
import { ceilingAt, floorAt } from "./level";
import type { Game, Point3, Robot } from "./types";

/* How fast a drone goes up and down, in tiles per second. */
const DRONE_CLIMB_SPEED = 2.4;

export function robotBody(robot: Robot): BodySize {
  const { radius, height } = ROBOTS[robot.kind];
  return { radius, height: Math.min(height, 1.1) };
}

/* The point it sees and shoots from, and that the player's shots aim for. */
export function robotCentre(robot: Robot): Point3 {
  return { x: robot.x, y: robot.y, z: robot.z + ROBOTS[robot.kind].height * 0.55 };
}

/* Returns true if something was in the way. */
export function moveRobot(game: Game, robot: Robot, angle: number, distance: number): boolean {
  return moveAtAngle(game.level, robot, angle, distance, robotBody(robot));
}

export function updateRobotHeight(game: Game, robot: Robot, seconds: number) {
  if (robot.kind !== "drone") {
    applyGravity(game.level, robot, robotBody(robot), PLAYER.gravity, seconds);
    return;
  }
  const hover = floorAt(game.level, robot.x, robot.y) + ROBOTS.drone.floats;
  const isHunting = robot.awareness === "hunting";
  const wanted = isHunting ? Math.max(hover, game.player.z + ROBOTS.drone.floats) : hover;
  const highest = ceilingAt(game.level, robot.x, robot.y) - ROBOTS.drone.height;
  const maxChange = DRONE_CLIMB_SPEED * seconds;
  const change = Math.min(wanted, highest) - robot.z;
  robot.z += Math.max(-maxChange, Math.min(maxChange, change));
}
