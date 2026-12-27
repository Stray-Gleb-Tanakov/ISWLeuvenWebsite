import { describe, expect, it } from "vitest";

import { Effects } from "./effects";
import { createGame } from "./game";
import { Pace } from "./hurrying";
import { drawScene } from "./scene";
import { Screen, unpackColor } from "./screen";

const SECOND = 60;

function paceAfter(pace: Pace, milliseconds: number, pictures: number): boolean {
  for (let picture = 0; picture < pictures; picture++) pace.add(milliseconds);
  return pace.isHurried;
}

describe("a computer that can't keep up", () => {
  it("is noticed after a few seconds, and one hiccup doesn't count", () => {
    expect(paceAfter(new Pace(), 9, 20 * SECOND)).toBe(false);
    expect(paceAfter(new Pace(), 20, 5 * SECOND)).toBe(true);
    const pace = new Pace();
    paceAfter(pace, 7, 5 * SECOND);
    pace.add(900);
    expect(pace.isHurried).toBe(false);
  });

  it("doesn't go back and forth", () => {
    const pace = new Pace();
    paceAfter(pace, 15, 5 * SECOND);
    /* What the same picture costs while hurrying. */
    expect(paceAfter(pace, 10, 20 * SECOND)).toBe(true);
    expect(paceAfter(pace, 4, 10 * SECOND)).toBe(false);
  });

  it.each([0, 1, 2, 3, 4, 5])("still gets nearly the same picture on floor index %i", (floor) => {
    const game = createGame(3, floor);
    game.robots = [];
    const effects = new Effects(true);
    const [whole, hurried] = [new Screen(), new Screen()];
    drawScene(whole, game, effects);
    effects.isHurried = true;
    drawScene(hurried, game, effects);
    const brightnessOf = (screen: Screen) => {
      return screen.ink.reduce((sum, color) => sum + unpackColor(color)[1], 0) / screen.ink.length;
    };
    const difference = whole.ink.reduce((sum, color, cell) => {
      return sum + Math.abs(unpackColor(color)[1] - unpackColor(hurried.ink[cell])[1]);
    }, 0);
    expect(difference / whole.ink.length).toBeLessThan(3);
    expect(Math.abs(brightnessOf(whole) - brightnessOf(hurried))).toBeLessThan(1);
    expect(hurried.depths.every((depth, cell) => depth > 0 || whole.depths[cell] === depth)).toBe(true);
  });
});
