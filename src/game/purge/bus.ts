/* Line 2. In the snow the buses walk. It passes by every now and then, far above the player, on its way
   to somewhere else. It doesn't attack anybody, but it doesn't look where it puts its feet either. */

import { damagePlayer } from "./damage";
import { angleDifference, angleTo, distanceBetween } from "./geometry";
import type { Bus, Game, Point } from "./types";
import { BUS } from "./specialConfig";

/* How far away it starts, seen from the point where it passes the player. */
const START_DISTANCE = 58;

export function createBus(time: number): Bus {
  return {
    x: 0,
    y: 0,
    isHere: false,
    angle: 0,
    walked: 0,
    distanceLeft: 0,
    comesAt: time + BUS.firstPass,
    isNoticed: false,
  };
}

export function updateBus(game: Game, seconds: number) {
  const { bus } = game.snow!;
  /* This time it stops here, see busStop.ts. */
  if (bus.stop) return;
  if (!bus.isHere) {
    if (game.time > bus.comesAt) startRoute(game, bus);
    return;
  }
  walkBus(game, bus, seconds);
  if (bus.distanceLeft <= 0) {
    bus.isHere = false;
    bus.comesAt = game.time + BUS.pause;
  }
}

/* A straight road that passes the player on the side they are looking at. */
function startRoute(game: Game, bus: Bus) {
  const { player, random } = game;
  const middle = {
    x: player.x + Math.cos(player.angle) * BUS.beside,
    y: player.y + Math.sin(player.angle) * BUS.beside,
  };
  const side = random() < 0.5 ? 1 : -1;
  const angle = player.angle + side * (Math.PI / 2 + (random() - 0.5) * 0.4);
  Object.assign(bus, {
    x: middle.x - Math.cos(angle) * START_DISTANCE,
    y: middle.y - Math.sin(angle) * START_DISTANCE,
    isHere: true,
    angle,
    walked: 0,
    distanceLeft: START_DISTANCE * 2,
  });
}

/* One moment further on its way. */
export function walkBus(game: Game, bus: Bus, seconds: number) {
  const stepsBefore = Math.floor(bus.walked / BUS.stride);
  const distance = BUS.speed * seconds;
  bus.walked += distance;
  bus.distanceLeft -= distance;
  bus.x += Math.cos(bus.angle) * distance;
  bus.y += Math.sin(bus.angle) * distance;
  if (Math.floor(bus.walked / BUS.stride) !== stepsBefore) putFootDown(game, bus);

  const isInView = angleDifference(angleTo(game.player, bus), game.player.angle) < 0.7;
  if (bus.isNoticed || !isInView || distanceBetween(bus, game.player) > 40) return;
  bus.isNoticed = true;
  game.events.push({ type: "busSeen" });
}

/* Left, right, left, right. Its feet are far apart. */
const HALF_WIDTH = 1.4;

function putFootDown(game: Game, bus: Bus) {
  const isLeft = Math.floor(bus.walked / BUS.stride) % 2 === 0;
  const side = isLeft ? HALF_WIDTH : -HALF_WIDTH;
  const foot: Point = {
    x: bus.x - Math.sin(bus.angle) * side,
    y: bus.y + Math.cos(bus.angle) * side,
  };
  game.events.push({ type: "busSteps", ...foot });
  /* Nobody who has waited for it gets hurt. */
  if (bus.stop || distanceBetween(foot, game.player) > BUS.footReach) return;
  damagePlayer(game, BUS.damage, foot, "the bus. it was on time");
}
