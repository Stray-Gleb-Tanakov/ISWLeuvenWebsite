/* The race through the floors, between two days of the late shift. */

import { describe, expect, it } from "vitest";
import { AnotherDay } from "./anotherDay";
import { TAKES } from "./anotherDayTakes";
import { NO_INPUT, updateGame } from "./game";
import { FRAME } from "./testRoom";
import { ROWS, COLUMNS, Screen, unpackColor } from "./screen";
import type { GameEvent } from "./types";

/* What has to happen in every take, or it isn't worth showing. */
const HAPPENS: GameEvent["type"][] = [
  "dayShiftFalls",
  "lunchJams",
  "footstep",
  "tornOffIce",
  "robotKilled",
  "callerRises",
  "playerHurt",
  "footstep",
];
const FALL = 2;
/* How long a take is on the screen the first time. */
const FIRST_TIME = 1.25;

describe("every floor", () => {
  it.each(TAKES.map(({ floor }, index) => [floor, index] as const))("has its moment: %s", (_, index) => {
    const { game, act, warmUp } = TAKES[index].create();
    const seen = new Set<string>();
    const { fallen = 0 } = game.shaft ?? {};
    for (let time = -warmUp; time < FIRST_TIME; time += FRAME) {
      updateGame(game, { ...NO_INPUT, ...act(time) }, FRAME);
      if (time > 0) game.events.forEach(({ type }) => seen.add(type));
      game.events = [];
    }
    expect(game.status).toBe("playing");
    if (index === FALL) expect(game.shaft!.fallen - fallen).toBeGreaterThan(10);
    else expect([...seen]).toContain(HAPPENS[index]);
  });
});

describe("the film", () => {
  /* Plays one round, and returns what every floor looked like. */
  function play(film: AnotherDay, screen: Screen, round: number) {
    film.start(round);
    const floors: string[] = [];
    const cuts: number[] = [];
    let time = 0;
    for (; !film.isOver && time < 30; time += 0.05) {
      if (film.floor !== floors.at(-1)) {
        floors.push(film.floor);
        cuts.push(time);
      }
      film.draw(screen);
      film.advance(0.05);
    }
    return { floors, cuts, seconds: time };
  }

  const brightnessOf = (screen: Screen) => {
    let sum = 0;
    for (let cell = 0; cell < screen.ink.length; cell += 7) sum += unpackColor(screen.ink[cell])[0];
    return sum;
  };

  it("goes through all of them, faster every time, but never too fast for anybody's eyes", () => {
    const film = new AnotherDay(false);
    const screen = new Screen();
    const rounds = [0, 1, 2, 3].map((round) => play(film, screen, round));
    for (const { floors, cuts } of rounds) {
      expect(floors).toEqual(TAKES.map(({ floor }) => floor));
      const shortest = Math.min(...cuts.slice(1).map((cut, index) => cut - cuts[index]));
      expect(shortest).toBeGreaterThan(0.4);
    }
    expect(rounds[1].seconds).toBeLessThan(rounds[0].seconds * 0.8);
    expect(rounds[2].seconds).toBeLessThan(rounds[1].seconds * 0.8);
    expect(rounds[3].seconds).toBeCloseTo(rounds[2].seconds, 1);
    expect(rounds[0].seconds).toBeLessThan(12);
  }, 60_000);

  it("also works for somebody who has skipped the first one", () => {
    const film = new AnotherDay(false);
    const screen = new Screen();
    const { floors } = play(film, screen, 2);
    expect(floors).toHaveLength(TAKES.length);
    expect(brightnessOf(screen)).toBeGreaterThan(1000);
  }, 60_000);

  it("only shows one still of every floor to somebody who can't have that", () => {
    const film = new AnotherDay(true);
    const screen = new Screen();
    film.start(0);
    film.draw(screen);
    const first = brightnessOf(screen);
    expect(screen.ink).toHaveLength(COLUMNS * ROWS);
    film.advance(0.5);
    film.draw(screen);
    expect(brightnessOf(screen)).toBe(first);
  }, 60_000);
});
