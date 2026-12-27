/* The first part of the opening: floor 1 on an ordinary afternoon in 2019. The lamps are on, the robots do what they
   were made for, and somebody has left a cake next to a laptop. Then it gets late. */

import { createGame } from "./game";
import { angleTo } from "./geometry";
import { createLevel, tileIndex, type Level } from "./level";
import { buildOffice, OFFICE_SIZE } from "./officePlan";
import { clockAt, EYES_OPEN_AT, LAMPS_GO_OUT_AT, officeAt, PLUG_AT } from "./openingTimes";
import { createRobot } from "./spawn";
import { clearWallBehindClock, createOldBuilding, layPipes } from "./ruins";
import { clearStage } from "./stage";
import type { Game, Point, Prop, Robot, RobotKind } from "./types";

const CEILING = 2.4;
const MIDDLE = 4.5;
const LAST_TABLE: Point = { x: 26.5, y: MIDDLE };

const DAYLIGHT = 0.95;
const NIGHT = 0.02;
/* The screen of the last laptop lights up its own corner. */
const SCREEN_LIGHT = 0.62;
const SCREEN_RANGE = 3.4;
/* One row of lamps is for this many tiles. */
const LAMP_ROW = 5.6;
const GOES_OUT_IN = 0.16;
const WARMTH_RANGE = 34;

interface Worker {
  kind: RobotKind;
  /* The row of lamps it works under. It stops when they go out. */
  lamps: number;
  placeAt: (time: number) => Point & { z?: number };
  /* The Day Shift: which way it looks, and how fast it walks, in tiles per second. Without that it works at a
     wall. */
  facing?: number;
  walks?: number;
}

/* On a normal day they are quite nice. */
const WORKERS: Worker[] = [
  { kind: "sweeper", lamps: 1, placeAt: (time) => ({ x: 8.6, y: MIDDLE + Math.sin(time * 1.1) * 1.4 }) },
  { kind: "drone", lamps: 2, placeAt: (time) => ({ x: 17.5 - time * 1.2, y: 3.2, z: 1.25 }) },
  { kind: "dayshift", lamps: 1, facing: -Math.PI / 2, placeAt: () => ({ x: 6.2, y: 2.6 }) },
  { kind: "dayshift", lamps: 2, facing: Math.PI / 2, placeAt: () => ({ x: 15.4, y: 5.9 }) },
  {
    kind: "dayshift",
    lamps: 3,
    facing: Math.PI,
    walks: 0.55,
    placeAt: (time) => ({ x: 21.5 - time * 0.55, y: 5.4 }),
  },
  { kind: "printer", lamps: 1, placeAt: () => ({ x: 11.6, y: 3.1 }) },
  { kind: "courier", lamps: 3, placeAt: (time) => ({ x: 20.6, y: 3.6 + Math.sin(time * 0.8) * 0.7 }) },
];

/* What stands there when the lamps have been off for a while. The last one is very close. */
const IN_THE_DARK: { kind: RobotKind; place: Point }[] = [
  { kind: "dayshift", place: { x: 27.3, y: 2.4 } },
  { kind: "sweeper", place: { x: 26.9, y: 6.5 } },
  { kind: "drone", place: { x: 27, y: 3.7 } },
  { kind: "courier", place: { x: 26.3, y: 5.6 } },
  { kind: "dayshift", place: { x: 25.35, y: 4.62 } },
];

export interface Office {
  game: Game;
  workers: Robot[];
  watchers: Robot[];
  props: Prop[];
}

export function createOffice(): Office {
  const game = createGame(1);
  const { level, props } = furnish();
  clearStage(game, level);
  /* Nobody has a weapon here. */
  game.special = "quiet";
  Object.assign(game.player, { x: 2, y: MIDDLE, z: 0, angle: 0, pitch: 0 });
  const workers = WORKERS.map(({ kind, placeAt }) => createRobot(game, kind, placeAt(0), "patrol"));
  const watchers = IN_THE_DARK.map(({ kind, place }) => createRobot(game, kind, place, "hunting"));
  /* So their lamps are as bright as just before they jump. */
  for (const watcher of watchers) watcher.windup = 1;
  for (const robot of [...workers, ...watchers]) robot.isOverclocked = false;
  /* So everybody wears the same clothes every time. */
  [...workers, ...watchers].forEach((robot, index) => Object.assign(robot, { look: index }));
  for (const watcher of watchers) watcher.facing = angleTo(watcher, { x: 23.5, y: MIDDLE });
  return { game, workers, watchers, props };
}

/* The same room as on the first floor, but nothing has happened to it yet. */
function furnish(): { level: Level; props: Prop[] } {
  const level = createLevel(OFFICE_SIZE.width + 2, OFFICE_SIZE.height + 2);
  level.ceilings.fill(CEILING);
  level.old = createOldBuilding(level, 0);
  level.old.signs.push({ kind: "exit", x: 4, y: 0, openX: 4, openY: 1 });
  layPipes(level, { x: 1, y: 1, width: OFFICE_SIZE.width });
  const props = buildOffice(level, 0, 0, null);
  clearWallBehindClock(level.old, props);
  return { level, props };
}

/* How warm the light is at this depth in the picture, from 0 to 1. Only the big lamps are warm. */
export function warmthAt(office: Office, depth: number, time: number): number {
  return lampLightAt(office.game.player.x + depth, time) * Math.max(0, 1 - depth / WARMTH_RANGE);
}

/* Returns how dark the whole picture is. */
export function updateOffice(office: Office, time: number, isCalm: boolean): number {
  const { game, workers, watchers, props } = office;
  const { x, darkness } = officeAt(time, isCalm);
  game.time = time;
  game.player.x = x;
  const isPowerOn = time < PLUG_AT;
  /* Not even the lamps on the racks. */
  game.story.isDark = !isPowerOn;
  updateLight(game.level, time);
  if (!isPowerOn) {
    game.props = [];
    game.robots = watchers.filter((_, index) => time >= EYES_OPEN_AT[index]);
    return game.robots.length === 0 ? 1 : 0;
  }
  const clock = props.find(({ kind }) => kind === "clock")!;
  clock.text = clockAt(time);
  game.props = props;
  WORKERS.forEach(({ lamps, placeAt, facing, walks }, index) => {
    const stopsAt = LAMPS_GO_OUT_AT[lamps];
    const { x: robotX, y, z = 0 } = placeAt(Math.min(time, stopsAt));
    const isWorking = time < stopsAt;
    const awareness = isWorking ? "patrol" : "asleep";
    Object.assign(workers[index], { x: robotX, y, z, age: time, awareness });
    if (facing === undefined) return;
    const work = walks ? { restTime: 0, patrolGoal: LAST_TABLE, walked: time * walks } : { restTime: Infinity };
    Object.assign(workers[index], { facing, ...work });
  });
  game.robots = workers;
  return darkness;
}

function updateLight(level: Level, time: number) {
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      level.light[tileIndex(level, x, y)] = lightAt({ x: x + 0.5, y: y + 0.5 }, time);
    }
  }
}

function lightAt({ x, y }: Point, time: number): number {
  if (time >= PLUG_AT) return 0;
  const fromScreen = 1 - Math.hypot(x - LAST_TABLE.x, y - LAST_TABLE.y) / SCREEN_RANGE;
  return Math.max(NIGHT, DAYLIGHT * lampLightAt(x, time), SCREEN_LIGHT * fromScreen);
}

/* From 1 to 0 as soon as the lamps above this place go out. */
function lampLightAt(x: number, time: number): number {
  const row = Math.max(0, Math.min(LAMPS_GO_OUT_AT.length - 1, Math.floor((x - 1) / LAMP_ROW)));
  const sinceOut = time - LAMPS_GO_OUT_AT[row];
  return Math.max(0, Math.min(1, 1 - sinceOut / GOES_OUT_IN));
}
