/* What is behind the open doors in the lift shaft. These are the real floors, each in a game of its own that nobody
   plays, with a few robots where the camera comes past. */

import { NEXUS_FLOOR } from "./config";
import { liftOf } from "./draught";
import { Effects } from "./effects";
import { createGame } from "./game";
import { castRay } from "./geometry";
import { floorAt, isSolid } from "./level";
import { doorBottom, type Timeline } from "./openingTimes";
import { createRobot } from "./spawn";
import { enterSpecialFloor } from "./specialFloors";
import type { Flat, Game, Point, Robot, RobotKind } from "./types";

/* Always the same floors, so everything stands where it should. In this courtyard there are many lights around one
   front door. */
const SEED = 2019;
const COURTYARD_SEED = 1987;

export interface OpeningPlace {
  game: Game;
  effects: Effects;
  /* Where the doorway stands on that floor, and the way people walk out of it. */
  door: Point & { angle: number; floor: number };
  /* The size of the doorway. */
  width: number;
  height: number;
  /* Its height in the shaft. */
  bottom: number;
  /* Painted next to the door. Null for places that aren't on any plan. */
  number: number | null;
  /* How much light falls out of it into the shaft, from 0 to 1. */
  glow: number;
}

type Stage = Pick<OpeningPlace, "game" | "number" | "glow"> & {
  door: Point & { angle: number };
  size?: Pick<OpeningPlace, "width" | "height">;
};

const DOORWAY = { width: 2.3, height: 2.1 };

export function createPlaces(isCalm: boolean): OpeningPlace[] {
  const stages = [secondFloor(), courtyard(), thirdFloor(), fourthFloor(), archive(), bottom()];
  return stages.map(({ size = DOORWAY, door, ...stage }, index) => {
    const effects = new Effects(isCalm);
    /* Nobody is there with a flashlight. */
    effects.torch = 0;
    const floor = floorAt(stage.game.level, door.x, door.y);
    return { ...stage, ...size, effects, bottom: doorBottom(index), door: { ...door, floor } };
  });
}

/* ---------- setting them up ---------- */

function emptyFloor(floor: number): Game {
  const game = createGame(SEED, floor);
  Object.assign(game, { robots: [], items: [], cables: [], events: [] });
  return game;
}

const LOOKS_AT = [-0.5, -0.25, 0, 0.25, 0.5];
const FAR_ENOUGH = 8;

/* The way with the most room in front of somebody who steps out of the lift. */
function wayInto({ level }: Game, from: Point): number {
  const eyes = { ...from, z: floorAt(level, from.x, from.y) + 0.6 };
  const roomAhead = (angle: number) => {
    const distances = LOOKS_AT.map((offset) => castRay(level, eyes, angle + offset, 0).distance);
    return distances.reduce((total, distance) => total + Math.min(FAR_ENOUGH, distance), 0);
  };
  const angles = Array.from({ length: 24 }, (_, index) => (index / 24) * Math.PI * 2);
  return angles.reduce((best, angle) => (roomAhead(angle) > roomAhead(best) ? angle : best));
}

const ahead = ({ x, y, angle }: Point & { angle: number }, distance: number, beside: number): Point => ({
  x: x + Math.cos(angle) * distance - Math.sin(angle) * beside,
  y: y + Math.sin(angle) * distance + Math.cos(angle) * beside,
});

function stand(game: Game, kind: RobotKind, place: Point, changes: Partial<Robot> = {}) {
  if (isSolid(game.level, place.x, place.y)) return;
  const robot = createRobot(game, kind, place, "asleep");
  Object.assign(robot, { isOverclocked: false, ...changes });
  game.robots.push(robot);
}

/* There is something white on the floor, and something is looking at it. */
function secondFloor(): Stage {
  const game = emptyFloor(1);
  game.level.light.fill(0.8);
  const lift = liftOf(game);
  const door = { ...lift, angle: wayInto(game, lift) };
  stand(game, "sweeper", ahead(door, 1.6, -0.5), { awareness: "patrol" });
  stand(game, "walker", ahead(door, 2.9, 0.6), { awareness: "hunting" });
  return { game, door, number: 2, glow: 0.45 };
}

/* The only place with people in it. */
function courtyard(): Stage {
  const game = createGame(COURTYARD_SEED, 1);
  enterSpecialFloor(game, "panelki");
  Object.assign(game, { robots: [], events: [] });
  const { houses, flats } = game.panelki!;
  const lightsAround = (house: number, entrance: number) => {
    const isClose = (flat: Flat) => flat.house === house && flat.entrance === entrance && flat.storey < 5;
    return flats.filter((flat) => flat.isLit && isClose(flat)).length;
  };
  const [brightest] = houses
    .filter(({ front }) => front === "south")
    .flatMap(({ number, entrances }) => {
      return entrances.map((place, entrance) => ({ ...place, lights: lightsAround(number, entrance) }));
    })
    .sort((first, second) => second.lights - first.lights);
  const door = { x: brightest.x, y: brightest.y + 10, angle: -Math.PI / 2 };
  Object.assign(game.snow!.snowman, ahead(door, 2.2, 0.7), { isPlaced: true });
  return { game, door, number: null, glow: 0.7 };
}

/* It can't see anybody. It only listens. */
function thirdFloor(): Stage {
  const game = emptyFloor(2);
  game.level.light.fill(0.75);
  const lift = liftOf(game);
  const door = { ...lift, angle: wayInto(game, lift) };
  stand(game, "dialup", ahead(door, 1.3, 0.2), { awareness: "patrol" });
  return { game, door, number: 3, glow: 0.45 };
}

/* He's waiting for the lift. */
function fourthFloor(): Stage {
  const game = emptyFloor(3);
  game.level.light.fill(0.75);
  const lift = liftOf(game);
  const door = { ...lift, angle: wayInto(game, lift) };
  /* He looks at whoever comes out. */
  Object.assign(game.player, { x: lift.x, y: lift.y });
  game.props = [
    { kind: "nightShift", ...ahead(door, 0.5, 0) },
    { kind: "mug", ...ahead(door, 0.45, 0.19), above: 0.33 },
  ];
  return { game, door, number: 4, glow: 0.45 };
}

/* Everything that anybody has ever broken. */
function archive(): Stage {
  const game = createGame(SEED, 4);
  game.broken = { sweeper: 160, drone: 120, walker: 60, printer: 40, courier: 30 };
  enterSpecialFloor(game, "archive");
  Object.assign(game, { items: [], events: [] });
  game.level.light.fill(0.5);
  const heap = game.robots.find(({ kind }) => kind === "heap")!;
  game.robots = [heap];
  game.heap!.phase = "crawling";
  return { game, door: { x: heap.x - 2.9, y: heap.y, angle: 0 }, number: null, glow: 0.35 };
}

/* Bigger than he really is. When he jumps, the lamp in the shaft shines in his face. */
const SLEEPER = { size: 1.25, distance: 2.2, jumpsTo: 0.25 };
const ALMOST_DARK = 0.015;
const IN_HIS_FACE = 0.7;

function bottom(): Stage {
  const game = createGame(SEED, NEXUS_FLOOR);
  Object.assign(game, { robots: [], items: [], events: [] });
  game.level.light.fill(ALMOST_DARK);
  const door = { x: 13.5, y: 15.5, angle: -Math.PI / 2 };
  const facing = door.angle + Math.PI;
  stand(game, "nexus", ahead(door, SLEEPER.distance, 0), { size: SLEEPER.size, action: "down", facing });
  return { game, door, number: null, glow: 0, size: { width: 2.7, height: 2.3 } };
}

/* ---------- while the camera is there ---------- */

export function updatePlace(place: OpeningPlace, time: number, timeline: Timeline) {
  const { game } = place;
  const seconds = Math.max(0, time - game.time);
  game.time = time;
  for (const robot of game.robots) robot.age = time;
  if (game.snow) {
    game.snow.wind.strength = 0.32;
    game.snow.wind.driftX += seconds * 2.2;
  }
  const sleeper = game.robots.find(({ kind }) => kind === "nexus");
  if (sleeper) wakeUp(sleeper, place, time, timeline);
}

/* The lamps on his collar go on, and he lifts his head. He waits for a moment, and then he's here. */
function wakeUp(sleeper: Robot, { door, game }: OpeningPlace, time: number, timeline: Timeline) {
  const { eyesOpenAt, jumpsAt, risesAt, isCalm } = timeline;
  if (time < eyesOpenAt) return;
  Object.assign(sleeper, { awareness: "hunting", action: "listen" });
  if (time < jumpsAt) return;
  sleeper.windup = 1;
  sleeper.action = "charge";
  if (isCalm) return;
  const share = Math.min(1, (time - jumpsAt) / (risesAt - jumpsAt));
  const distance = SLEEPER.distance + (SLEEPER.jumpsTo - SLEEPER.distance) * share * share;
  Object.assign(sleeper, ahead(door, distance, 0));
  game.level.light.fill(ALMOST_DARK + (IN_HIS_FACE - ALMOST_DARK) * share);
}
