/* The bus that comes after 412 real minutes: the sign, the stop, the ride, and what comes back of it later. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canKeepWord } from "./busMemories";
import { DOORS, HIS_SEAT, isOnSeat, SEATS, STOP_BUTTON } from "./busRide";
import { canGetIn, doorsOf, findBusStop } from "./busStop";
import { choicesNow } from "./busTalk";
import { BYE, DRY_CLOTHES, KEEPS_WORD, LAST_STOP, QUESTIONS, REMEMBERS, REMINDER, RIDE, SIGN } from "./busTexts";
import { isBusDue, minutesLeft, WAITING_TIME } from "./busTimes";
import { WAY_UP } from "./config";
import { HOME, stairwellOf } from "./flats";
import { enterFloor } from "./floors";
import { createGame, updateGame, NO_INPUT } from "./game";
import { distanceBetween } from "./geometry";
import { LAPTOP } from "./herRoom";
import { HOME as OWN_DOOR } from "./morning";
import { frontDoorOf } from "./panelki";
import { carryOn, placeInSave } from "./savedRun";
import { BUS_RIDE, BUS_STOP } from "./specialConfig";
import { enterSpecialFloor, goDown } from "./specialFloors";
import { FRAME, hold, press, THROUGH_THE_DOOR } from "./testRoom";
import type { Game, Point } from "./types";
import { Voice } from "./voice";

const MINUTE = 60_000;
const linesOf = ({ events }: Game) => events.flatMap((event) => (event.type === "memory" ? [event.line] : []));
const happened = ({ events }: Game, type: string) => events.some((event) => event.type === type);
const standAt = (game: Game, { x, y }: Point) => Object.assign(game.player, { x, y, speedX: 0, speedY: 0 });
const ASKED = RIDE.flatMap((step) => ("asks" in step ? [step.asks] : []));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-28T10:00:00"));
});
afterEach(() => vi.useRealTimers());

/* Nobody dies of cold in here, and nobody is hunted. */
function inTheSnow(dueAt: number | null = null): Game {
  const game = createGame(7, 1);
  game.busDueAt = dueAt;
  enterSpecialFloor(game, "snow");
  Object.assign(game, { robots: [], events: [] });
  game.snow!.bus.comesAt = Infinity;
  return game;
}

/* At the sign, and warm. */
function waitAtStop(game: Game, seconds: number, away = 1.5) {
  const stop = findBusStop(game)!;
  for (let time = 0; time < seconds; time += 0.5) {
    standAt(game, { x: stop.x - away, y: stop.y + 0.8 });
    Object.assign(game.snow!, { cold: 0 });
    game.robots = [];
    game.player.health = 100;
    hold(game, {}, 0.5);
  }
}

function rideFrom(seconds = 0): Game {
  const game = inTheSnow(0);
  waitAtStop(game, 4);
  standAt(game, { x: doorsOf(game.snow!.bus).x, y: doorsOf(game.snow!.bus).y - 0.6 });
  press(game, { use: true });
  hold(game, {}, THROUGH_THE_DOOR);
  expect(game.special).toBe("bus");
  hold(game, {}, seconds);
  return game;
}

/* answer: the number for every question, or null for silence. */
function rideToEnd(game: Game, answer: number | null) {
  for (let time = 0; time < 420 && game.busRide!.phase !== "arrived"; time += FRAME * 6) {
    const isAsked = game.busRide!.question !== null;
    updateGame(game, { ...NO_INPUT, ...(isAsked && answer !== null && { choice: answer }) }, FRAME);
    hold(game, {}, FRAME * 5);
  }
  expect(game.busRide!.phase).toBe("arrived");
  hold(game, {}, 9);
}

function getOffHere(game: Game) {
  if (isOnSeat(game)) press(game, { use: true });
  press(game, {});
  standAt(game, { x: DOORS.x - 0.4, y: DOORS.y });
  press(game, { use: true });
  hold(game, {}, THROUGH_THE_DOOR);
}

describe("the sign", () => {
  it("is right: 412 real minutes, however long the game is open", () => {
    const game = inTheSnow();
    waitAtStop(game, 4);
    expect(minutesLeft(game.busDueAt)).toBe(WAITING_TIME);
    const read = { type: "busSignRead", minutes: 412, isFirstTime: true } as const;
    expect(new Voice(() => 0).react(game, read)).toContain(SIGN.firstTime);
    const saved = game.events.find((event) => event.type === "busClockSet");
    expect(saved).toMatchObject({ dueAt: Date.now() + WAITING_TIME * MINUTE });

    vi.advanceTimersByTime(149 * MINUTE);
    expect(minutesLeft(game.busDueAt)).toBe(263);
    expect(isBusDue(game)).toBe(false);
    vi.advanceTimersByTime(263 * MINUTE);
    expect(minutesLeft(game.busDueAt)).toBe(0);
    expect(isBusDue(game)).toBe(true);
  });

  it("is read again by whoever comes back, and doesn't start from the beginning", () => {
    const dueAt = Date.now() + 9 * MINUTE;
    const game = inTheSnow(dueAt);
    waitAtStop(game, 4);
    expect(game.busDueAt).toBe(dueAt);
    const event = game.events.find(({ type }) => type === "busSignRead")!;
    expect(new Voice(() => 0).react(game, event)).toBe(`[you] ${SIGN.soon(9)}`);
  });
});

describe("the stop", () => {
  it("it walks up while somebody waits there, kneels, and opens its doors", () => {
    const game = inTheSnow(Date.now() + 30_000);
    waitAtStop(game, 5);
    expect(game.snow!.bus.isHere).toBe(false);
    vi.advanceTimersByTime(40_000);
    waitAtStop(game, 40);
    expect(happened(game, "busComes")).toBe(true);
    expect(game.snow!.bus.stop).toMatchObject({ phase: "waiting", kneels: 1 });
    expect(game.player.health).toBe(100);
  });

  it("whoever is late finds it on its knees, and nobody can walk through it", () => {
    const game = inTheSnow(Date.now() - 60 * MINUTE);
    hold(game, {}, 0.5);
    const { bus } = game.snow!;
    expect(bus.stop?.phase).toBe("waiting");
    standAt(game, bus);
    hold(game, {}, 0.1);
    expect(Math.abs(game.player.y - bus.y)).toBeGreaterThan(1.3);
  });

  it("whoever walks away from it has to wait another 412 minutes", () => {
    const game = inTheSnow(0);
    waitAtStop(game, 4);
    const stop = findBusStop(game)!;
    for (let time = 0; time < 60; time++) {
      standAt(game, { x: stop.x + BUS_STOP.givesUpAt + 4, y: stop.y });
      Object.assign(game.snow!, { cold: 0 });
      hold(game, {}, 1);
    }
    expect(happened(game, "busLeaves")).toBe(true);
    expect(game.snow!.bus.isHere).toBe(false);
    expect(minutesLeft(game.busDueAt)).toBe(WAITING_TIME);
  });

  it("nobody has to take it", () => {
    const game = inTheSnow(0);
    goDown(game);
    expect(game.special).toBe("panelki");
    expect(game.busAnswers).toBeNull();
  });

  it("whoever gets in and closes the tab is still on it afterwards", () => {
    const game = rideFrom();
    const saved = game.events.find((event) => event.type === "runSaved");
    const save = saved?.type === "runSaved" ? saved.save : null;
    expect(placeInSave(save)).toEqual({ floor: 1, special: "bus" });
    const again = carryOn(save!, null)!;
    expect(again.special).toBe("bus");
    rideToEnd(again, null);
    getOffHere(again);
    expect(again.special).toBe("panelki");
  });
});

describe("the ride", () => {
  it("goes on by itself for somebody who never says anything, and ends at their own front door", () => {
    const game = rideFrom();
    game.events = [];
    rideToEnd(game, null);
    const said = linesOf(game);
    for (const step of RIDE) if ("says" in step) expect(said).toContain(step.says);
    for (const id of ASKED) expect(said).toContain(QUESTIONS[id].silence[0]);
    expect(game.busAnswers).toMatchObject({ waited: null, somebody: null, hasPromised: false });
    getOffHere(game);
    expect(game.special).toBe("panelki");
    expect(game.takesBus).toBe(false);
    const door = frontDoorOf(game, stairwellOf(HOME));
    expect(distanceBetween(game.player, door)).toBeLessThan(BUS_RIDE.getsOffAt + 1);
    const lines: (string | null)[] = [];
    const voice = new Voice(() => 0);
    game.events = [];
    hold(game, {}, BUS_RIDE.seesHouseAfter + 1);
    for (const event of game.events) lines.push(voice.react(game, event));
    expect(lines).toContain(LAST_STOP);
    /* It's quiet otherwise. */
    expect(voice.react(game, { type: "specialFloorEntered", special: "panelki" })).toBeNull();
    for (let time = 0; time < 60; time++) {
      game.player.health = 100;
      hold(game, {}, 1);
    }
    expect(game.snow!.bus.isHere).toBe(false);
  });

  it.each([0, 1, 2])("every answer number %i gets a reply, and is remembered", (answer) => {
    const game = rideFrom();
    game.events = [];
    rideToEnd(game, answer);
    const said = linesOf(game);
    for (const id of ASKED) {
      const { says, reply } = QUESTIONS[id].answers[answer];
      expect(said).toContain(`[you] ${says}`);
      for (const line of reply) expect(said).toContain(line);
    }
    expect(game.busAnswers).toMatchObject({ waited: answer, somebody: answer, hasPromised: answer === 0 });
  });

  it("the player can sit at every window, say hi, and say bye", () => {
    const game = rideFrom(1);
    for (const seat of SEATS) {
      standAt(game, { x: 2, y: seat.y });
      press(game, { use: true });
      expect(isOnSeat(game)).toBe(true);
      press(game, {});
      press(game, { forward: 1 });
      press(game, {});
      expect(isOnSeat(game)).toBe(false);
    }
    standAt(game, { x: HIS_SEAT.x - 0.6, y: HIS_SEAT.y });
    game.player.angle = 0;
    press(game, { use: true });
    expect(game.busRide!.hasGreeted).toBe(true);
    rideToEnd(game, 1);
    expect(choicesNow(game)).toEqual([BYE.says]);
    updateGame(game, { ...NO_INPUT, choice: 0 }, FRAME);
    hold(game, {}, 5);
    expect(linesOf(game)).toContain(BYE.reply);
    expect(choicesNow(game)).toEqual([]);
  });

  it("the red button is for whoever is in a hurry", () => {
    const game = rideFrom(8);
    standAt(game, { x: STOP_BUTTON.x - 0.3, y: STOP_BUTTON.y });
    press(game, { use: true });
    hold(game, {}, 12);
    expect(game.busRide!.phase).toBe("arrived");
    getOffHere(game);
    expect(game.special).toBe("panelki");
  });

  it("nobody ever says whose voice it is", () => {
    const texts = JSON.stringify([RIDE, QUESTIONS, BYE, SIGN, KEEPS_WORD]);
    expect(texts).not.toMatch(/ISW|chan|mainframe/i);
  });
});

describe("what comes back", () => {
  const afterRide = (answer: number): Game => {
    const game = createGame(3, 2);
    const promise = { hasPromised: true, hasTold: false, telling: null };
    game.busAnswers = { waited: answer, somebody: answer, remembered: [], ...promise };
    return game;
  };

  it.each([0, 1, 2])("ISW-Chan knows about answer %i, once on every floor", (answer) => {
    const game = afterRide(answer);
    const expected = [DRY_CLOTHES, REMEMBERS.waited[answer], REMEMBERS.somebody[answer]];
    expected.forEach((line, index) => {
      if (index > 0) enterFloor(game, 2 + index);
      Object.assign(game, { robots: [], events: [], iceArrivesAt: Infinity });
      for (let time = 0; time < 40; time++) {
        game.player.health = 100;
        game.robots = [];
        hold(game, {}, 1);
      }
      expect(linesOf(game).filter((said) => said === line)).toHaveLength(1);
    });
  });

  it("the promise can be kept in her room", () => {
    const game = afterRide(0);
    game.wayUp = { startedAt: 0, dog: null, hasBadge: false };
    enterSpecialFloor(game, "herRoom");
    hold(game, {}, 1);
    game.events = [];
    standAt(game, { x: LAPTOP.x, y: LAPTOP.y + 0.8 });
    expect(canKeepWord(game)).toBe(true);
    press(game, { use: true });
    hold(game, {}, 40);
    expect(linesOf(game).slice(0, KEEPS_WORD.lines.length)).toEqual(KEEPS_WORD.lines);
    expect(game.events.some((event) => event.type === "achievement" && event.id === "keptWord")).toBe(true);
    expect(canKeepWord(game)).toBe(false);
  });

  it("or in the morning at the stop, where somebody reminds the player", () => {
    const game = afterRide(0);
    game.wayUp = { startedAt: 0, dog: null, hasBadge: false };
    enterSpecialFloor(game, "morning");
    const stop = findBusStop(game)!;
    for (let time = 0; time < 30 && !linesOf(game).includes(REMINDER); time++) {
      standAt(game, { x: stop.x - 3, y: stop.y });
      hold(game, {}, 1);
    }
    expect(linesOf(game)).toContain(REMINDER);
    standAt(game, { x: stop.x - 1.4, y: stop.y + 0.6 });
    press(game, { use: true });
    hold(game, {}, 40);
    expect(linesOf(game)).toContain(KEEPS_WORD.lines.at(-1));
    /* And she still has the rest of her own story. */
    standAt(game, { x: OWN_DOOR.x - 4, y: OWN_DOOR.y });
    hold(game, {}, 60);
    expect(game.morning!.told).toBe(game.morning!.lines.length);
  });

  it("whoever hasn't promised anything isn't asked about it", () => {
    const game = afterRide(1);
    game.busAnswers!.hasPromised = false;
    game.wayUp = { startedAt: -WAY_UP.stairsOpenAfter, dog: null, hasBadge: false };
    enterSpecialFloor(game, "morning");
    const stop = findBusStop(game)!;
    standAt(game, { x: stop.x - 1.4, y: stop.y + 0.6 });
    hold(game, {}, 8);
    expect(canKeepWord(game)).toBe(false);
    expect(canGetIn(game)).toBe(false);
    expect(linesOf(game)).not.toContain(REMINDER);
  });
});
