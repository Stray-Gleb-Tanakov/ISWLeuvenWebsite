/* What the player has said on the bus comes back later. ISW-Chan knows it, and she has no idea why. And whoever has
   promised to tell what the last stop is called can keep their word: in her room, or in the morning at the stop. */

import { findBusStop } from "./busStop";
import { DRY_CLOTHES, KEEPS_WORD, REMEMBERS, REMINDER } from "./busTexts";
import { distanceBetween } from "./geometry";
import { LAPTOP } from "./herRoom";
import { isSitting } from "./herRoomRest";
import { secondsToRead } from "./quietFloor";
import type { BusAnswers, Game } from "./types";

/* After she has said hello on a floor. */
const REMEMBERS_AFTER = 16;
const REMINDS_WITHIN = 7;
const REACH = 1.9;
/* The numbers of the floors, counted from 0. */
const AFTER_THE_SNOW = 2;

function memoryOn(floor: number, { waited, somebody }: BusAnswers): string | null {
  if (floor === AFTER_THE_SNOW) return DRY_CLOTHES;
  if (floor === AFTER_THE_SNOW + 1 && waited !== null) return REMEMBERS.waited[waited];
  if (floor === AFTER_THE_SNOW + 2 && somebody !== null) return REMEMBERS.somebody[somebody];
  return null;
}

/* Called every step. */
export function rememberBus(game: Game) {
  const { busAnswers: answers, special, wayUp, floor, time, floorStartedAt } = game;
  if (!answers) return;
  if (answers.telling) {
    keepTelling(game, answers);
    return;
  }
  if (special === "morning") remindOfPromise(game, answers);
  const isTime = special === null && !wayUp && time > floorStartedAt + REMEMBERS_AFTER;
  if (!isTime || answers.remembered.includes(floor)) return;
  answers.remembered.push(floor);
  const line = memoryOn(floor, answers);
  if (line) game.events.push({ type: "memory", line });
}

/* ---------- the promise ---------- */

const MORNING = -1;

function remindOfPromise(game: Game, answers: BusAnswers) {
  if (!answers.hasPromised || answers.hasTold || answers.remembered.includes(MORNING)) return;
  const stop = findBusStop(game);
  const isReading = game.time < game.morning!.nextLineAt;
  if (!stop || isReading || distanceBetween(stop, game.player) > REMINDS_WITHIN) return;
  answers.remembered.push(MORNING);
  game.morning!.nextLineAt = game.time + secondsToRead(REMINDER);
  game.events.push({ type: "memory", line: REMINDER });
}

export function canKeepWord(game: Game): boolean {
  const { busAnswers, player, special, herRoom, morning } = game;
  if (!busAnswers?.hasPromised || busAnswers.hasTold) return false;
  if (herRoom) {
    const isFree = herRoom.plug === "in" && herRoom.heldFor === 0 && !isSitting(game);
    return isFree && distanceBetween(player, LAPTOP) < REACH - 0.6;
  }
  const stop = special === "morning" && !morning?.choice ? findBusStop(game) : null;
  return stop !== null && distanceBetween(player, stop) < REACH;
}

export function keepWord(game: Game) {
  const answers = game.busAnswers!;
  answers.hasTold = true;
  answers.telling = { told: 0, nextAt: game.time };
  /* Whatever else she was going to say has to wait. */
  const until = game.time + KEEPS_WORD.lines.reduce((sum, line) => sum + secondsToRead(line), 1);
  if (game.herRoom) game.herRoom.nextLineAt = until;
  if (game.morning) game.morning.nextLineAt = until;
}

function keepTelling(game: Game, answers: BusAnswers) {
  const telling = answers.telling!;
  if (game.time < telling.nextAt) return;
  const line = KEEPS_WORD.lines[telling.told];
  if (line === undefined) {
    answers.telling = null;
    game.events.push({ type: "achievement", id: "keptWord" });
    return;
  }
  telling.told++;
  telling.nextAt = game.time + secondsToRead(line);
  game.events.push({ type: "memory", line });
}
