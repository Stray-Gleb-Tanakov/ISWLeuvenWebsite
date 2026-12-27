/* The plan of the helpdesk. It's the only floor that is always built the same: a waiting room in the middle, a
   counter that somebody has to climb over, and behind it everything the people in front of it have been waiting
   for. */

import { HELPDESK } from "./helpdeskConfig";
import { createLevel, setTile, tileIndex, type Level, type Obstacle } from "./level";
import type { GeneratedLevel } from "./levelGenerator";
import type { HelpdeskTheme, Room } from "./rooms";
import { createOldBuilding, layPipes, shineOn } from "./ruins";
import type { Point } from "./types";

const COLUMNS = 45;
const ROWS = 33;

interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

const ROOMS: (Area & { theme: HelpdeskTheme })[] = [
  { theme: "lobby", x: 2, y: 13, width: 7, height: 7 },
  { theme: "waitingRoom", x: 11, y: 12, width: 12, height: 9 },
  { theme: "backOffice", x: 24, y: 13, width: 4, height: 7 },
  { theme: "callCentre", x: 13, y: 2, width: 15, height: 8 },
  { theme: "ticketArchive", x: 12, y: 23, width: 16, height: 8 },
  { theme: "servers", x: 34, y: 12, width: 9, height: 9 },
];

/* All of them are at least two tiles wide. */
const HALLWAYS: Area[] = [
  { x: 9, y: 15, width: 2, height: 3 },
  { x: 28, y: 15, width: 1, height: 3 },
  { x: 29, y: 4, width: 2, height: 25 },
  { x: 28, y: 5, width: 1, height: 2 },
  { x: 28, y: 26, width: 1, height: 2 },
  { x: 31, y: 15, width: 3, height: 2 },
  { x: 31, y: 7, width: 8, height: 2 },
  { x: 37, y: 9, width: 2, height: 3 },
  { x: 31, y: 24, width: 8, height: 2 },
  { x: 37, y: 21, width: 2, height: 3 },
];

export const WAITING_ROOM = { left: 11, right: 23, top: 12, bottom: 21, middle: 16.5 };
export const DESK = { x: 23, from: 13, to: 20, windowFrom: 15, windowTo: 18 };
/* On both sides of the window. */
export const IN_FRONT: Point = { x: 22.5, y: 16.5 };
export const BEHIND: Point = { x: 24.5, y: 16.5 };
export const NEXT_BUTTON: Point = { x: 24.04, y: 14.5 };

function open(level: Level, { x, y, width, height }: Area) {
  for (let row = y; row < y + height; row++) {
    for (let column = x; column < x + width; column++) setTile(level, column, row, ".");
  }
}

export function generateHelpdesk(): GeneratedLevel {
  const level = createLevel(COLUMNS, ROWS);
  level.ceilings.fill(HELPDESK.ceiling);
  for (const area of [...ROOMS, ...HALLWAYS]) open(level, area);
  buildDesk(level);
  buildShelves(level);
  level.old = { ...createOldBuilding(level, 0.8), paint: "plum" };
  const rooms = ROOMS.map((area): Room => ({ ...area, base: 0, openings: new Set(), isIsland: false }));
  for (const room of rooms) layPipes(level, room);
  lightUp(level);
  return {
    level,
    start: { x: 3.5, y: 14.5 },
    /* The next lift is right beside the one the player comes from. It only needs three fuses. */
    exit: { x: 2, y: 18 },
    treasures: [],
    fans: [],
    sealedRoom: null,
    rooms,
    props: [],
  };
}

/* Only the window in the middle is open, and nobody gets through it without climbing. */
function buildDesk(level: Level) {
  for (let y = DESK.windowFrom; y < DESK.windowTo; y++) {
    setTile(level, DESK.x, y, ".");
    const index = tileIndex(level, DESK.x, y);
    level.surfaces[index] = "table";
    level.floors[index] = HELPDESK.deskHeight;
    level.ceilings[index] = HELPDESK.deskCeiling;
  }
  const [from, to] = [IN_FRONT, BEHIND].map(({ x, y }) => tileIndex(level, x, y));
  level.links = [
    { from, to, forRobots: false },
    { from: to, to: from, forRobots: false },
  ];
}

/* Tickets, from 1 to 411. Everybody who has ever been helped is in here. It's not full. */
function buildShelves(level: Level) {
  for (const x of [15, 18, 21, 24]) {
    for (let y = 25; y < 29; y++) {
      setTile(level, x, y, "#");
      level.surfaces[tileIndex(level, x, y)] = "cabinet";
    }
  }
  for (const x of [36, 40]) {
    for (let y = 14; y < 19; y++) {
      setTile(level, x, y, "#");
      level.surfaces[tileIndex(level, x, y)] = "servers";
    }
  }
}

/* So that nobody plans a route through a bench. The benches themselves are in helpdesk.ts. */
export function coverTiles(level: Level, { left, right, top, bottom }: Obstacle) {
  for (let y = Math.floor(top + 0.35); y <= Math.floor(bottom - 0.35); y++) {
    for (let x = Math.floor(left + 0.1); x <= Math.floor(right - 0.1); x++) {
      level.surfaces[tileIndex(level, x, y)] = "furniture";
    }
  }
}

/* The lamps over the chairs haven't been on since 2019. */
export function lightWaitingRoom(level: Level, light: number) {
  const { left, right, top, bottom } = WAITING_ROOM;
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const index = tileIndex(level, x, y);
      level.light[index] = Math.max(level.light[index], light);
    }
  }
}

function lightUp(level: Level) {
  level.light.fill(0.05);
  shineOn(level, { x: 5, y: 15 }, { light: 0.3, range: 4 });
  shineOn(level, { x: 21.3, y: 16.5 }, { light: 0.62, range: 4.6 });
  shineOn(level, { x: 25.8, y: 16.5 }, { light: 0.75, range: 3.6 });
  shineOn(level, { x: 14.5, y: 17.5 }, { light: 0.2, range: 3.4 });
  shineOn(level, { x: 20, y: 5.5 }, { light: 0.26, range: 5 });
  shineOn(level, { x: 38, y: 16 }, { light: 0.24, range: 4.5 });
}
