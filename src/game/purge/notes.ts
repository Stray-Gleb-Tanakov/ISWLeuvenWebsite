/* The robots take notes. They count what the player does on a floor, and before the next one they have a
   meeting about it. What they do with it is in lessons.ts. A habit that the player drops gets crossed
   out again. */

import { NOTES } from "./config";
import {
  angleDifference,
  angleTo,
  distanceBetween,
  hasLineOfSight,
  normalizeAngle,
  wallBeside,
} from "./geometry";
import { floorAt, isSolid, surfaceAt } from "./level";
import { eyesOf } from "./player";
import type { Game, GameEvent, Point, Prop } from "./types";

export type LessonId = "blade" | "sneak" | "guns" | "dash" | "jump" | "hook" | "light" | "doors";

/* What the player did, in numbers. Old habits fade with every floor. */
export type Habits = Record<LessonId, number>;

export interface Notes {
  habits: Habits;
  dashesLeft: number;
  dashesRight: number;
  /* From the most important lesson to the least. */
  learned: LessonId[];
  /* What they knew on the last floor, and don't believe any more. */
  crossedOut: LessonId[];
  /* What is on the whiteboard of this floor. */
  board: string[];
  /* What ISW-Chan reads out loud, until she has. */
  toRead: string | null;
}

const NO_HABITS: Habits = {
  blade: 0,
  sneak: 0,
  guns: 0,
  dash: 0,
  jump: 0,
  hook: 0,
  light: 0,
  doors: 0,
};

export function createNotes(): Notes {
  return {
    habits: { ...NO_HABITS },
    dashesLeft: 0,
    dashesRight: 0,
    learned: [],
    crossedOut: [],
    board: [],
    toRead: null,
  };
}

export const hasLearned = (game: Game, lesson: LessonId) => game.notes.learned.includes(lesson);

/* ---------- watching ---------- */

/* Called every step with what just happened. */
export function watchPlayer(game: Game, newEvents: GameEvent[], seconds: number) {
  if (game.special !== null) return;
  const { habits } = game.notes;
  if (game.player.torchOn) habits.light += seconds;
  for (const event of newEvents) {
    if (event.type === "swing") habits.blade++;
    if (event.type === "shoot") habits.guns++;
    if (event.type === "jump") habits.jump++;
    if (event.type === "hookAttaches" || event.type === "hookYanks") habits.hook++;
    if (event.type === "dash") countDash(game);
  }
}

function countDash({ notes, player }: Game) {
  notes.habits.dash++;
  const side = normalizeAngle(Math.atan2(player.dashY, player.dashX) - player.angle);
  const isSideways = Math.abs(side) > 0.6 && Math.abs(side) < 2.6;
  if (!isSideways) return;
  if (side < 0) notes.dashesLeft++;
  else notes.dashesRight++;
}

/* Kills that say something about how the player works. */
export function noteKill({ notes }: Game, method: string) {
  if (method === "backstab") notes.habits.sneak++;
  if (method === "door") notes.habits.doors++;
}

/* ---------- the meeting ---------- */

interface Lesson {
  /* Done this often on one floor, it's a habit. */
  enough: number;
  describe: (game: Game) => string;
  plan: string;
  /* How ISW-Chan calls it. */
  short: string;
}

const count = (value: number) => Math.round(value);

const LESSONS: Record<LessonId, Lesson> = {
  blade: {
    enough: 45,
    describe: ({ notes }) => `swings first, thinks later. ${count(notes.habits.blade)} swings`,
    plan: "step back after the first one",
    short: "swinging",
  },
  sneak: {
    enough: 4,
    describe: ({ notes }) => `stabbed ${count(notes.habits.sneak)} of us in the back`,
    plan: "look behind you. often",
    short: "sneaking",
  },
  guns: {
    enough: 40,
    describe: ({ notes }) => `points at us and makes holes. ${count(notes.habits.guns)} shots`,
    plan: "don't stand where it points",
    short: "shooting",
  },
  dash: { enough: 25, describe: describeDashes, plan: "aim where it will be", short: "dashing" },
  jump: {
    enough: 25,
    describe: ({ notes }) => `jumps. ${count(notes.habits.jump)} times. nobody knows why`,
    plan: "shoot when it lands",
    short: "jumping",
  },
  hook: {
    enough: 8,
    describe: ({ notes }) => `flies on a network cable. ${count(notes.habits.hook)} times`,
    plan: "cut the cable",
    short: "cable",
  },
  light: {
    enough: 150,
    describe: ({ notes }) => `afraid of the dark. ${count(notes.habits.light)} seconds of flashlight`,
    plan: "go for the light",
    short: "flashlight",
  },
  doors: {
    enough: 2,
    describe: ({ notes }) => `drops doors on us. ${count(notes.habits.doors)} times`,
    plan: "wait for the door",
    short: "door",
  },
};
const ALL_LESSONS = Object.keys(LESSONS) as LessonId[];

function describeDashes({ notes }: Game): string {
  const { dashesLeft, dashesRight } = notes;
  const total = dashesLeft + dashesRight;
  const mostly = Math.max(dashesLeft, dashesRight);
  const hasSide = total >= 6 && mostly / total > 0.6;
  if (!hasSide) return `never walks. ${count(notes.habits.dash)} dashes`;
  const side = dashesRight > dashesLeft ? "right" : "left";
  return `dashes to the ${side}. ${count(mostly)} of ${count(total)} times`;
}

/* Between two floors. They learn one thing per floor, up to three at the same time. */
export function holdMeeting(game: Game) {
  const { notes } = game;
  const importance = (lesson: LessonId) => notes.habits[lesson] / LESSONS[lesson].enough;
  const known = notes.learned;
  notes.learned = ALL_LESSONS.filter((lesson) => importance(lesson) >= 1)
    .sort((first, second) => importance(second) - importance(first))
    .slice(0, Math.min(game.floor, NOTES.mostLessons));
  notes.crossedOut = known.filter((lesson) => importance(lesson) < 1);
  notes.board = writeBoard(game);
  notes.toRead = notes.learned.length > 0 ? readAloud(game, known) : null;

  for (const lesson of ALL_LESSONS) notes.habits[lesson] *= NOTES.keepsPerFloor;
  notes.dashesLeft *= NOTES.keepsPerFloor;
  notes.dashesRight *= NOTES.keepsPerFloor;
}

const CLOSING_LINES = [
  "any questions? (none. nobody here has a mouth)",
  "next meeting: when it's dead",
  "who took the marker? this is not funny",
  "please clean up your own oil",
];

function writeBoard(game: Game): string[] {
  const { learned, crossedOut } = game.notes;
  if (learned.length === 0 && crossedOut.length === 0) return [];
  const lines = learned.map((lesson) => {
    const { describe, plan } = LESSONS[lesson];
    return `- ${describe(game)}. PLAN: ${plan}`;
  });
  const oldLines = crossedOut.map((lesson) => `- (crossed out: the ${LESSONS[lesson].short} thing)`);
  const closing = CLOSING_LINES[game.floor % CLOSING_LINES.length];
  return ["ABOUT THE INTRUDER", ...lines, ...oldLines, closing];
}

/* Something new if there is anything new. */
function readAloud(game: Game, known: LessonId[]): string {
  const { learned, crossedOut } = game.notes;
  const news = learned.find((lesson) => !known.includes(lesson)) ?? learned[0];
  const { describe, plan } = LESSONS[news];
  const quote = `they had a meeting about you. '${describe(game)}. PLAN: ${plan}.'`;
  if (crossedOut.length === 0) return `${quote} they underlined it.`;
  return `${quote} the ${LESSONS[crossedOut[0]].short} thing is crossed out. you stopped. they noticed.`;
}

/* ISW-Chan waits until the player has looked around. */
export function updateNotes(game: Game) {
  const { notes } = game;
  if (!notes.toRead || game.special !== null) return;
  if (game.time - game.floorStartedAt < NOTES.readAfter) return;
  game.events.push({ type: "notesRead", line: notes.toRead });
  notes.toRead = null;
}

/* ---------- the whiteboard ---------- */

const CHAIR_PLACES = [
  { distance: 1.5, turn: 0.75 },
  { distance: 2.3, turn: 0.5 },
  { distance: 1.4, turn: -0.8 },
];

/* Close to where the player comes in, with the chairs still around it. Nobody sat right in front. */
export function placeWhiteboard(game: Game) {
  if (game.notes.board.length === 0) return;
  const place = findPlaceForBoard(game);
  if (!place) return;
  game.props.push({ kind: "whiteboard", ...place });
  const towardsPlayer = angleTo(place, game.player);
  for (const { distance, turn } of CHAIR_PLACES) {
    const x = place.x + Math.cos(towardsPlayer + turn) * distance;
    const y = place.y + Math.sin(towardsPlayer + turn) * distance;
    const isFree = !isSolid(game.level, x, y) && surfaceAt(game.level, x, y) === "ground";
    if (isFree) game.props.push({ kind: "chair", x, y });
  }
}

function findPlaceForBoard(game: Game): Point | null {
  const { level, player } = game;
  const places: Point[] = [];
  for (let y = Math.floor(player.y - 6); y <= player.y + 6; y++) {
    for (let x = Math.floor(player.x - 6); x <= player.x + 6; x++) {
      const place = { x: x + 0.5, y: y + 0.5 };
      const distance = distanceBetween(place, player);
      if (isSolid(level, x, y) || surfaceAt(level, x, y) !== "ground") continue;
      if (distance < 3 || distance > 6 || !wallBeside(level, place)) continue;
      const middle = { ...place, z: floorAt(level, x, y) + 0.7 };
      if (hasLineOfSight(level, eyesOf(player), middle)) places.push(place);
    }
  }
  if (places.length === 0) return null;
  return places[Math.floor(game.random() * places.length)];
}

/* What the player can read right now. */
export function boardInView({ props, player, notes }: Game): string[] | null {
  const isReadable = (prop: Prop) => {
    const isClose = distanceBetween(prop, player) < NOTES.readingDistance;
    const angle = angleDifference(angleTo(player, prop), player.angle);
    return prop.kind === "whiteboard" && isClose && angle < 0.5;
  };
  return props.some(isReadable) && notes.board.length > 0 ? notes.board : null;
}
