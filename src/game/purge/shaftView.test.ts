/* The fall: a lot goes by very fast, and none of it may flicker. */

import { describe, expect, it } from "vitest";
import { Effects } from "./effects";
import { createGame, NO_INPUT, updateGame } from "./game";
import { drawScene } from "./scene";
import { Screen, unpackColor } from "./screen";
import { SHAFT } from "./specialConfig";
import { enterSpecialFloor } from "./specialFloors";
import type { Game } from "./types";

const FRAME = 1 / 60;
const FRAMES_PER_PICTURE = 3;
const SECONDS = 4;
/* As a share of white. Less than this isn't a flash. */
const FLASH = 0.1;
const MOST_FLASHES_PER_SECOND = 3;

function startFalling(): Game {
  const game = createGame(3, 1);
  enterSpecialFloor(game, "shaft");
  game.player.x = SHAFT.breaksAt + 1;
  for (let step = 0; step < 60 * 12 && game.shaft?.phase === "bridge"; step++) advance(game);
  return game;
}

function advance(game: Game) {
  updateGame(game, NO_INPUT, FRAME);
  Object.assign(game, { events: [], robots: [] });
  game.player.health = 100;
}

/* From 0 to 1. */
function brightnessOf(screen: Screen): number {
  let sum = 0;
  for (const ink of screen.ink) {
    const [red, green, blue] = unpackColor(ink);
    sum += red + green + blue;
  }
  return sum / screen.ink.length / 765;
}

/* How often it goes up and down again by more than a flash. */
function countFlashes(values: number[]): number {
  let flashes = 0;
  let low = values[0];
  let high = values[0];
  for (const value of values) {
    low = Math.min(low, value);
    high = Math.max(high, value);
    if (high - low < FLASH) continue;
    flashes += 0.5;
    low = value;
    high = value;
  }
  return flashes;
}

describe("the fall", () => {
  it("rushes past without flickering", () => {
    const game = startFalling();
    expect(game.shaft?.phase).toBe("falling");
    const effects = new Effects();
    const screen = new Screen();
    const seen: number[] = [];
    for (let frame = 0; frame < SECONDS * 60; frame++) {
      advance(game);
      effects.update(game, FRAME);
      if (frame % FRAMES_PER_PICTURE !== 0) continue;
      drawScene(screen, game, effects);
      seen.push(brightnessOf(screen));
    }
    expect(countFlashes(seen) / SECONDS).toBeLessThan(MOST_FLASHES_PER_SECOND);
  });

  it("gets colder and brighter on the way down", () => {
    const game = startFalling();
    const effects = new Effects();
    effects.torch = 0;
    const screen = new Screen();
    const blueOf = () => {
      drawScene(screen, game, effects);
      let [red, blue] = [0, 0];
      for (const ink of screen.ink) {
        const color = unpackColor(ink);
        red += color[0];
        blue += color[2];
      }
      return { share: blue / red, light: brightnessOf(screen) };
    };
    const atTheTop = blueOf();
    while (game.shaft!.phase === "falling") advance(game);
    const atTheBottom = blueOf();
    expect(atTheBottom.share).toBeGreaterThan(atTheTop.share);
    expect(atTheBottom.light).toBeGreaterThan(atTheTop.light);
  });
});
