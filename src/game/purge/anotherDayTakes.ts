/* What the player does in the film of another day, see anotherDay.ts: one moment on every floor, on real floors,
   against real robots and with the real rules. Only the input is written down here. */

import type { AlbumName } from "./bodyAlbums";
import { FLOOR_COUNT, NEXUS_FLOOR } from "./config";
import { CANTEEN_FLOOR } from "./canteenConfig";
import { createGame } from "./game";
import { angleTo, distanceBetween, normalizeAngle } from "./geometry";
import { callersOn, changeState, cutLine } from "./helpdesk";
import { HELPDESK_FLOOR } from "./helpdeskConfig";
import { ICE } from "./iceConfig";
import { floorAt, isSolid, surfaceAt, type Level } from "./level";
import { startFall } from "./shaft";
import { isAmongThings } from "./solidThings";
import { createRobot } from "./spawn";
import { SHAFT } from "./specialConfig";
import { enterSpecialFloor } from "./specialFloors";
import { STOREY_FLOOR } from "./storeyConfig";
import type { Game, Input, Point, Robot, RobotKind, WeaponId } from "./types";

export interface Take {
  game: Game;
  /* Seconds that nobody gets to see, until everything is moving. */
  warmUp: number;
  /* What the player does. The time runs on after the warm-up. */
  act: (time: number) => Partial<Input>;
}

/* The same building every day. */
const SEED = 412;

/* ---------- getting ready ---------- */

interface Lane extends Point {
  z: number;
  length: number;
}

const LONG_ENOUGH = 9;

/* The longest straight way to the east, two tiles wide. */
function openLane(level: Level): Lane {
  let longest: Lane = { x: 1, y: 1, z: 0, length: 0 };
  const isOpen = (x: number, y: number, height: number) => {
    const isFlat = Math.abs(floorAt(level, x + 0.5, y + 0.5) - height) < 0.05;
    return !isSolid(level, x, y) && isFlat && surfaceAt(level, x + 0.5, y + 0.5) === "ground";
  };
  for (let y = 1; y < level.height - 2; y++) {
    for (let x = 1; x < level.width - 2; x++) {
      const z = floorAt(level, x + 0.5, y + 0.5);
      let length = 0;
      while (length < LONG_ENOUGH && isOpen(x + length, y, z) && isOpen(x + length, y + 1, z)) length++;
      if (length > longest.length) longest = { x: x + 0.6, y: y + 1, z, length };
    }
  }
  return longest;
}

function clearFloor(floor: number): Game {
  const game = createGame(SEED, floor);
  Object.assign(game, { props: [], cables: [], cameras: [], vents: [], fans: [], phones: [], robots: [] });
  Object.assign(game, { nextAmbushAt: Infinity, nightShiftArrivesAt: Infinity, iceArrivesAt: Infinity });
  Object.assign(game.player, { hasSuit: floor > 0, torchOn: true, battery: 100, health: 100 });
  return game;
}

/* Two of them, a few steps apart, and one has already seen the other. */
function meet(floor: number, kind: RobotKind, distance: number, weapon: WeaponId): { game: Game; robot: Robot } {
  const game = clearFloor(floor);
  const { x, y, z } = openLane(game.level);
  const { player } = game;
  Object.assign(player, { x, y, z, angle: 0, weapons: ["cutter", weapon], weapon });
  Object.assign(player.hands, { raised: 1, steady: 1, loaded: { staples: 6, toner: 2, pings: 1 } });
  const robot = createRobot(game, kind, { x: x + distance, y: y + 0.1 }, "hunting");
  robot.facing = Math.PI;
  game.robots = [robot];
  return { game, robot };
}

/* Never lets it out of sight. */
function lookAt({ player }: Game, target: Point): Partial<Input> {
  return { turn: normalizeAngle(angleTo(player, target) - player.angle) * 0.16 };
}

/* ---------- one floor after the other ---------- */

/* It runs into the blade. */
function dayShift(): Take {
  const { game, robot } = meet(0, "dayshift", 4.4, "cutter");
  robot.health = 30;
  const act = () => {
    const isClose = distanceBetween(robot, game.player) < 1.75;
    return { ...lookAt(game, robot), forward: isClose ? 0 : 0.7, raise: true, attack: isClose };
  };
  return { game, warmUp: 0.35, act };
}

/* A staple between its teeth. */
function lunchBreak(): Take {
  const { game, robot } = meet(CANTEEN_FLOOR, "lunch", 2.1, "stapler");
  const act = (time: number) => ({ ...lookAt(game, robot), forward: -0.5, raise: true, attack: time > 0.55 });
  return { game, warmUp: 0.3, act };
}

/* The long way down. */
function theFall(): Take {
  const game = createGame(SEED, CANTEEN_FLOOR);
  enterSpecialFloor(game, "shaft");
  startFall(game);
  Object.assign(game.shaft!, { time: 12, speed: SHAFT.speed, nextRobotAt: Infinity });
  Object.assign(game.player, { angle: 0.4, pitch: -0.5, torchOn: true });
  const act = () => ({ turn: 0.012, look: -0.004 });
  return { game, warmUp: 0.1, act };
}

/* Stuck to it, and off again. */
function theIce(): Take {
  const { game, robot } = meet(ICE.floor, "ice", 0.95, "cutter");
  game.stuckToIce = { time: 1.1, tornFor: Math.max(0, ICE.tearTime - 0.75) };
  const act = () => ({ ...lookAt(game, robot), use: true, forward: -1 });
  return { game, warmUp: 0.05, act };
}

/* Both barrels. */
function rackWalker(): Take {
  const { game, robot } = meet(STOREY_FLOOR, "walker", 3.3, "shredder");
  const act = (time: number) => ({ ...lookAt(game, robot), raise: true, attack: time > 0.5 });
  return { game, warmUp: 0.5, act };
}

/* One of them gets up, right in front of the player. */
function onHold(): Take {
  const game = createGame(SEED, HELPDESK_FLOOR);
  const guests = callersOn(game, "guests");
  const inFrontOf = ({ call }: Robot): Point => {
    const { x, y, angle } = call!.seat;
    return { x: x + Math.cos(angle) * 1.6, y: y + Math.sin(angle) * 1.6 };
  };
  const guest = guests.find((robot) => !isAmongThings(game, inFrontOf(robot), 0.4)) ?? guests[0];
  const { x, y } = inFrontOf(guest);
  Object.assign(game.player, { x, y, angle: guest.call!.seat.angle + Math.PI, hasSuit: true, torchOn: true });
  cutLine(game, "guests");
  changeState(guest, "rising");
  const act = () => ({ ...lookAt(game, guest), forward: -0.35, raise: true });
  return { game, warmUp: 0.35, act };
}

/* He has heard something. */
function nexus(): Take {
  const game = createGame(SEED, NEXUS_FLOOR);
  const [guard] = game.robots;
  Object.assign(guard, { x: 13.4, y: 12.9, patrolGoal: { x: 13.5, y: 18 }, action: "crouch", actionTime: 0.5 });
  guard.cooldown = 0;
  guard.facing = Math.PI / 2;
  Object.assign(game.player, { x: 13.5, y: 17.2, z: 0, angle: -Math.PI / 2, hasSuit: true, torchOn: true });
  return { game, warmUp: 0.05, act: () => ({ ...lookAt(game, guard), raise: true }) };
}

/* And back to the door in the snow. */
function theDoor(): Take {
  const game = createGame(SEED, 0);
  game.wayUp = { startedAt: 0, dog: null, hasBadge: false };
  enterSpecialFloor(game, "morning");
  Object.assign(game.player, { x: 14.4, y: 22.7, angle: Math.PI, torchOn: false });
  return { game, warmUp: 0.1, act: () => ({ forward: 1 }) };
}

/* Everybody who is in it, for whoever has only just carried on with an old run. */
export const CAST: AlbumName[] = ["dayShift", "lunch", "rack", "thinCaller", "wideCaller", "hound"];

/* floor is what it says in the corner of the picture. */
export const TAKES: { floor: string; create: () => Take }[] = [
  { floor: `floor 1/${FLOOR_COUNT + 1}`, create: dayShift },
  { floor: `floor 2/${FLOOR_COUNT + 1}`, create: lunchBreak },
  { floor: "down", create: theFall },
  { floor: `floor 3/${FLOOR_COUNT + 1}`, create: theIce },
  { floor: `floor 4/${FLOOR_COUNT + 1}`, create: rackWalker },
  { floor: `floor 5/${FLOOR_COUNT + 1}`, create: onHold },
  { floor: `floor 6/${FLOOR_COUNT + 1}`, create: nexus },
  { floor: "up", create: theDoor },
];
