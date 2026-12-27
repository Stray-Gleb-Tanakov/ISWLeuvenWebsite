/* The first floor has two wings, and power for one of them. The lever is in the switch room, somewhere in the
   middle. Each wing has a fuse box that only opens when there is power. In the light the Day Shift goes back to
   work, with their faces to the walls. In the dark they walk around. */

import { makeNoise } from "./awareness";
import { LOUDNESS, PLAYER, WINGS } from "./config";
import { canReach, countStepsTo, distanceBetween, stepsAt } from "./geometry";
import { isSolid, surfaceAt, tileIndex, type Level } from "./level";
import { takeItem } from "./player";
import type { TileArea } from "./voidRooms";
import type { Game, Point, Prop, Robot, Wing } from "./types";
import { closestTo, hangOnWall, isFreeSpot, isOnCabinet, wallSpots, type WallSpot } from "./wallSpots";

export const wingAt = (level: Level, { x }: Point): Wing => (x < level.width / 2 ? "A" : "B");

/* ---------- where everything is ---------- */

/* Hangs up the lever, and one fuse box in each wing. */
export function wireUp(game: Game, sealedRoom: TileArea | null, office: TileArea) {
  const { level, props, player, random } = game;
  const steps = countStepsTo(level, player);
  const isInside = ({ left, top, right, bottom }: TileArea, { x, y }: Point) => {
    return x >= left && x < right && y >= top && y < bottom;
  };
  const isPossible = (spot: WallSpot) => {
    if (stepsAt(level, steps, spot) < 0 || (sealedRoom && isInside(sealedRoom, spot))) return false;
    return isFreeSpot(game, spot, WINGS.elbowRoom);
  };
  const everywhere = wallSpots(level).filter(isPossible);
  const spots = everywhere.filter((spot) => !isInside(office, spot));
  const fromMiddle = ({ x }: Point) => Math.abs(x - level.width / 2);
  const cost = (spot: WallSpot) => {
    const onCabinet = isOnCabinet(level, spot) ? WINGS.dislikesCabinets : 0;
    return fromMiddle(spot) + stepsAt(level, steps, spot) * 0.35 + onCabinet;
  };
  const [place] = [...spots].sort((first, second) => cost(first) - cost(second));
  if (!place) return;
  const lever = hangOnWall("lever", place, WINGS.toWall);
  props.push(lever);
  putSignAbove(level, "switchRoom", place);

  const fromLever = countStepsTo(level, place);
  for (const wing of ["A", "B"] as const) {
    const inWing = spots.filter((spot) => {
      const isElsewhere = distanceBetween(spot, place) > WINGS.elbowRoom * 2;
      return wingAt(level, spot) === wing && isElsewhere && fromMiddle(spot) > WINGS.fromMiddle;
    });
    const farAway = inWing.filter((spot) => {
      const distance = stepsAt(level, fromLever, spot);
      return distance > WINGS.nearest && distance < WINGS.furthest;
    });
    /* When the rest of the wing is a hole, it's in the office, at the other end from the start. */
    const inOffice = everywhere.filter((spot) => {
      return wingAt(level, spot) === wing && stepsAt(level, steps, spot) > WINGS.nearest;
    });
    const choice = [farAway, inWing, inOffice].find((places) => places.length > 0) ?? [];
    const spot = choice[Math.floor(random() * choice.length)];
    if (spot) props.push({ ...hangOnWall("fuseBox", spot, WINGS.toWall), wing });
  }
  game.fusesNeeded = props.filter(({ kind }) => kind === "fuseBox").length;
  game.wiring = { wing: null, thrownAt: -Infinity, from: { x: lever.x, y: lever.y }, base: level.light.slice() };
}

export function putSignAbove(level: Level, kind: "switchRoom" | "window", { x, y, wall }: WallSpot) {
  if (!level.old) return;
  const [openX, openY] = [Math.floor(x), Math.floor(y)];
  level.old.frost[tileIndex(level, openX, openY)] = 0;
  level.old.signs = level.old.signs.filter((sign) => sign.openX !== openX || sign.openY !== openY);
  level.old.signs.push({ kind, x: openX + wall.x, y: openY + wall.y, openX, openY });
}

/* ---------- the lever ---------- */

export function leverInReach({ props, player, wiring }: Pick<Game, "props" | "player" | "wiring">): Prop | null {
  if (!wiring) return null;
  return props.find((prop) => prop.kind === "lever" && canReach(player, prop, PLAYER.useReach)) ?? null;
}

export const nextWing = ({ wiring }: Pick<Game, "wiring">): Wing => (wiring?.wing === "A" ? "B" : "A");

export function throwLever(game: Game) {
  const wiring = game.wiring!;
  wiring.wing = nextWing(game);
  wiring.thrownAt = game.time;
  game.events.push({ type: "leverThrown", wing: wiring.wing, ...wiring.from });
  makeNoise(game, wiring.from, LOUDNESS.locker);
}

export const hasPower = ({ wiring, level }: Pick<Game, "wiring" | "level">, point: Point): boolean => {
  return wiring !== null && wiring.wing === wingAt(level, point);
};

/* ---------- the lamps ---------- */

/* Every few tiles there is one, and some of them don't work any more. */
function lampLightAt(x: number, y: number): number {
  const { apart, reach, light, between } = WINGS.lamps;
  const lampX = Math.round((x - 1) / apart) * apart + 1;
  const lampY = Math.round((y - 2) / apart) * apart + 2;
  const isBroken = (lampX * 7 + lampY * 13) % 5 === 0;
  const share = Math.max(0, 1 - Math.hypot(x - lampX, y - lampY) / reach);
  return between + (isBroken ? 0 : light * share);
}

/* They come on one after the other, from the switch room outwards. Called every step. */
export function updateWiring(game: Game, seconds: number) {
  const { wiring, level, time } = game;
  if (!wiring || time - wiring.thrownAt > WINGS.lampsTake) return;
  const before = (time - seconds - wiring.thrownAt) * WINGS.lampsPerSecond;
  const now = (time - wiring.thrownAt) * WINGS.lampsPerSecond;
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      const distance = Math.hypot(x + 0.5 - wiring.from.x, y + 0.5 - wiring.from.y);
      if (distance < before || distance >= now || isSolid(level, x, y)) continue;
      const index = tileIndex(level, x, y);
      const isOn = wingAt(level, { x: x + 0.5, y }) === wiring.wing && surfaceAt(level, x, y) !== "void";
      level.light[index] = isOn ? Math.max(wiring.base[index], lampLightAt(x, y)) : wiring.base[index];
    }
  }
  const row = (distance: number) => Math.floor(distance / WINGS.lamps.apart);
  if (row(now) !== row(before)) game.events.push({ type: "lampsComeOn", distance: now });
}

/* ---------- the fuse boxes ---------- */

export function fuseBoxInReach({ props, player }: Pick<Game, "props" | "player">): Prop | null {
  const isInReach = (prop: Prop) => prop.kind === "fuseBox" && !prop.isEmpty && canReach(player, prop, PLAYER.useReach);
  return props.find(isInReach) ?? null;
}

export function takeFromBox(game: Game, box: Prop) {
  if (!hasPower(game, box)) return;
  box.isEmpty = true;
  takeItem(game, "fuse");
}

/* The next thing to do on this floor, for the arrow on the screen. */
export function wingGoal(game: Game): { text: string; place: Point } | null {
  const { wiring, props } = game;
  if (!wiring || game.liftPowered) return null;
  const lever = props.find(({ kind }) => kind === "lever")!;
  const boxes = props.filter(({ kind, isEmpty }) => kind === "fuseBox" && !isEmpty);
  const open = boxes.find((box) => box.wing === wiring.wing);
  if (open) return { text: `wing ${open.wing}, fuse box`, place: open };
  return boxes.length > 0 ? { text: "switch room", place: lever } : null;
}

/* ---------- the Day Shift ---------- */

/* Called every step for everybody who hasn't noticed the player. */
export function minePlace(game: Game, robot: Robot) {
  if (!game.wiring || game.wiring.wing === null) return;
  const isAtWall = robot.restTime === Infinity;
  if (!hasPower(game, robot)) {
    if (isAtWall) robot.restTime = (robot.look % 4) * 0.8;
    return;
  }
  if (isAtWall || robot.patrolGoal !== null) return;
  const near = wallSpots(game.level).filter((spot) => distanceBetween(spot, robot) < WINGS.walksToWall);
  const spot = closestTo(robot, near);
  if (!spot) return;
  if (distanceBetween(spot, robot) > WINGS.isAtWall) {
    robot.patrolGoal = { x: spot.x, y: spot.y };
    robot.restTime = 0;
    return;
  }
  robot.facing = Math.atan2(spot.wall.y, spot.wall.x);
  robot.restTime = Infinity;
}
