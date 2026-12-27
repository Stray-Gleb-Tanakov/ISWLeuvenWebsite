/* The first floor: old paint, ice, Russian signs, and the office from the opening. */

import { describe, expect, it } from "vitest";
import { isOnText, shapeOfText } from "./cyrillic";
import { rememberFloor } from "./floorMemory";
import { createGame } from "./game";
import { countStepsTo, stepsAt } from "./geometry";
import { isSolid, surfaceAt, tileIndex } from "./level";
import { generateLevel } from "./levelGenerator";
import { paintSign } from "./oldSigns";
import { createOffice } from "./openingOffice";
import { carryOn, packRun } from "./savedRun";
import type { Prop } from "./types";

const SEEDS = Array.from({ length: 25 }, (_, index) => index + 1);
const find = (props: Prop[], kind: Prop["kind"]) => props.find((prop) => prop.kind === kind)!;

describe("the first floor", () => {
  it("starts at one end of the office, and the table is at the other end", () => {
    for (const seed of SEEDS) {
      const { level, player, props } = createGame(seed);
      const cake = find(props, "oldCake");
      expect(cake.x - player.x).toBeGreaterThan(20);
      expect(Math.abs(cake.y - player.y)).toBeLessThan(2);
      /* Next to it, because nobody walks over a table. */
      const steps = countStepsTo(level, player);
      expect(stepsAt(level, steps, { x: cake.x - 1, y: cake.y })).toBeGreaterThan(20);
      expect(find(props, "clock").text).toBe("23:59");
      expect(find(props, "deadLaptop")).toBeDefined();
    }
  });

  it("is the same office as in the opening", () => {
    const { props } = createOffice();
    const now = createGame(3);
    const fromLaptop = (all: Prop[], laptop: Prop, kind: Prop["kind"]) => {
      const thing = find(all, kind);
      return [thing.x - laptop.x, thing.y - laptop.y];
    };
    const last = (all: Prop[], kind: Prop["kind"]) => {
      return all.filter((prop) => prop.kind === kind).sort((first, second) => second.x - first.x)[0];
    };
    const then = last(props, "laptop");
    const today = last(now.props, "deadLaptop");
    expect(fromLaptop(now.props, today, "oldCake")).toEqual(fromLaptop(props, then, "cake"));
    expect(fromLaptop(now.props, today, "flowers")).toEqual(fromLaptop(props, then, "flowers"));
    expect(fromLaptop(now.props, today, "clock")).toEqual(fromLaptop(props, then, "clock"));
  });

  it("is frozen on one side only, and dark except for a few lamps", () => {
    for (const seed of SEEDS) {
      const { level } = createGame(seed);
      const frostAt = (x: number) => level.old!.frost[tileIndex(level, x, level.height - 6)];
      const sides = [frostAt(4), frostAt(level.width - 5)];
      expect(Math.min(...sides)).toBe(0);
      expect(Math.max(...sides)).toBeGreaterThan(0.4);
      const lit = level.light.filter((light) => light > 0.1).length;
      expect(lit).toBeGreaterThan(20);
      expect(lit / level.light.length).toBeLessThan(0.12);
    }
  });

  it("has signs on real walls, that somebody can stand in front of", () => {
    for (const seed of SEEDS) {
      const { level } = createGame(seed);
      const signs = level.old!.signs.filter(({ kind }) => kind !== null);
      expect(signs.length).toBeGreaterThan(5);
      for (const { kind, x, y, openX, openY } of signs) {
        expect(isSolid(level, x, y)).toBe(true);
        /* That one has to be close to the lift, and sometimes there is nothing else there. */
        if (kind !== "workClothes") expect(surfaceAt(level, x, y)).not.toBe("cabinet");
        expect(isSolid(level, openX, openY)).toBe(false);
      }
    }
  });

  it("has nothing lying in front of the lift, or in the air above a hole", () => {
    for (const seed of SEEDS) {
      const { level, props, exit, player } = createGame(seed);
      for (const prop of props) {
        expect(surfaceAt(level, prop.x, prop.y)).not.toBe("void");
        expect(Math.hypot(prop.x - exit.x - 0.5, prop.y - exit.y - 0.5)).toBeGreaterThan(1.2);
        expect(Math.hypot(prop.x - player.x, prop.y - player.y)).toBeGreaterThan(1.2);
      }
    }
  });

  it("looks the same after it has been saved", () => {
    const game = createGame(4);
    const { level, props } = game;
    rememberFloor(game);
    const later = carryOn(packRun(game, { floor: 0, special: "lift" }), null)!;
    const memory = later.memories[0]!;
    expect(memory.level.old!.signs).toEqual(level.old!.signs);
    expect(memory.level.old!.frost).toHaveLength(level.old!.frost.length);
    expect(memory.props).toHaveLength(props.length);
  });

  it("is old, and so is the second one, but nothing below that", () => {
    expect(createGame(3).level.old!.paint).toBeUndefined();
    expect(createGame(3, 1).level.old!.paint).toBe("blue");
    expect(createGame(3, 2).level.old).toBeNull();
    expect(generateLevel(5).props).toEqual([]);
  });
});

describe("the Russian letters", () => {
  it("are all painted, and all seven rows of a word are equally long", () => {
    const signs = ["ВЫХОД", "НЕ ВХОДИТЬ", "ЩИТОВАЯ", "ТИШЕ!", "ЭТАЖ 1", "ТЕПЛО", "БЕЗ", "СПЕЦОДЕЖДЫ"];
    const inCanteen = ["ЭТАЖ 2", "СТОЛОВАЯ", "ОБЕД", "13-14"];
    for (const word of [...signs, ...inCanteen, "ДОСКА ПОЧЕТА", "НЕ ТРОГАТЬ", "ИСВ 1"]) {
      expect(shapeOfText(word)).toBeGreaterThan(2);
      let ink = 0;
      for (let step = 0; step < 1000; step++) {
        if (isOnText(word, (step % 50) / 50, Math.floor(step / 50) / 20)) ink++;
      }
      expect(ink).toBeGreaterThan(200);
    }
    expect(() => shapeOfText("Ъ")).toThrow("Ъ");
  });

  it("fit on their signs", () => {
    for (const kind of ["exit", "keepOut", "quiet", "switchRoom", "floor", "warm"] as const) {
      expect(paintSign(kind, 0.5, 1.2, 1, 3)).not.toBeNull();
      expect(paintSign(kind, 0.02, 1.2, 1, 3)).toBeNull();
      expect(paintSign(kind, 0.5, 0.5, 1, 3)).toBeNull();
    }
  });
});
