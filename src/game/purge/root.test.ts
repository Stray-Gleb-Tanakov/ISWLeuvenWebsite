/* ROOT, in the greenhouses of the fourth floor. It only knows where the light is. */

import { describe, expect, it } from "vitest";
import { createGame } from "./game";
import { distanceBetween } from "./geometry";
import { seesFlash } from "./root";
import { ROOT } from "./rootConfig";
import { STOREY_FLOOR, STOREYS } from "./storeyConfig";
import { storeyOf } from "./storeys";
import { addRobot, createEmptyRoom, hold, press } from "./testRoom";
import type { Game, Growth, Robot } from "./types";

function plantOne(x: number, torchOn: boolean): { game: Game; robot: Robot; growth: Growth } {
  const game = createEmptyRoom();
  game.floor = STOREY_FLOOR;
  Object.assign(game.player, { hasSuit: true, torchOn, x: 3.5, angle: 0 });
  const growth: Growth = {
    state: "basking", time: 0, home: { x, y: 5.5 }, light: null, litAt: -Infinity, walkedAt: -Infinity,
  };
  const robot = addRobot(game, "root", x, 5.5, { stunTime: 0, awareness: "patrol", growth });
  return { game, robot, growth };
}

const happened = (game: Game, type: string) => game.events.some((event) => event.type === type);

it("there is one on every storey, beside a bench with seedlings", () => {
  for (const seed of [3, 4, 5]) {
    const game = createGame(seed, STOREY_FLOOR);
    const roots = game.robots.filter(({ kind }) => kind === "root");
    expect(roots.length).toBeGreaterThanOrEqual(2);
    const storeys = roots.map((robot) => storeyOf(game.level, robot));
    expect(new Set(storeys).size).toBe(storeys.length);
    expect(Math.max(...storeys)).toBeLessThan(STOREYS.count);
    const benches = game.props.filter(({ kind }) => kind === "growBench");
    for (const robot of roots) expect(benches.some((bench) => distanceBetween(bench, robot) < 1.2)).toBe(true);
  }
});

describe("light", () => {
  it("makes it come, and in the dark it stays where it is", () => {
    const dark = plantOne(11.5, false);
    hold(dark.game, {}, 3);
    expect(dark.growth.state).toBe("basking");
    expect(dark.robot.x).toBe(11.5);
    const lit = plantOne(11.5, true);
    hold(lit.game, {}, 3);
    expect(lit.growth.state).toBe("coming");
    expect(lit.robot.x).toBeLessThan(10);
    expect(happened(lit.game, "rootTurns")).toBe(true);
  });

  it("noise doesn't interest it at all", () => {
    const { game, growth } = plantOne(9.5, false);
    hold(game, { forward: 1, run: true }, 0.8);
    press(game, { attack: true });
    hold(game, {}, 1);
    expect(growth.state).toBe("basking");
  });

  it("is what it drinks: the battery, and then the lamp is out and it has lost the player", () => {
    const { game, growth } = plantOne(5, true);
    const { battery } = game.player;
    for (let time = 0; time < 6 && !happened(game, "rootDrinks"); time += 0.1) hold(game, {}, 0.1);
    expect(happened(game, "rootDrinks")).toBe(true);
    expect(game.player.battery).toBeLessThan(battery - ROOT.drinks + 5);
    expect(game.player.torchOn).toBe(false);
    expect(game.player.health).toBeLessThan(100);
    Object.assign(game.player, { x: 17.5, y: 8.5 });
    hold(game, {}, 16);
    expect(["searching", "going", "basking"]).toContain(growth.state);
  });

  it("a shot is a light too", () => {
    const { game, growth } = plantOne(12.5, false);
    press(game, {});
    seesFlash(game);
    expect(growth.state).toBe("coming");
  });
});

it("has more rights than the player", () => {
  const { game, robot } = plantOne(8.5, false);
  press(game, { sudo: true });
  expect(robot.stunTime).toBeLessThanOrEqual(0);
  expect(happened(game, "sudoDenied")).toBe(true);
});
