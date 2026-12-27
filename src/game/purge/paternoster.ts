/* The lift that never stops: a chain of open cabins, up on one side and down on the other. Nobody has to press
   anything, they only have to step in and out at the right moment. Everybody was told never to ride over the top.

   On every storey the same tile is a cabin that goes past. When it's halfway to the next storey the cabin on that
   storey takes over, at exactly the same height, and whoever is in it goes along. */

import { distanceBetween } from "./geometry";
import { floorAt, tileIndex, type Level } from "./level";
import { takeItem } from "./player";
import { ATTIC, CELLAR, SHAFTS, STOREYS } from "./storeyConfig";
import type { Game, Point3, Prop } from "./types";

type Way = "up" | "down";

const HALF = STOREYS.rise / 2;
const NEXT: Record<Way, number> = { up: 1, down: -1 };

/* How far the chain has gone since the last cabin passed halfway. */
const travelled = (time: number): number => (time * SHAFTS.speed) % STOREYS.rise;

/* How far a cabin is above the floor it's passing, from minus half a storey to plus half a storey. */
export function cabinOffset(time: number, way: Way): number {
  return way === "up" ? travelled(time) - HALF : HALF - travelled(time);
}

const rowOf = (storey: number): number => SHAFTS.y + storey * STOREYS.pitch;

/* Called every step, before anybody moves. */
export function updatePaternoster(game: Game, seconds: number) {
  if (!game.level.storeys) return;
  const { level, time } = game;
  const isNextCabin = travelled(time) < travelled(time - seconds);
  for (const way of ["up", "down"] as const) {
    const passengers = isNextCabin ? findPassengers(game, way) : [];
    moveCabins(level, cabinOffset(time, way), way);
    for (const { mover, storey } of passengers) passOn(game, mover, storey, way);
    if (isNextCabin) announce(game, way);
  }
  if (game.ride) rideOn(game, seconds);
}

function moveCabins(level: Level, offset: number, way: Way) {
  for (let storey = 0; storey < STOREYS.count; storey++) {
    const index = tileIndex(level, SHAFTS[way], rowOf(storey));
    level.floors[index] = storey * STOREYS.rise + offset;
    level.ceilings[index] = level.floors[index] + SHAFTS.cabinHeight;
  }
}

function findPassengers({ player, robots }: Game, way: Way): { mover: Point3; storey: number }[] {
  return [player, ...robots].flatMap((mover) => {
    const storey = Math.floor(mover.y / STOREYS.pitch);
    const isInShaft = Math.floor(mover.x) === SHAFTS[way] && Math.floor(mover.y) === rowOf(storey);
    return isInShaft && storey < STOREYS.count ? [{ mover, storey }] : [];
  });
}

/* Into the same cabin, on the next storey. */
function passOn(game: Game, mover: Point3, storey: number, way: Way) {
  const next = storey + NEXT[way];
  const isAtTheEnd = next < 0 || next >= STOREYS.count;
  const cabinFloor = storey * STOREYS.rise + NEXT[way] * HALF;
  const hasGoneAlong = Math.abs(mover.z - cabinFloor) < HALF / 2;
  /* With one foot still on the floor of the storey, or a robot that knows better. */
  const staysBehind = !hasGoneAlong || (isAtTheEnd && mover !== game.player);
  if (staysBehind) {
    mover.y = rowOf(storey) - SHAFTS.stepsBack;
    mover.z = Math.max(mover.z, storey * STOREYS.rise);
    return;
  }
  if (isAtTheEnd) {
    startRide(game, way === "up");
    return;
  }
  mover.y = Math.max(mover.y - Math.floor(mover.y), SHAFTS.stepsBack) + rowOf(next);
}

function announce(game: Game, way: Way) {
  const { player } = game;
  const place = { x: SHAFTS[way] + 0.5, y: rowOf(Math.floor(player.y / STOREYS.pitch)) + 0.5 };
  if (distanceBetween(place, player) < SHAFTS.heardWithin) game.events.push({ type: "cabinPasses", ...place });
}

/* In front of the shafts, or in one of them. */
export function isAtPaternoster({ level, player }: Pick<Game, "level" | "player">): boolean {
  if (!level.storeys) return false;
  const row = player.y - rowOf(Math.floor(player.y / STOREYS.pitch));
  const isBetween = player.x > SHAFTS.up - 1 && player.x < SHAFTS.down + 2;
  return isBetween && row > -2.2 && row < 1;
}

/* ---------- where the cabins turn around ---------- */

function startRide(game: Game, isOverTheTop: boolean) {
  const place = isOverTheTop ? ATTIC : CELLAR;
  game.ride = { isOverTheTop, time: 0 };
  Object.assign(game.player, { y: place.y + 0.5, z: place.floor, speedX: 0, speedY: 0, speedZ: 0 });
  game.events.push({ type: isOverTheTop ? "ridesOver" : "ridesUnder" });
}

/* From one shaft to the other. The player can only stand there, and look. */
function rideOn(game: Game, seconds: number) {
  const { player } = game;
  const ride = game.ride!;
  const place = ride.isOverTheTop ? ATTIC : CELLAR;
  const before = ride.time;
  ride.time += seconds;
  const share = Math.min(1, ride.time / place.time);
  const [from, to] = ride.isOverTheTop ? [SHAFTS.up, SHAFTS.down] : [SHAFTS.down, SHAFTS.up];
  Object.assign(player, { x: from + (to - from) * share + 0.5, y: place.y + 0.5, z: place.floor });
  Object.assign(player, { speedX: 0, speedY: 0, speedZ: 0 });
  if (Math.floor(before) !== Math.floor(ride.time)) game.events.push({ type: "wheelsTurn", x: player.x, y: player.y });
  /* The next cabin on the other side has to start at the same height. */
  const isCabinReady = travelled(game.time) < SHAFTS.speed * 0.25;
  if (share < 1 || !isCabinReady) return;

  const storey = ride.isOverTheTop ? STOREYS.count - 1 : 0;
  game.ride = null;
  player.y = rowOf(storey) + 0.5;
  player.z = floorAt(game.level, player.x, player.y);
  const rider = findRider(game);
  const hasMetRider = ride.isOverTheTop && rider !== null;
  game.events.push({ type: "ridesOut", isOverTheTop: ride.isOverTheTop, hasMetRider });
  /* Nobody is standing there the next time. */
  if (hasMetRider && rider.isEmpty) game.props = game.props.filter((prop) => prop !== rider);
}

/* ---------- somebody who never got out ---------- */

export const findRider = ({ props }: Pick<Game, "props">): Prop | null => {
  return props.find(({ kind }) => kind === "rider") ?? null;
};

/* From 0, its face to the wall, to 1, its face to the player. */
export function howFarItLooks({ ride }: Pick<Game, "ride">): number {
  if (!ride?.isOverTheTop) return 0;
  return Math.max(0, Math.min(1, (ride.time / ATTIC.time - ATTIC.looksFrom) * ATTIC.turnsFast));
}

export function riderInReach(game: Game): Prop | null {
  const rider = findRider(game);
  if (!rider || rider.isEmpty || !game.ride?.isOverTheTop) return null;
  return distanceBetween(rider, game.player) < ATTIC.reach ? rider : null;
}

export function takeFromRider(game: Game, rider: Prop) {
  rider.isEmpty = true;
  game.events.push({ type: "riderLetsGo", x: rider.x, y: rider.y });
  takeItem(game, "fuse");
}
