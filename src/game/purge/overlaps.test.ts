/* Nothing may stand inside something else. This looks at the real shapes: every model is cut into small cubes,
   and two models that fill the same cubes are in each other. */

import { describe, expect, it } from "vitest";
import { SPECIAL_FLOORS } from "./config";
import { createDog } from "./dog";
import { createGame } from "./game";
import { isSolid } from "./level";
import type { Model, Part, Vector } from "./model";
import { modelsIn, type PlacedModel } from "./modelOf";
import { goDownstairs, goInside } from "./panelki";
import { PANELKI } from "./specialConfig";
import { enterSpecialFloor } from "./specialFloors";
import type { Game, Point, SpecialFloor } from "./types";

const CUBE = 0.06;
/* Corners may touch, and loot lies close together. */
const MOST_SHARED = 0.3;
const MOST_IN_WALL = 0.3;
const SEEDS = Array.from({ length: 30 }, (_, index) => index + 1);
/* These come out of a wall or lie under everything, so they are supposed to touch something. */
const GROWS_THROUGH = ["floorCable", "vines", "roots", "icicles", "hangingCables", "riser", "clock", "helpDesk"];

/* The middles of small pieces of it, in its own space. */
function* piecesOf({ shape, at, size, axes }: Part): Generator<Vector> {
  const isTube = shape === "tube";
  const thickest = Math.max(size[0], size[1]);
  const half: Vector = isTube ? [thickest, thickest, size[2] / 2] : size;
  const counts = half.map((length) => Math.max(1, Math.ceil((length * 2) / (CUBE * 0.8))));
  for (let index = 0; index < counts[0] * counts[1] * counts[2]; index++) {
    const across = ((index % counts[0]) + 0.5) / counts[0];
    const along = ((Math.floor(index / counts[0]) % counts[1]) + 0.5) / counts[1];
    const up = (Math.floor(index / counts[0] / counts[1]) + 0.5) / counts[2];
    const [x, y, z] = [across * 2 - 1, along * 2 - 1, up * 2 - 1];
    const isOutside = shape !== "box" && Math.hypot(x, y, isTube ? 0 : z) > 1;
    if (isOutside) continue;
    const lift = isTube ? half[2] : 0;
    const onAxis = (part: 0 | 1 | 2) => {
      return axes[0][part] * x * half[0] + axes[1][part] * y * half[1] + axes[2][part] * (z * half[2] + lift);
    };
    yield [at[0] + onAxis(0), at[1] + onAxis(1), at[2] + onAxis(2)];
  }
}

interface Thing extends Point {
  name: string;
  cubes: Set<string>;
  /* From 0 to 1. */
  inWall: number;
}

function cut({ level }: Game, name: string, { x, y, bottom, angle }: PlacedModel, { parts }: Model): Thing {
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const cubes = new Set<string>();
  let hidden = 0;
  for (const part of parts) {
    for (const [side, ahead, up] of piecesOf(part)) {
      const place = { x: x + side * sin + ahead * cos, y: y + ahead * sin - side * cos };
      const cube = [place.x, place.y, bottom + up].map((value) => Math.floor(value / CUBE)).join();
      if (!cubes.has(cube) && isSolid(level, place.x, place.y)) hidden++;
      cubes.add(cube);
    }
  }
  return { name, x, y, cubes, inWall: hidden / Math.max(1, cubes.size) };
}

function thingsIn(game: Game): Thing[] {
  const { props, lockers, terminals, phones, items } = game;
  const named: (Point & { name: string })[] = [
    ...props.map(({ kind, x, y }) => ({ name: kind, x, y })),
    ...lockers.map(({ x, y }) => ({ name: "locker", x, y })),
    ...terminals.map(({ x, y }) => ({ name: "terminal", x, y })),
    ...phones.map(({ x, y }) => ({ name: "phone", x, y })),
    ...items.map(({ x, y }) => ({ name: "item", x, y })),
  ];
  return modelsIn(game).flatMap((placed) => {
    const thing = named.find(({ x, y }) => x === placed.x && y === placed.y);
    if (!thing || GROWS_THROUGH.includes(thing.name)) return [];
    return [cut(game, thing.name, placed, placed.model())];
  });
}

/* As a share of the smaller one. */
function shared(first: Thing, second: Thing): number {
  const [small, big] = first.cubes.size < second.cubes.size ? [first, second] : [second, first];
  let count = 0;
  for (const cube of small.cubes) if (big.cubes.has(cube)) count++;
  return count / Math.max(1, small.cubes.size);
}

function problemsOf(game: Game): string[] {
  const things = thingsIn(game);
  const inWalls = things.filter(({ inWall }) => inWall > MOST_IN_WALL).map(({ name }) => `${name} in a wall`);
  const inEachOther = things.flatMap((first, index) => {
    const others = things.slice(index + 1).filter(({ x, y }) => Math.hypot(x - first.x, y - first.y) < 4);
    return others.filter((second) => shared(first, second) > MOST_SHARED).map(({ name }) => `${first.name} + ${name}`);
  });
  return [...inWalls, ...inEachOther];
}

/* On the way up. */
function climbInto(name: SpecialFloor, seed: number): Game {
  const game = createGame(seed, 1);
  game.wayUp = { startedAt: 0, dog: createDog(game.player), hasBadge: true };
  enterSpecialFloor(game, name);
  return game;
}

function goIntoHouse(house: number, seed: number): Game {
  const game = createGame(seed, 1);
  enterSpecialFloor(game, "panelki");
  goInside(game, house * PANELKI.entrances);
  return game;
}

describe("the furniture", () => {
  it.each([0, 1, 2, 3, 4, 5])("never stands in a wall or in something else on floor index %i", (floor) => {
    for (const seed of SEEDS) expect(problemsOf(createGame(seed, floor)), `seed ${seed}`).toEqual([]);
  });

  const between = Object.entries(SPECIAL_FLOORS).flatMap(([floor, names]) => {
    return (names ?? []).map((name) => [name, Number(floor)] as const);
  });
  it.each(between)("neither does it between the floors: %s", (name: SpecialFloor, floor: number) => {
    for (const seed of SEEDS.slice(0, 3)) {
      const game = createGame(seed, floor);
      enterSpecialFloor(game, name);
      expect(problemsOf(game), `seed ${seed}`).toEqual([]);
    }
  });
  it("nor on the stairs, in the basements, and on the way home", () => {
    for (const seed of [1, 2, 3]) {
      for (const name of ["meeting", "morning"] as const) {
        expect(problemsOf(climbInto(name, seed)), `${name}, seed ${seed}`).toEqual([]);
      }
      for (let house = 0; house < PANELKI.houses; house++) {
        const game = goIntoHouse(house, seed);
        expect(problemsOf(game), `house ${house}, seed ${seed}`).toEqual([]);
        goDownstairs(game, house, house * PANELKI.entrances);
        expect(problemsOf(game), `basement ${house}, seed ${seed}`).toEqual([]);
      }
    }
  });
});
