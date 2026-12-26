/* The cold air and the snow on the second floor, before the player knows where they come from. */

import { describe, expect, it } from "vitest";
import { liftOf } from "./draught";
import { createGame } from "./game";
import { distanceBetween } from "./geometry";
import { press } from "./testRoom";
import type { Game, Point } from "./types";
import { Voice } from "./voice";
import { windAround } from "./windSound";

const SEEDS = [1, 2, 3, 4, 5, 6];

function snowOn({ level }: Game): Point[] {
  const tiles = [...level.surfaces].map((surface, index) => ({
    surface,
    x: (index % level.width) + 0.5,
    y: Math.floor(index / level.width) + 0.5,
  }));
  return tiles.filter(({ surface }) => surface === "snow");
}

/* Without anybody who could get in the way. */
function standAt(game: Game, place: Point) {
  Object.assign(game, { robots: [], cables: [], events: [] });
  Object.assign(game.player, place);
  press(game, {});
}

describe("the snow on the second floor", () => {
  it("lies around the lift, and nowhere else", () => {
    for (const seed of SEEDS) {
      const game = createGame(seed, 1);
      const snow = snowOn(game);
      expect(snow.length).toBeGreaterThan(8);
      const distances = snow.map((tile) => distanceBetween(tile, liftOf(game)));
      expect(Math.min(...distances)).toBeLessThan(6);
      expect(Math.max(...distances)).toBeLessThan(20);
    }
  });

  it("isn't on the first floor", () => {
    for (const seed of SEEDS) expect(snowOn(createGame(seed))).toEqual([]);
  });
});

describe("the draught", () => {
  it("gets louder towards the lift, and starts somewhere on the way", () => {
    const game = createGame(3, 1);
    press(game, {});
    expect(game.draught).toBe(0);
    expect(windAround(game)).toBeNull();

    standAt(game, snowOn(game).sort(byDistanceTo(liftOf(game)))[0]);
    const close = windAround(game)!;
    expect(game.draught).toBeGreaterThan(0.8);
    expect(close.loudness).toBe(game.draught);
    /* Much less than the storm that is waiting further down. */
    expect(close.strength).toBeLessThan(0.4);
  });

  it("makes her say something, once", () => {
    const game = createGame(3, 1);
    const voice = new Voice(() => 0);
    const start = { x: game.player.x, y: game.player.y };
    const listen = () => game.events.map((event) => voice.react(game, event)).filter(Boolean);
    const besideLift = snowOn(game).sort(byDistanceTo(liftOf(game)))[0];
    standAt(game, besideLift);
    expect(listen().join(" ")).toContain("it's just dust");
    standAt(game, start);
    standAt(game, besideLift);
    expect(game.events.some(({ type }) => type === "draughtFelt")).toBe(true);
    expect(listen().join(" ")).not.toContain("dust");
  });

  it("is only there on the way down", () => {
    const game = createGame(3, 1);
    game.wayUp = { startedAt: 0, dog: null, hasBadge: false, risen: 0 };
    standAt(game, liftOf(game));
    expect(game.draught).toBe(0);
    const first = createGame(3);
    standAt(first, liftOf(first));
    expect(first.draught).toBe(0);
  });
});

function byDistanceTo(place: Point) {
  return (first: Point, second: Point) => distanceBetween(first, place) - distanceBetween(second, place);
}
