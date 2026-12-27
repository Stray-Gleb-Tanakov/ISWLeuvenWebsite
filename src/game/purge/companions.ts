/* How the Intern and the dog walk along: as fast as the player and not in fits and starts, around furniture,
   and never through anybody. */

import { DOG, INTERN, PLAYER } from "./config";
import {
  angleTo,
  crossesVoid,
  distanceBetween,
  followSteps,
  hasLineOfSight,
  moveAtAngle,
  normalizeAngle,
  STEP_HEIGHT,
  type BodySize,
} from "./geometry";
import { floorAt, isSolid, isVoid } from "./level";
import { elbowRoomOf, pushOutOfThings } from "./makingRoom";
import { isAmongThings, wayAround } from "./solidThings";
import type { Dog, Game, Intern, Point, Point3 } from "./types";

/* Once they stand still, the player has to get this much further away before they walk on. */
const STARTS_AFTER = 0.6;
/* How much faster they are for every tile that they are behind, and how slow at the least. */
const CATCHES_UP = 2.4;
const SLOWEST = 0.9;
/* Within this distance they go straight to the player and don't need a route. */
const SEES_PLAYER_WITHIN = 5;
const TURNS_PER_SECOND = 7;

/* ---------- following ---------- */

export function wantsToFollow(isMoving: boolean, distance: number, followDistance: number): boolean {
  return distance > followDistance + (isMoving ? 0 : STARTS_AFTER);
}

/* The closer they are, the more their speed is the player's own. So they never have to stop in between. */
export function paceBehind({ player }: Game, distance: number, followDistance: number, fastest: number): number {
  const speed = Math.hypot(player.speedX, player.speedY) + (distance - followDistance) * CATCHES_UP;
  return Math.max(SLOWEST, Math.min(fastest, speed));
}

/* Which way to the player. */
export function wayToPlayer(game: Game, from: Point3): number {
  const { player, level, stepsToPlayer } = game;
  const isClose = distanceBetween(from, player) < SEES_PLAYER_WITHIN && Math.abs(from.z - player.z) < STEP_HEIGHT;
  const eyes = { x: from.x, y: from.y, z: from.z + 0.3 };
  const knees = { x: player.x, y: player.y, z: player.z + 0.3 };
  const canSee = isClose && hasLineOfSight(level, eyes, knees) && !crossesVoid(level, from, player);
  const straight = angleTo(from, player);
  const angle = canSee ? straight : (followSteps(level, stepsToPlayer, from, "closer") ?? straight);
  return wayAround(game, from, angle);
}

export function turnedTowards(now: number, wanted: number, seconds: number): number {
  return normalizeAngle(now + normalizeAngle(wanted - now) * Math.min(1, seconds * TURNS_PER_SECOND));
}

/* ---------- room for everybody ---------- */

/* From the middle of one to the middle of the other. */
const DOG_ROOM = 0.78;
const INTERN_ROOM = 0.52;
const BETWEEN_THEM = 0.6;
/* Straight back first, and then to one of the sides. */
const WAYS_OUT = [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1];

/* Called at the end of every step. */
export function keepCompanionsApart(game: Game) {
  const { player, intern, robots } = game;
  const dog = game.wayUp?.dog ?? null;
  if (dog) {
    pushOutOfThings(game, dog, DOG.body);
    makeRoom(game, dog, DOG.body, player, DOG_ROOM);
  }
  if (!intern) return;
  pushOutOfThings(game, intern, INTERN.body);
  for (const robot of robots) makeRoom(game, intern, INTERN.body, robot, elbowRoomOf(robot) * 0.9);
  if (dog) makeRoom(game, intern, INTERN.body, dog, BETWEEN_THEM);
  makeRoom(game, intern, INTERN.body, player, INTERN_ROOM);
}

function makeRoom(game: Game, companion: Dog | Intern, body: BodySize, other: Point3, room: number) {
  const distance = distanceBetween(companion, other);
  if (distance >= room || Math.abs(companion.z - other.z) > 0.8) return;
  const missing = room - distance;
  const away = distance < 1e-6 ? game.player.angle + Math.PI : angleTo(other, companion);
  const { x, y } = companion;
  for (const turn of WAYS_OUT) {
    moveAtAngle(game.level, companion, away + turn, missing, body);
    const gained = distanceBetween(companion, other) - distance;
    if (gained > missing * 0.3 && !isVoid(game.level, companion.x, companion.y)) return;
    Object.assign(companion, { x, y });
  }
}

/* ---------- arriving ---------- */

const EIGHTH_TURN = Math.PI / 4;

/* A place next to somebody with enough room to stand there, behind the player if possible. */
export function placeBeside(game: Game, { x, y, z }: Point3, distance: number): Point3 {
  for (const away of [distance, distance * 0.75]) {
    for (let turn = 0; turn < 8; turn++) {
      const side = turn % 2 === 0 ? 1 : -1;
      const angle = game.player.angle + Math.PI + side * Math.ceil(turn / 2) * EIGHTH_TURN;
      const place = { x: x + Math.cos(angle) * away, y: y + Math.sin(angle) * away };
      if (hasRoomToStand(game, place, z)) return { ...place, z: floorAt(game.level, place.x, place.y) };
    }
  }
  return { x, y, z };
}

function hasRoomToStand(game: Game, { x, y }: Point, height: number): boolean {
  const { level } = game;
  const { radius } = PLAYER.body;
  const isOpen = [-radius, radius].every((toX) => {
    return [-radius, radius].every((toY) => !isSolid(level, x + toX, y + toY) && !isVoid(level, x + toX, y + toY));
  });
  return isOpen && Math.abs(floorAt(level, x, y) - height) < STEP_HEIGHT && !isAmongThings(game, { x, y }, 0.25);
}
