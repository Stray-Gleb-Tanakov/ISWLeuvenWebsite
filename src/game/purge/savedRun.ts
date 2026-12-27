/* The run is saved every time the player leaves a floor: everything that comes along to the next one, and the
   floors behind them, because they have to walk back up through those. The next floor itself isn't in it.
   Whoever carries on later simply arrives there again. */

import { FLOOR_COUNT, SPECIAL_FLOORS } from "./config";
import { createGame } from "./game";
import { createRandom } from "./geometry";
import type { Yesterday } from "./recording";
import { goToNextPlace } from "./specialFloors";
import type { Game, SpecialFloor } from "./types";
import { updateOldSave } from "./oldSaves";
import { climbOn } from "./wayUp";

/* Change this number when an old save can't be used any more. */
const SAVE_VERSION = 1;

/* The floor the player is on their way to. */
export interface Place {
  floor: number;
  special: SpecialFloor | null;
}

/* These belong to the floor the player leaves, or are kept somewhere else. */
const STAYS_BEHIND: (keyof Game)[] = [
  "random",
  "level",
  "robots",
  "shots",
  "items",
  "wrecks",
  "lockers",
  "cameras",
  "vents",
  "cables",
  "fans",
  "terminals",
  "openTerminal",
  "phones",
  "props",
  "events",
  "stepsToPlayer",
  "seenTiles",
  "yesterday",
  "stuckLift",
  "shaft",
  "snow",
  "panelki",
  "heap",
  "vault",
  "morning",
  "passage",
  "dressing",
  "hiding",
  "grab",
  "wrapped",
  "stuckToIce",
  "ride",
];

/* ---------- where to ---------- */

function nextPlaceDown({ floor, special }: Game): Place {
  const specials = SPECIAL_FLOORS[floor] ?? [];
  const next = specials[special ? specials.indexOf(special) + 1 : 0];
  return next ? { floor, special: next } : { floor: floor + 1, special: null };
}

function nextPlaceUp({ floor, special }: Game): Place {
  if (floor === FLOOR_COUNT - 1 && !special) return { floor, special: "meeting" };
  if (floor === 0) return { floor, special: "morning" };
  return { floor: floor - 1, special: null };
}

/* ---------- packing ---------- */

/* Called right before the player leaves. Emits an event with the save in it. */
export function saveRun(game: Game) {
  const next = game.wayUp ? nextPlaceUp(game) : nextPlaceDown(game);
  game.events.push({ type: "runSaved", save: packRun(game, next) });
}

export function packRun(game: Game, next: Place): string {
  const isKept = ([key]: [string, unknown]) => !STAYS_BEHIND.includes(key as keyof Game);
  const state = Object.fromEntries(Object.entries(game).filter(isKept)) as unknown as Game;
  /* Nobody goes back to the floors they have already climbed out of. */
  const isAhead = (floor: number) => !game.wayUp || floor < game.floor;
  state.memories = game.memories.map((memory, floor) => (isAhead(floor) ? memory : null));
  if (game.intern) state.intern = { ...game.intern, fetching: null };
  return JSON.stringify({ version: SAVE_VERSION, next, state }, packValue);
}

/* Levels are long lists in which the same value comes back all the time: "2.4*45 0*3" is much shorter. */
function packList(values: Iterable<number | string>): string {
  const groups: { value: number | string; count: number }[] = [];
  for (const value of values) {
    const last = groups[groups.length - 1];
    if (last?.value === value) last.count++;
    else groups.push({ value, count: 1 });
  }
  return groups.map(({ value, count }) => (count > 1 ? `${value}*${count}` : value)).join(" ");
}

function unpackList(text: string): string[] {
  return text.split(" ").flatMap((group) => {
    const [value, count = "1"] = group.split("*");
    return Array<string>(Number(count)).fill(value);
  });
}

const LONG_LIST = 200;
const roundOff = (value: number) => Math.round(value * 1000) / 1000;

/* JSON doesn't know these kinds of values. */
function packValue(_key: string, value: unknown): unknown {
  if (value instanceof Float32Array) return { $numbers: packList([...value].map(roundOff)) };
  if (value instanceof Set) return { $set: [...value] };
  if (typeof value === "number" && !Number.isFinite(value)) return { $endless: value > 0 ? 1 : -1 };
  const isLongList = Array.isArray(value) && value.length > LONG_LIST && typeof value[0] === "string";
  return isLongList ? { $words: packList(value as string[]) } : value;
}

interface Packed {
  $numbers?: string;
  $words?: string;
  $set?: unknown[];
  $endless?: number;
}

function unpackValue(_key: string, value: unknown): unknown {
  if (typeof value !== "object" || value === null) return value;
  const { $numbers, $words, $set, $endless } = value as Packed;
  if ($numbers !== undefined) return Float32Array.from(unpackList($numbers), Number);
  if ($words !== undefined) return unpackList($words);
  if ($set !== undefined) return new Set($set);
  if ($endless !== undefined) return $endless * Infinity;
  return value;
}

/* ---------- carrying on ---------- */

/* Where a save leads to. Null if it can't be used: anybody can change what's in their browser. */
export function placeInSave(save: string | null): Place | null {
  try {
    const { version, next } = JSON.parse(save ?? "null") ?? {};
    const isFloor = Number.isInteger(next?.floor) && next.floor >= 0 && next.floor <= FLOOR_COUNT;
    return version === SAVE_VERSION && isFloor ? next : null;
  } catch {
    return null;
  }
}

/* Null if it's broken. */
export function carryOn(save: string, yesterday: Yesterday | null): Game | null {
  if (!placeInSave(save)) return null;
  try {
    const { state } = JSON.parse(save, unpackValue) as { state: Game };
    if (!Number.isFinite(state.seed) || !(state.player.health > 0)) return null;
    const game = createGame(state.seed);
    updateOldSave(state);
    const player = { ...game.player, ...state.player };
    Object.assign(game, state, {
      player,
      yesterday: state.isNewHere ? null : yesterday,
      random: createRandom(state.seed + Math.floor(state.time * 60)),
      events: [],
    });
    if (game.wayUp) climbOn(game);
    else goToNextPlace(game);
    return game;
  } catch {
    return null;
  }
}
