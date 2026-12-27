/* What LEGALLY DISTINCT.exe remembers in this browser: the best run, the mouse speed, and how the last
   run was played and how it ended. */

import { FLOOR_COUNT } from "@/game/purge/config";
import { describeClosing, type ClosedTab } from "@/game/purge/closedTab";
import { NEXUS_FLOOR, WEAPON_ORDER } from "@/game/purge/config";
import { describeRun } from "@/game/purge/diary";
import {
  createYesterday,
  YESTERDAY_VERSION,
  type RecordedStep,
  type Yesterday,
} from "@/game/purge/recording";
import { rememberEnding } from "@/game/purge/lastEnding";
import { STORIES, type Story } from "@/game/purge/novella";
import type { Ending, Game, LastEnding } from "@/game/purge/types";

const BEST_RUN_KEY = "purge_best";
const MOUSE_SPEED_KEY = "purge_look";
const YESTERDAY_KEY = "purge_yesterday";
const INTRO_KEY = "purge_intro";
const OPENING_KEY = "purge_opening";
const ENDING_KEY = "purge_ending";
const FOUND_KEY = "purge_found";
const RUN_KEY = "purge_run";
const CLOSED_KEY = "purge_closed";
const DIARY_KEY = "purge_diary";
const ICE_KEY = "purge_ice";
const BUS_KEY = "purge_bus";
const ENDINGS: Ending[] = ["home", "stayed", "early", "alone", "unplugged"];
export const MOUSE_SPEED = { min: 0.3, max: 3, step: 0.1 };

export interface BestRun {
  floor: number;
  isGoingUp: boolean;
  won: boolean;
  seconds: number;
}

/* Reading and writing fail when the browser blocks storage. The game works without it. */
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Nothing is saved then. */
  }
}

function remove(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* Then it was never there. */
  }
}

/* The intro plays by itself only once. */
export function hasSeenIntro(): boolean {
  return read(INTRO_KEY) !== null;
}

export function rememberIntro() {
  write(INTRO_KEY, "yes");
}

/* The long one, before the first run. Also only once. */
export function hasSeenOpening(): boolean {
  return read(OPENING_KEY) !== null;
}

export function rememberOpening() {
  write(OPENING_KEY, "yes");
}

export function loadBestRun(): BestRun | null {
  try {
    const run = JSON.parse(read(BEST_RUN_KEY) ?? "null") as BestRun | null;
    return typeof run?.floor === "number" ? run : null;
  } catch {
    return null;
  }
}

/* How far that was: all the way down, and then back up again. */
const depthOf = ({ floor, isGoingUp, won }: BestRun): number => {
  if (won) return FLOOR_COUNT * 2 + 1;
  return isGoingUp ? FLOOR_COUNT * 2 - floor : floor;
};

/* Returns true if nobody has ever been further on this computer. */
export function saveIfBest(game: Game): boolean {
  const { floor, wayUp, status, ending, time } = game;
  /* Down there nobody gets any closer to home. */
  const won = status === "won" && ending !== "unplugged";
  const run: BestRun = { floor, isGoingUp: wayUp !== null, won, seconds: time };
  const best = loadBestRun();
  const isFurther = !best || depthOf(run) > depthOf(best);
  const isFaster = best !== null && run.won && best.won && run.seconds < best.seconds;
  if (game.dayOff || (!isFurther && !isFaster)) return false;
  write(BEST_RUN_KEY, JSON.stringify(run));
  return true;
}

/* How the last run ended. Null when it didn't end well. */
export function saveLastEnding(game: Game) {
  write(ENDING_KEY, JSON.stringify(rememberEnding(game)));
}

export function loadLastEnding(): LastEnding | null {
  try {
    const saved = JSON.parse(read(ENDING_KEY) ?? "null");
    if (!ENDINGS.includes(saved?.ending)) return null;
    const { ending, hadIntern, day, seed } = saved;
    const isSameDay = Number.isInteger(day) && Number.isInteger(seed);
    return { ending, hadIntern: hadIntern === true, ...(isSameDay && { day, seed }) };
  } catch {
    return null;
  }
}

/* ---------- the run between two floors ---------- */

export function saveRun(save: string) {
  write(RUN_KEY, save);
}

export const loadRun = () => read(RUN_KEY);

/* Whoever dies has to start again, and a new run takes the place of the old one. */
export function forgetRun() {
  remove(RUN_KEY);
  remove(CLOSED_KEY);
}

export function loadClosedTab(): ClosedTab | null {
  try {
    const closed = JSON.parse(read(CLOSED_KEY) ?? "null") as ClosedTab | null;
    return Number.isFinite(closed?.at) && Number.isFinite(closed?.times) ? closed : null;
  } catch {
    return null;
  }
}

/* Only matters when there is something to carry on with. */
export function saveClosedTab(game: Game) {
  if (loadRun() === null) return;
  write(CLOSED_KEY, JSON.stringify(describeClosing(game, loadClosedTab(), Date.now())));
}

/* ---------- whoever is still in the ICE ---------- */

export const isInTheIce = (): boolean => read(ICE_KEY) !== null;

export function rememberIce(isInside: boolean) {
  if (isInside) write(ICE_KEY, "yes");
  else remove(ICE_KEY);
}

/* ---------- the diary of the last run ---------- */

export function saveDiary(game: Game) {
  if (game.diary.length > 0) write(DIARY_KEY, describeRun(game));
}

export const loadDiary = (): string | null => read(DIARY_KEY);

/* ---------- the bus ---------- */

/* When it comes, like Date.now(). See busTimes.ts. */
export function loadBusTime(): number | null {
  const saved = Number(read(BUS_KEY) ?? NaN);
  return Number.isFinite(saved) ? saved : null;
}

export function saveBusTime(dueAt: number | null) {
  if (dueAt === null) remove(BUS_KEY);
  else write(BUS_KEY, String(dueAt));
}

/* ---------- all endings the player has found ---------- */

export function loadFoundEndings(): Story[] {
  try {
    const saved = JSON.parse(read(FOUND_KEY) ?? "[]");
    return STORIES.filter((ending) => Array.isArray(saved) && saved.includes(ending));
  } catch {
    return [];
  }
}

/* The night shift is the late shift and more. Whoever went home first can't get the late shift on its own
   any more, so it counts for both. */
export function rememberFound(ending: Story) {
  const found = new Set<Story>([...loadFoundEndings(), ending]);
  if (ending === "dayRoom") found.add("stayed");
  write(FOUND_KEY, JSON.stringify([...found]));
}

/* ---------- the last run ---------- */

/* Whole numbers take much less space: positions in hundredths of a tile, angles in hundredths. */
const PRECISION = 100;
const NUMBERS_PER_STEP = 5;

function packSteps(steps: RecordedStep[]): number[] {
  return steps.flatMap(({ x, y, z, angle, actions }) => [
    Math.round(x * PRECISION),
    Math.round(y * PRECISION),
    Math.round(z * PRECISION),
    Math.round(angle * PRECISION),
    actions,
  ]);
}

function unpackSteps(numbers: number[]): RecordedStep[] {
  const steps: RecordedStep[] = [];
  for (let index = 0; index + NUMBERS_PER_STEP <= numbers.length; index += NUMBERS_PER_STEP) {
    const [x, y, z, angle, actions] = numbers.slice(index, index + NUMBERS_PER_STEP);
    steps.push({
      x: x / PRECISION,
      y: y / PRECISION,
      z: z / PRECISION,
      angle: angle / PRECISION,
      actions,
    });
  }
  return steps;
}

/* Called when a run ends. The next run meets this one again. */
export function saveYesterday(game: Game) {
  const yesterday = createYesterday(game);
  const packed = yesterday && { ...yesterday, steps: packSteps(yesterday.steps) };
  write(YESTERDAY_KEY, JSON.stringify(packed));
}

export function loadYesterday(): Yesterday | null {
  try {
    const saved = JSON.parse(read(YESTERDAY_KEY) ?? "null");
    return isUsable(saved) ? { ...saved, steps: unpackSteps(saved.steps) } : null;
  } catch {
    return null;
  }
}

/* Anybody can change what's in their browser. A broken recording must not break the game. */
function isUsable(saved: Omit<Yesterday, "steps"> & { steps: number[] }): boolean {
  if (saved?.version !== YESTERDAY_VERSION || !Array.isArray(saved.steps)) return false;
  const hasFloor = Number.isInteger(saved.floor) && saved.floor >= 0 && saved.floor < NEXUS_FLOOR;
  const hasSteps = saved.steps.length >= NUMBERS_PER_STEP * 2;
  const hasKiller = saved.killer === null || typeof saved.killer === "string";
  const isAllNumbers = saved.steps.every(Number.isFinite) && Number.isFinite(saved.levelSeed);
  return hasFloor && hasSteps && hasKiller && isAllNumbers && WEAPON_ORDER.includes(saved.habits?.favouriteWeapon);
}

export function loadMouseSpeed(): number {
  const speed = Number(read(MOUSE_SPEED_KEY)) || 1;
  return Math.min(MOUSE_SPEED.max, Math.max(MOUSE_SPEED.min, speed));
}

export function saveMouseSpeed(speed: number) {
  write(MOUSE_SPEED_KEY, String(speed));
}
