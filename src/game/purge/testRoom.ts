/* An empty room to try the rules in. Only used by the tests. */

import { createGame, NO_INPUT, updateGame } from "./game";
import { countStepsTo } from "./geometry";
import { createLevel, setTile, tileIndex, type Level } from "./level";
import { createRobot } from "./spawn";
import type { Game, Input, Robot, RobotKind } from "./types";

export const FRAME = 1 / 60;
/* Seconds until somebody is through a door and on the other side. */
export const THROUGH_THE_DOOR = 1.1;

export function press(game: Game, input: Partial<Input>) {
  updateGame(game, { ...NO_INPUT, ...input }, FRAME);
}

export function hold(game: Game, input: Partial<Input>, seconds: number) {
  for (let time = 0; time < seconds; time += FRAME) press(game, input);
}

/* Puts a block of this height on a tile. */
export function placeBlock(level: Level, x: number, y: number, height: number) {
  level.floors[tileIndex(level, x, y)] = height;
}

/* An empty 19 by 9 room with the player at (5.5, 5.5), looking east. */
export function createEmptyRoom(): Game {
  const game = createGame(1);
  game.level = createLevel(21, 11);
  for (let y = 1; y < 10; y++) {
    for (let x = 1; x < 20; x++) setTile(game.level, x, y, ".");
  }
  game.level.ceilings.fill(4);
  Object.assign(game.player, { x: 5.5, y: 5.5, z: 0, angle: 0, isOnGround: true });
  game.robots = [];
  game.items = [];
  game.lockers = [];
  game.cameras = [];
  game.vents = [];
  game.events = [];
  game.exit = { x: 19, y: 1 };
  game.nightShiftArrivesAt = Infinity;
  game.nextAmbushAt = Infinity;
  game.nextPatrolAt = Infinity;
  game.stepsToPlayer = countStepsTo(game.level, game.player);
  return game;
}

/* Adds a robot that knows about the player but can't act, unless told otherwise. */
export function addRobot(
  game: Game,
  kind: RobotKind,
  x: number,
  y: number,
  changes: Partial<Robot> = {},
) {
  const robot = createRobot(game, kind, { x, y }, "hunting");
  Object.assign(robot, { stunTime: 99, facing: 0, ...changes });
  game.robots.push(robot);
  return robot;
}

export const unaware: Partial<Robot> = { awareness: "patrol", stunTime: 0, restTime: 99 };
