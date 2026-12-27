/* An empty room to try the rules in. Only used by the tests. */

import { NEXUS } from "./config";
import { createGame, NO_INPUT, updateGame } from "./game";
import { countStepsTo } from "./geometry";
import { STRIKES, WEIGHTS } from "./handlingConfig";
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

/* From the hip, until the arm has come to a stop again. */
export function swing(game: Game) {
  press(game, { attack: true });
  hold(game, {}, STRIKES.swing.time + 0.05);
}

/* Lifts it, and then brings it down with both hands. */
export function blow(game: Game) {
  hold(game, { raise: true }, WEIGHTS.cutter.raiseTime + 0.05);
  press(game, { raise: true, attack: true });
  hold(game, { raise: true }, STRIKES.blow.time + 0.05);
}

/* Lifts the gun, waits until it's still, and fires once. */
export function aimAndFire(game: Game) {
  hold(game, { raise: true }, 3.2);
  press(game, { raise: true, attack: true });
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
  game.player.weapons = ["cutter", "stapler"];
  game.player.ammo.staples = 24;
  game.player.hands.loaded.staples = 6;
  game.robots = [];
  game.items = [];
  game.lockers = [];
  game.cameras = [];
  game.vents = [];
  game.cables = [];
  game.fans = [];
  game.fansOffUntil = 0;
  game.props = [];
  game.terminals = [];
  game.phones = [];
  game.events = [];
  game.exit = { x: 19, y: 1 };
  game.nightShiftArrivesAt = Infinity;
  game.nextAmbushAt = Infinity;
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

/* All four breakers, one after the other, and then he lies down. */
export function switchOffNexus(game: Game) {
  for (const { x, y, angle } of NEXUS.breakers) {
    const place = { x: x + Math.cos(angle) * 0.6, y: y + Math.sin(angle) * 0.6, z: 0 };
    Object.assign(game.player, { ...place, angle: angle + Math.PI, health: 1000 });
    press(game, {});
    press(game, { use: true });
  }
  game.player.health = 100;
}

/* Next to him, when he's down: pat him or finish him. */
export function decideAboutNexus(game: Game, spare: boolean) {
  const [nexus] = game.robots;
  Object.assign(game.player, { x: nexus.x, y: nexus.y + 1.5, angle: -Math.PI / 2 });
  press(game, {});
  press(game, { use: spare, attack: !spare });
}

/* Two of them need something more than a body: the ones on hold a phone, and ROOT its roots. */
export function giveLife(robot: Robot) {
  const { kind, x, y } = robot;
  const place = { x, y };
  if (kind === "onhold") {
    const seat = { ...place, angle: 0 };
    robot.call = { state: "up", time: 1, waits: 0, seat, socket: place, number: 40, isCut: false, walkedAt: 0 };
  }
  if (kind === "root") {
    robot.growth = { state: "basking", time: 0, home: place, light: null, litAt: -Infinity, walkedAt: -Infinity };
  }
}

export const unaware: Partial<Robot> = { awareness: "patrol", stunTime: 0, restTime: 99 };
