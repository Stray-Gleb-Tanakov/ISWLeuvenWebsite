/* Line 2 at the stop in the snow. When its time has come it walks up, gets down on its knees, and opens the
   doors. It waits for as long as nobody has seen it. Whoever goes away from it again has to wait another 412
   minutes. */

import { FRONT_ANGLES } from "./blocks";
import { walkBus } from "./bus";
import { isBusDue, minutesLeft, startBusClock, stopBusClock } from "./busTimes";
import { HOME, NEXT_HOME } from "./flats";
import { distanceBetween } from "./geometry";
import { floorAt, type Level } from "./level";
import { leaveThrough } from "./passage";
import { BUS_RIDE, BUS_STOP } from "./specialConfig";
import { lightUp } from "./snowLevel";
import type { Bus, BusAtStop, Game, Point } from "./types";

/* It stands in front of the stop and looks to the west, so its doors are on the side where people wait. */
const LOOKS_WEST = Math.PI;
export const parkingPlace = ({ x, y }: Point): Point => ({ x, y: y + BUS_STOP.inFront });

/* From its middle: how far ahead the doors are, and half its size. */
const DOORS_AHEAD = 2.6;
const HALF_LENGTH = 4.1;
const HALF_WIDTH = 1.35;

export const findBusStop = ({ props }: Pick<Game, "props">): Point | null => {
  return props.find(({ kind }) => kind === "busStop") ?? null;
};

/* ---------- the sign ---------- */

/* Nobody reads it again and again while they stand there. */
function readSign(game: Game, stop: Point) {
  const { snow, player, time } = game;
  const distance = distanceBetween(player, stop);
  const sign = (snow!.sign ??= { isRead: false });
  if (distance > BUS_STOP.forgetsSignFrom) sign.isRead = false;
  if (sign.isRead || distance > BUS_STOP.readsSignFrom || time - game.floorStartedAt < 2) return;
  sign.isRead = true;
  if (snow!.bus.stop) return;
  const isFirstTime = game.busDueAt === null;
  if (isFirstTime) startBusClock(game);
  game.events.push({ type: "busSignRead", minutes: minutesLeft(game.busDueAt), isFirstTime });
}

/* ---------- coming and going ---------- */

export function updateBusStop(game: Game, seconds: number) {
  const stop = findBusStop(game);
  const { bus } = game.snow!;
  if (!stop) return;
  readSign(game, stop);
  if (bus.stop) updateBusAtStop(game, bus, bus.stop, seconds);
  /* The one that only passes by goes on first. */
  else if (!bus.isHere && isBusDue(game)) comeToStop(game, bus, parkingPlace(stop));
}

function comeToStop(game: Game, bus: Bus, place: Point) {
  const isEarly = game.time - game.floorStartedAt < BUS_STOP.isThereUntil;
  const distance = isEarly ? 0 : BUS_STOP.comesFrom;
  Object.assign(bus, {
    x: place.x + distance,
    y: place.y,
    angle: LOOKS_WEST,
    isHere: true,
    distanceLeft: distance,
    stop: { phase: "arriving", time: 0, kneels: isEarly ? 1 : 0, wasSeen: false },
  });
  if (!isEarly) game.events.push({ type: "busComes" });
}

function startPhase(stop: BusAtStop, phase: BusAtStop["phase"]) {
  Object.assign(stop, { phase, time: 0 });
}

function updateBusAtStop(game: Game, bus: Bus, stop: BusAtStop, seconds: number) {
  stop.time += seconds;
  const distance = distanceBetween(bus, game.player);
  switch (stop.phase) {
    case "arriving":
      walkBus(game, bus, seconds);
      if (bus.distanceLeft > 0) return;
      startPhase(stop, "kneeling");
      game.events.push({ type: "busKneels", isGettingUp: false, x: bus.x, y: bus.y });
      return;
    case "kneeling":
      stop.kneels = Math.min(1, stop.kneels + seconds / BUS_STOP.kneelTime);
      if (stop.kneels < 1) return;
      startPhase(stop, "waiting");
      switchLight(game.level, doorsOf(bus), true);
      game.events.push({ type: "busDoors", isShutting: false });
      return;
    case "waiting":
      if (distance < BUS_STOP.seenFrom && !stop.wasSeen) {
        stop.wasSeen = true;
        game.events.push({ type: "busWaits" });
      }
      if (stop.wasSeen && distance > BUS_STOP.givesUpAt) leaveWithoutPlayer(game, bus, stop);
      return;
    case "leaving":
      walkAway(game, bus, stop, seconds);
  }
}

function leaveWithoutPlayer(game: Game, bus: Bus, stop: BusAtStop) {
  switchLight(game.level, doorsOf(bus), false);
  startBusClock(game);
  bus.distanceLeft = BUS_STOP.goesUntil;
  startPhase(stop, "leaving");
  game.events.push({ type: "busDoors", isShutting: true }, { type: "busLeaves" });
  game.events.push({ type: "busKneels", isGettingUp: true, x: bus.x, y: bus.y });
}

/* Up on its legs first, and then off into the storm. */
function walkAway(game: Game, bus: Bus, stop: BusAtStop, seconds: number) {
  if (stop.kneels > 0) {
    stop.kneels = Math.max(0, stop.kneels - seconds / BUS_STOP.kneelTime);
    return;
  }
  walkBus(game, bus, seconds);
  if (bus.distanceLeft > 0) return;
  Object.assign(bus, { isHere: false, stop: null, comesAt: game.time + BUS_STOP.goesUntil });
}

/* How bright it was before the doors opened. */
const darkness = new WeakMap<Level, Float32Array>();

function switchLight(level: Level, doors: Point, isOn: boolean) {
  if (isOn) {
    darkness.set(level, level.light.slice());
    lightUp(level, doors, BUS_STOP.light, BUS_STOP.lightRange);
    return;
  }
  const before = darkness.get(level);
  if (before) level.light.set(before);
}

/* ---------- the doors ---------- */

/* On its right side. */
export function doorsOf({ x, y, angle }: Bus): Point {
  return {
    x: x + Math.cos(angle) * DOORS_AHEAD - Math.sin(angle) * HALF_WIDTH,
    y: y + Math.sin(angle) * DOORS_AHEAD + Math.cos(angle) * HALF_WIDTH,
  };
}

export function canGetIn(game: Game): boolean {
  const bus = game.special === "snow" ? game.snow?.bus : undefined;
  if (bus?.stop?.phase !== "waiting") return false;
  return distanceBetween(doorsOf(bus), game.player) < BUS_STOP.doorReach;
}

export function getIn(game: Game) {
  game.takesBus = true;
  const promise = { hasPromised: false, hasTold: false, telling: null };
  game.busAnswers = { waited: null, somebody: null, remembered: [], ...promise };
  stopBusClock(game);
  game.events.push({ type: "achievement", id: "waited" });
  leaveThrough(game, "dark");
}

/* Nobody walks through a bus that's sitting on the ground. */
export function keepOutOfBus({ snow, player }: Game) {
  const bus = snow?.bus;
  if (!bus?.isHere || !bus.stop || bus.stop.kneels < 0.5) return;
  const [cos, sin] = [Math.cos(bus.angle), Math.sin(bus.angle)];
  const [x, y] = [player.x - bus.x, player.y - bus.y];
  const ahead = x * cos + y * sin;
  const right = y * cos - x * sin;
  const [length, width] = [HALF_LENGTH + BUS_STOP.elbows, HALF_WIDTH + BUS_STOP.elbows];
  if (Math.abs(ahead) >= length || Math.abs(right) >= width) return;
  const isAtEnd = length - Math.abs(ahead) < width - Math.abs(right);
  const along = isAtEnd ? Math.sign(ahead || 1) * length : ahead;
  const beside = isAtEnd ? right : Math.sign(right || 1) * width;
  player.x = bus.x + along * cos - beside * sin;
  player.y = bus.y + along * sin + beside * cos;
}

/* ---------- the last stop ---------- */

/* In front of the player's own house, with the bus behind them. */
export function getOffAtHome(game: Game) {
  const { houses } = game.panelki!;
  const { house, entrance } = game.isNewHere ? NEXT_HOME : HOME;
  const { front, entrances } = houses[house];
  const door = entrances[entrance];
  const away = FRONT_ANGLES[front];
  const at = (distance: number): Point => {
    return { x: door.x + Math.cos(away) * distance, y: door.y + Math.sin(away) * distance };
  };
  const place = at(BUS_RIDE.getsOffAt);
  const z = floorAt(game.level, place.x, place.y);
  Object.assign(game.player, place, { z, angle: away + Math.PI, pitch: 0 });
  game.lastSafePlace = { ...place, z };
  game.takesBus = false;
  Object.assign(game.snow!.bus, at(BUS_RIDE.getsOffAt + 3.4), {
    angle: away - Math.PI / 2,
    isHere: true,
    distanceLeft: BUS_STOP.goesUntil,
    stop: { phase: "leaving", time: 0, kneels: 1, wasSeen: true },
  });
}

/* In the courtyard nothing else moves it. */
export function updateLeavingBus(game: Game, seconds: number) {
  const { bus } = game.snow!;
  if (!bus.stop || bus.stop.phase !== "leaving") return;
  const before = bus.stop.time;
  bus.stop.time += seconds;
  const isNow = (moment: number) => bus.stop!.time >= moment && before < moment;
  if (isNow(BUS_RIDE.seesHouseAfter)) game.events.push({ type: "busAtHome" });
  /* It takes a moment before it goes. */
  if (bus.stop.time < BUS_RIDE.waitsAtHome) return;
  if (isNow(BUS_RIDE.waitsAtHome)) game.events.push({ type: "busKneels", isGettingUp: true, x: bus.x, y: bus.y });
  walkAway(game, bus, bus.stop, seconds);
}
