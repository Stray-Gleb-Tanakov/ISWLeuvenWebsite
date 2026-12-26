/* Metal doors. Nothing breaks them: they only listen to the terminals, and to ISW-Chan. Each one has
   a number painted on it. They slide up into the ceiling, and whatever stands under one when it comes
   down is crushed. */

import { makeNoise } from "./awareness";
import { LOUDNESS, METAL_DOOR, PLAYER, ROBOTS } from "./config";
import { destroyRobot, removeNightShift } from "./damage";
import { countStepsFrom, countStepsTo, distanceBetween, stepsAt } from "./geometry";
import { isVoid, setTile, tileIndex, type Level, type MetalDoor } from "./level";
import type { Game, Point } from "./types";

export function doorCentre({ tiles }: MetalDoor): Point {
  const sum = tiles.reduce((total, tile) => ({ x: total.x + tile.x, y: total.y + tile.y }));
  return { x: sum.x / tiles.length + 0.5, y: sum.y / tiles.length + 0.5 };
}

export function isDoorShut(door: MetalDoor): boolean {
  return door.state === "closed" || door.state === "closing";
}

export function closedDoors(level: Level): MetalDoor[] {
  return level.metalDoors.filter((door) => door.state === "closed");
}

export function moveMetalDoor(game: Game, door: MetalDoor, shouldOpen: boolean) {
  if (isDoorShut(door) !== shouldOpen) return;
  door.state = shouldOpen ? "opening" : "closing";
  setDoorTiles(game, door, ".");
  const centre = doorCentre(door);
  game.events.push({ type: "metalDoorMoves", isOpening: shouldOpen, ...centre });
  makeNoise(game, centre, LOUDNESS.metalDoor);
}

function setDoorTiles(game: Game, door: MetalDoor, tile: "M" | ".") {
  for (const { x, y } of door.tiles) setTile(game.level, x, y, tile);
  /* Everybody has to find a new way. */
  game.stepsUpdatedAt = -Infinity;
}

export function updateMetalDoors(game: Game, seconds: number) {
  for (const door of game.level.metalDoors) {
    if (door.state === "opening") slideUp(game, door, seconds);
    else if (door.state === "closing") slideDown(game, door, seconds);
  }
  const isTime = Math.floor(game.time / CHECK_PAUSE) !== Math.floor((game.time - seconds) / CHECK_PAUSE);
  if (isTime) openLockedRoom(game);
}

/* ---------- nobody gets locked in ---------- */

const CHECK_PAUSE = 0.5;
const SORRY_LINES = [
  "...okay. that was mean, even for me. it's open.",
  "you're no fun when you can't run. i opened it.",
];

/* However it happened: every door can be opened from any terminal, so the player has to be able to get to one,
   or to a lift that works. If they can't, the doors of the room they are in open again. */
function openLockedRoom(game: Game) {
  const { level, player, terminals, exit, liftPowered, lastSafePlace } = game;
  const shut = closedDoors(level);
  /* The vault in the archive is a metal door too, and that one is meant to be shut. */
  if (shut.length === 0 || game.special !== null) return;
  const place = isVoid(level, player.x, player.y) ? lastSafePlace : player;
  const steps = countStepsFrom(level, place);
  const canGetTo = (point: Point) => stepsAt(level, steps, point) >= 0;
  const lift = { x: exit.x + 0.5, y: exit.y + 0.5 };
  if (terminals.some(canGetTo) || (liftPowered && canGetTo(lift))) return;

  const isDoorOfRoom = ({ tiles }: MetalDoor) => tiles.some(({ x, y }) => {
    return [-1, 1].some((side) => {
      return canGetTo({ x: x + side + 0.5, y: y + 0.5 }) || canGetTo({ x: x + 0.5, y: y + side + 0.5 });
    });
  });
  const doors = shut.filter(isDoorOfRoom);
  for (const door of doors) moveMetalDoor(game, door, true);
  if (doors.length === 0) return;
  const line = SORRY_LINES[Math.floor(game.random() * SORRY_LINES.length)];
  game.events.push({ type: "chanMovesDoor", line });
}

function slideUp(game: Game, door: MetalDoor, seconds: number) {
  setGap(game.level, door, door.gap + (METAL_DOOR.openGap / METAL_DOOR.openTime) * seconds);
  if (door.gap >= METAL_DOOR.openGap) door.state = "open";
}

function slideDown(game: Game, door: MetalDoor, seconds: number) {
  const gap = door.gap - (METAL_DOOR.openGap / METAL_DOOR.closeTime) * seconds;
  if (gap < PLAYER.body.height + 0.1 && isUnder(door, game.player, PLAYER.body.radius)) {
    /* It has a sensor. Only for people. */
    door.state = "opening";
    return;
  }
  setGap(game.level, door, gap);
  crushRobots(game, door);
  if (door.gap > 0) return;
  door.state = "closed";
  setDoorTiles(game, door, "M");
  game.events.push({ type: "metalDoorShuts", ...doorCentre(door) });
}

/* Without a sound, and without a motor. */
export function openAtOnce(level: Level, door: MetalDoor) {
  door.state = "open";
  setGap(level, door, METAL_DOOR.openGap);
  for (const { x, y } of door.tiles) setTile(level, x, y, ".");
}

export function closeAtOnce(level: Level, door: MetalDoor) {
  door.state = "closed";
  setGap(level, door, 0);
  for (const { x, y } of door.tiles) setTile(level, x, y, "M");
}

/* How much room there is under the door. */
export function setGap(level: Level, door: MetalDoor, gap: number) {
  door.gap = Math.max(0, Math.min(METAL_DOOR.openGap, gap));
  for (const { x, y } of door.tiles) {
    const index = tileIndex(level, x, y);
    level.ceilings[index] = level.floors[index] + door.gap;
  }
}

function isUnder({ tiles }: MetalDoor, { x, y }: Point, radius: number): boolean {
  return tiles.some((tile) => {
    const isBesideX = x + radius > tile.x && x - radius < tile.x + 1;
    const isBesideY = y + radius > tile.y && y - radius < tile.y + 1;
    return isBesideX && isBesideY;
  });
}

function crushRobots(game: Game, door: MetalDoor) {
  for (const robot of [...game.robots]) {
    const { height, radius } = ROBOTS[robot.kind];
    const isTooTall = height * 0.7 > door.gap;
    if (robot.health <= 0 || !isTooTall || !isUnder(door, robot, radius * 0.6)) continue;
    if (robot.kind === "night") removeNightShift(game, robot, METAL_DOOR.nightShiftReturns);
    else destroyRobot(game, robot, "door");
  }
}

/* False if somebody at this point could no longer walk to a place they can walk to now. ISW-Chan may
   be annoying, but she doesn't lock people in. */
export function canShutWithoutTrapping(game: Game, door: MetalDoor, from: Point): boolean {
  const { level } = game;
  /* Over a hole nothing can be said about where they can go. */
  if (isUnder(door, from, 1) || isVoid(level, from.x, from.y)) return false;
  const before = countStepsTo(level, from);
  /* The ones that are still on their way down count as shut. */
  const comingDown = level.metalDoors.filter(({ state }) => state === "closing");
  const tiles = [door, ...comingDown].flatMap((shut) => shut.tiles);
  for (const { x, y } of tiles) setTile(level, x, y, "M");
  const after = countStepsTo(level, from);
  for (const { x, y } of tiles) setTile(level, x, y, ".");
  const doorTiles = new Set(tiles.map(({ x, y }) => tileIndex(level, x, y)));
  return before.every((steps, index) => steps < 0 || after[index] >= 0 || doorTiles.has(index));
}

export function doorsNear(game: Game, range: number): MetalDoor[] {
  return game.level.metalDoors.filter((door) => {
    return distanceBetween(doorCentre(door), game.player) < range;
  });
}
