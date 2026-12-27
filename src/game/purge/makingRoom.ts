/* Nobody stands inside anything or anybody: furniture pushes the player out, and robots and the player make room for
   each other. */

import { ROBOTS } from "./config";
import { angleTo, distanceBetween, moveAtAngle, moveWithCollision, type BodySize } from "./geometry";
import type { Level } from "./level";
import { bodyOf } from "./player";
import { heightOf } from "./robotBody";
import { canBePushed } from "./robots";
import { clamp, ELBOWS, gapTo, isAtHeight, placeIn, type SolidThing } from "./solidBoxes";
import { solidThingsIn, wayFrom } from "./solidThings";
import type { Game, Input, Point3, Robot } from "./types";

/* ---------- the player ---------- */

/* Somebody who has tried to get away for this long and is still at the same spot, in seconds and tiles. It only
   helps them if they can't even get this far away. Leaning on a table for a while doesn't make it any softer. */
const WEDGED = { after: 2.2, within: 0.25, room: 1.3 };

/* Called after every step of the player. */
export function keepOutOfThings(game: Game, input: Input, seconds: number) {
  const { player } = game;
  if (game.hiding || game.rope.hanging || game.grab) return;
  const { height } = bodyOf(player);
  const touched = solidThingsIn(game).filter((thing) => {
    return isAtHeight(thing, player.z, height) && gapTo(thing, player) < ELBOWS;
  });
  const isAtRobot = game.robots.some((robot) => distanceBetween(robot, player) < elbowRoomOf(robot) + 0.05);
  noticeWedged(game, input, touched.length > 0 || isAtRobot, seconds);
  if (isWedged(game) && isEnclosed(game)) return;
  for (const thing of touched) pushOut(game.level, player, bodyOf(player), thing);
}

function noticeWedged({ player, wedged }: Game, input: Input, isTouching: boolean, seconds: number) {
  const wantsAway = Math.hypot(input.forward, input.sideways) > 0.1;
  const hasMoved = distanceBetween(wedged, player) > WEDGED.within;
  if (hasMoved || !isTouching) Object.assign(wedged, { x: player.x, y: player.y, time: isTouching ? wedged.time : 0 });
  if (hasMoved && wedged.time < WEDGED.after) wedged.time = 0;
  else if (wantsAway && isTouching) wedged.time += seconds;
}

/* Until they stand free again. */
const isWedged = ({ wedged }: Game): boolean => wedged.time >= WEDGED.after;

function isEnclosed(game: Game): boolean {
  return wayFrom(game, (place) => distanceBetween(place, game.player) > WEDGED.room) === null;
}

/* The same for somebody who walks along. Nobody decides for them, so they can always be pushed out. */
export function pushOutOfThings(game: Game, mover: Point3, body: BodySize) {
  for (const thing of solidThingsIn(game)) {
    const isTouching = isAtHeight(thing, mover.z, body.height) && gapTo(thing, mover) < ELBOWS;
    if (isTouching) pushOut(game.level, mover, body, thing);
  }
}

/* Out through the closest side. If there's a wall, then through the next one. */
function pushOut(level: Level, mover: Point3, body: BodySize, thing: SolidThing) {
  const { side, ahead } = placeIn(thing, mover);
  const [sin, cos] = [Math.sin(thing.angle), Math.cos(thing.angle)];
  const isInside = gapTo(thing, mover) <= 0;
  const move = (bySide: number, byAhead: number): boolean => {
    const [x, y] = [mover.x, mover.y];
    const moveX = bySide * sin + byAhead * cos;
    const moveY = byAhead * sin - bySide * cos;
    moveWithCollision(level, mover, moveX, moveY, body);
    const hasMoved = Math.hypot(mover.x - x - moveX, mover.y - y - moveY) < 0.02;
    if (!hasMoved && isInside) Object.assign(mover, { x, y });
    return hasMoved;
  };
  if (!isInside) {
    /* Around a corner it's round, so nobody gets caught on it. */
    const toSide = side - clamp(side, thing.left, thing.right);
    const toFront = ahead - clamp(ahead, thing.back, thing.front);
    const share = ELBOWS / Math.max(1e-6, Math.hypot(toSide, toFront)) - 1;
    move(toSide * share, toFront * share);
    return;
  }
  const ways = [
    { bySide: thing.left - ELBOWS - side, byAhead: 0 },
    { bySide: thing.right + ELBOWS - side, byAhead: 0 },
    { bySide: 0, byAhead: thing.back - ELBOWS - ahead },
    { bySide: 0, byAhead: thing.front + ELBOWS - ahead },
  ].sort((first, second) => Math.abs(first.bySide + first.byAhead) - Math.abs(second.bySide + second.byAhead));
  ways.some(({ bySide, byAhead }) => move(bySide, byAhead));
}

/* ---------- robots ---------- */

/* The ICE and the technician look after themselves, and nobody can touch OFF. */
const LETS_THROUGH: Robot["kind"][] = ["ice", "roof", "off", "copy"];
/* Those below that run around between the feet. */
const TO_THE_KNEES = 0.45;
/* They may come closer than their size says, or they couldn't hurt anybody. */
const COMES_CLOSER = 0.8;

/* How close the player gets to the middle of a robot. 0 if they can walk right through it. */
export function elbowRoomOf(robot: Robot): number {
  const isLow = heightOf(robot) < TO_THE_KNEES;
  if (isLow || robot.health <= 0 || LETS_THROUGH.includes(robot.kind)) return 0;
  return ROBOTS[robot.kind].radius * robot.size * COMES_CLOSER + ELBOWS;
}

/* Nobody stands inside a robot. The robot makes room, and if it can't, the player does. */
export function keepOutOfRobots(game: Game) {
  const { player, level } = game;
  if (game.hiding || game.grab || game.stuckToIce || isWedged(game)) return;
  for (const robot of game.robots) {
    const height = heightOf(robot);
    const isBeside = robot.z < player.z + bodyOf(player).height && robot.z + height > player.z + 0.05;
    const closest = elbowRoomOf(robot);
    const distance = distanceBetween(robot, player);
    if (!isBeside || distance >= closest) continue;
    const angle = distance < 1e-6 ? robot.facing : angleTo(robot, player);
    if (canBePushed(robot)) {
      const body = { radius: ROBOTS[robot.kind].radius, height: Math.min(height, 1.1) };
      moveAtAngle(level, robot, angle + Math.PI, closest - distance, body);
    }
    const left = closest - distanceBetween(robot, player);
    if (left > 0) moveAtAngle(level, player, angle, left, bodyOf(player));
  }
}
