/* Nobody walks through furniture or stands in a robot, and still nobody gets locked in. */

import { describe, expect, it } from "vitest";
import { PLAYER, ROBOTS } from "./config";
import { createGame } from "./game";
import { countStepsFrom, distanceBetween, stepsAt } from "./geometry";
import { floorAt } from "./level";
import { canBePushed } from "./robots";
import { elbowRoomOf } from "./makingRoom";
import { gapTo, type SolidThing } from "./solidBoxes";
import { solidThingsIn } from "./solidThings";
import { closesTheWay } from "./waysPast";
import { createRobot } from "./spawn";
import { createEmptyRoom, hold } from "./testRoom";
import type { Game, Prop } from "./types";

const FLOORS = [0, 1, 2, 3, 4, 5];
const SEEDS = [1, 2, 3, 4, 5, 6];

const createDesk = (x: number, y: number): Prop => ({ kind: "fallenDesk", x, y, angle: 0 });

function roomWith(props: Prop[]): Game {
  const game = createEmptyRoom();
  Object.assign(game, { props, robots: [], items: [], lockers: [], terminals: [], phones: [], wrecks: [] });
  return game;
}

function placePlayer(game: Game, x: number, y: number, angle: number) {
  Object.assign(game.player, { x, y, z: floorAt(game.level, x, y), angle, speedX: 0, speedY: 0 });
}

describe("furniture", () => {
  it("stops the player from every side, on foot and at a run", () => {
    const game = roomWith([createDesk(6, 6)]);
    const [desk] = solidThingsIn(game);
    for (let way = 0; way < 12; way++) {
      for (const run of [false, true]) {
        const angle = (way / 12) * Math.PI * 2;
        placePlayer(game, 6 - Math.cos(angle) * 1.6, 6 - Math.sin(angle) * 1.6, angle);
        for (let step = 0; step < 10; step++) {
          hold(game, { forward: 1, run }, 0.15);
          expect(gapTo(desk, game.player)).toBeGreaterThan(0.1);
        }
      }
    }
  });

  it("doesn't get any softer when somebody leans on it", () => {
    const game = roomWith([createDesk(6, 6)]);
    const [desk] = solidThingsIn(game);
    placePlayer(game, 4.8, 6, 0);
    hold(game, { forward: 1 }, 8);
    expect(gapTo(desk, game.player)).toBeGreaterThan(0.1);
  });

  it("lets go of whoever is caught between several of them", () => {
    const game = roomWith([createDesk(6, 6), createDesk(6, 6.9), createDesk(6.9, 6.4), createDesk(5.1, 6.4)]);
    placePlayer(game, 6, 6.45, 0);
    hold(game, { forward: 1 }, 6);
    expect(distanceBetween(game.player, { x: 6, y: 6.45 })).toBeGreaterThan(1);
  });

  it("notices when something closes the only way", () => {
    const game = roomWith([]);
    const { level } = game;
    const wide = level.width - 2;
    const wall: SolidThing = {
      x: level.width / 2,
      y: level.height / 2,
      angle: Math.PI / 2,
      left: -wide / 2,
      right: wide / 2,
      back: -0.2,
      front: 0.2,
      bottom: 0,
      top: 1,
    };
    expect(closesTheWay(level, wall, [wall])).toBe(true);
    const table = { ...wall, left: -0.5, right: 0.5 };
    expect(closesTheWay(level, table, [table])).toBe(false);
  });

  it.each(FLOORS)("never hides loot or closes the way on floor index %i", (floor) => {
    for (const seed of SEEDS) {
      const game = createGame(seed, floor);
      const { level, player, items } = game;
      const things = solidThingsIn(game);
      expect(things.length).toBeGreaterThan(3);
      expect(things.every((thing) => gapTo(thing, player) > 0)).toBe(true);
      for (const thing of things) expect(closesTheWay(level, thing, things), `seed ${seed}`).toBe(false);
      const steps = countStepsFrom(level, player);
      for (const item of items.filter((loot) => stepsAt(level, steps, loot) >= 0)) {
        const deepest = Math.min(...things.map((thing) => gapTo(thing, item)));
        expect(deepest).toBeGreaterThan(0.2 - PLAYER.itemReach);
      }
    }
  });
});

describe("a robot", () => {
  it("makes room for the player, and if it can't, the player does", () => {
    for (const kind of ["dayshift", "walker", "nexus"] as const) {
      const game = roomWith([]);
      placePlayer(game, 5, 5, 0);
      const robot = createRobot(game, kind, { x: 5.1, y: 5 }, "asleep");
      robot.stunTime = 99;
      game.robots = [robot];
      const before = { x: robot.x, y: robot.y };
      hold(game, {}, 0.3);
      expect(distanceBetween(robot, game.player)).toBeGreaterThan(elbowRoomOf(robot) - 0.02);
      const hasMoved = distanceBetween(robot, before) > 0.05;
      expect(hasMoved).toBe(canBePushed(robot));
    }
  });

  it("can still reach whoever it wants to hurt", () => {
    const game = createEmptyRoom();
    for (const kind of Object.keys(ROBOTS) as (keyof typeof ROBOTS)[]) {
      const robot = createRobot(game, kind, { x: 5, y: 5 }, "hunting");
      /* The shortest reach of all: the Night Shift, and whoever wants to wrap somebody up. */
      const isBig = ["nexus", "heap", "plow"].includes(kind);
      expect(elbowRoomOf(robot), kind).toBeLessThan(isBig ? 1.1 : 0.62);
    }
  });
});
