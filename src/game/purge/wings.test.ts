/* The two wings of the first floor, the radiators, and the window that can't be there. */

import { describe, expect, it } from "vitest";
import { PAULA } from "./colleagues";
import { KNOCKING, WINGS } from "./config";
import { damageRobot } from "./damage";
import { Effects } from "./effects";
import { createGame, updateGame } from "./game";
import { countStepsTo, distanceBetween, stepsAt } from "./geometry";
import { floorAt, surfaceAt } from "./level";
import { countAwake } from "./radiators";
import { drawScene } from "./scene";
import { Screen, unpackColor } from "./screen";
import { TestPlayer } from "./testPlayer";
import { FRAME, hold, press } from "./testRoom";
import type { Game, GameEvent, Prop, Wing } from "./types";
import { findWindow, placeOfWindow } from "./windowBelow";
import { hasPower, wingAt, wingGoal } from "./wings";

const SEEDS = Array.from({ length: 30 }, (_, index) => index + 1);
const happened = (game: Game, type: GameEvent["type"]) => game.events.filter((event) => event.type === type).length;
const find = (game: Game, kind: Prop["kind"], wing?: Wing) => {
  return game.props.find((prop) => prop.kind === kind && prop.wing === wing)!;
};

/* Nobody else is there. */
function createQuietFloor(seed = 3): Game {
  const game = createGame(seed);
  Object.assign(game, { robots: [], cables: [], vents: [], fans: [], events: [] });
  return game;
}

function standAt(game: Game, thing: Prop, distance = 0.7) {
  const angle = thing.angle!;
  const x = thing.x + Math.cos(angle) * distance;
  const y = thing.y + Math.sin(angle) * distance;
  Object.assign(game.player, { x, y, z: floorAt(game.level, x, y), angle: angle + Math.PI, speedX: 0, speedY: 0 });
}

function use(game: Game, thing: Prop) {
  standAt(game, thing);
  press(game, {});
  press(game, { use: true });
}

describe("the two wings", () => {
  it("have a fuse box each, a lever in between, and everything can be walked to", () => {
    for (const seed of SEEDS) {
      const game = createGame(seed);
      const steps = countStepsTo(game.level, game.player);
      expect(game.items.some(({ kind }) => kind === "fuse")).toBe(false);
      expect(game.fusesNeeded, `seed ${seed}`).toBe(2);
      const things = [find(game, "lever"), find(game, "fuseBox", "A"), find(game, "fuseBox", "B")];
      for (const thing of things) {
        expect(thing, `seed ${seed}`).toBeDefined();
        const front = { x: thing.x + Math.cos(thing.angle!) * 0.42, y: thing.y + Math.sin(thing.angle!) * 0.42 };
        expect(stepsAt(game.level, steps, front), `seed ${seed}`).toBeGreaterThan(3);
      }
      expect(wingAt(game.level, things[1])).toBe("A");
      expect(wingAt(game.level, things[2])).toBe("B");
    }
  });

  it("only one of them has light, and its fuse box is open", () => {
    const game = createQuietFloor();
    const [lever, boxA, boxB] = [find(game, "lever"), find(game, "fuseBox", "A"), find(game, "fuseBox", "B")];
    const before = game.level.light.slice();
    use(game, boxA);
    expect(game.fusesFound).toBe(0);
    use(game, lever);
    expect(happened(game, "leverThrown")).toBe(1);
    hold(game, {}, WINGS.lampsTake + 0.2);
    expect([hasPower(game, boxA), hasPower(game, boxB)]).toEqual([true, false]);
    const brighter = (wing: Wing) => {
      let count = 0;
      game.level.light.forEach((light, index) => {
        const x = index % game.level.width;
        if (wingAt(game.level, { x: x + 0.5, y: 0 }) === wing && light > before[index] + 0.05) count++;
      });
      return count;
    };
    expect(brighter("A")).toBeGreaterThan(150);
    expect(brighter("B")).toBe(0);
    use(game, boxA);
    expect(game.fusesFound).toBe(1);

    use(game, lever);
    hold(game, {}, WINGS.lampsTake + 0.2);
    expect(brighter("A")).toBe(0);
    expect(brighter("B")).toBeGreaterThan(150);
    use(game, boxB);
    expect(game.liftPowered).toBe(true);
    expect(wingGoal(game)).toBeNull();
  });

  it("shows the way: the switch room, the box with power, and the switch room again", () => {
    const game = createQuietFloor(5);
    expect(wingGoal(game)!.text).toBe("switch room");
    use(game, find(game, "lever"));
    expect(wingGoal(game)!.text).toContain("wing A");
    use(game, find(game, "fuseBox", "A"));
    expect(wingGoal(game)!.text).toBe("switch room");
  });

  it("in the light the Day Shift works at a wall, and in the dark they walk around", () => {
    const game = createGame(3);
    game.robots = game.robots.filter(({ kind, isAtWindow }) => kind === "dayshift" && !isAtWindow);
    for (const robot of game.robots) Object.assign(robot, { awareness: "patrol", restTime: 0.2, patrolGoal: null });
    Object.assign(game.player, { x: 3, y: game.player.y });
    game.wiring!.wing = "B";
    const lever = find(game, "lever");
    use(game, lever);
    Object.assign(game.player, { x: 2.5, y: find(game, "clock").y, crouching: true });
    hold(game, { crouch: true }, 25);
    const inLight = game.robots.filter((robot) => hasPower(game, robot) && robot.awareness === "patrol");
    const inDark = game.robots.filter((robot) => !hasPower(game, robot) && robot.awareness === "patrol");
    const working = inLight.filter(({ restTime }) => restTime === Infinity).length;
    expect(working).toBeGreaterThanOrEqual(Math.floor(inLight.length / 2));
    expect(inDark.every(({ restTime }) => restTime !== Infinity)).toBe(true);
  });

  it("can be done by somebody who only knows what's on the screen", () => {
    const results = [31, 62, 93, 124, 155, 186].map((seed) => {
      const game = createGame(seed);
      const testPlayer = new TestPlayer();
      for (let time = 0; time < 400 && game.floor === 0 && !game.special; time += FRAME) {
        game.player.health = Math.max(game.player.health, 60);
        if (game.status === "dead") break;
        updateGame(game, testPlayer.play(game, FRAME), FRAME);
        game.events = [];
      }
      return game.special === "lift" || game.status === "dead";
    });
    expect(results.every(Boolean)).toBe(true);
  }, 60_000);
});

describe("the radiators", () => {
  function knockAndCount(game: Game): number {
    game.events = [];
    use(game, find(game, "riser"));
    expect(happened(game, "radiatorKnocked")).toBe(1);
    hold(game, {}, KNOCKING.answersAfter + KNOCKING.between * 12);
    return game.events.filter((event) => event.type === "pipeKnocks" && event.isAnswer).length;
  }

  it("answer with one knock for everybody who still has a battery", () => {
    const game = createQuietFloor();
    expect(countAwake(game)).toBe(game.shift.length);
    expect(knockAndCount(game)).toBe(game.shift.length);
    game.timeCards = game.shift.slice(1).map((look) => ({ look, isClockedOut: false }));
    expect(knockAndCount(game)).toBe(1);
    game.timeCards = game.shift.map((look) => ({ look, isClockedOut: false }));
    expect(knockAndCount(game)).toBe(0);
    expect(game.events.some((event) => event.type === "pipeIsDone" && event.wasSilent)).toBe(true);
  });
});

describe("the window under the ground", () => {
  it("is there on every first floor, and Paula stands in front of it", () => {
    for (const seed of SEEDS) {
      const game = createGame(seed);
      const window = placeOfWindow(findWindow(game)!);
      const [paula] = game.robots.filter(({ isAtWindow }) => isAtWindow);
      expect(paula.look, `seed ${seed}`).toBe(PAULA);
      expect(distanceBetween(paula, window)).toBeLessThan(0.8);
      const inFront = { x: window.x + Math.cos(window.angle) * 0.4, y: window.y + Math.sin(window.angle) * 0.4 };
      expect(surfaceAt(game.level, inFront.x, inFront.y)).toBe("ground");
    }
  });

  it("Paula never turns around, whatever happens behind her", () => {
    const game = createGame(3);
    const [paula] = game.robots.filter(({ isAtWindow }) => isAtWindow);
    game.robots = [paula];
    const angle = paula.facing + Math.PI;
    const place = { x: paula.x + Math.cos(angle) * 1.2, y: paula.y + Math.sin(angle) * 1.2 };
    Object.assign(game.player, { ...place, z: paula.z, angle: paula.facing });
    const { facing } = paula;
    hold(game, { jump: true }, 3);
    damageRobot(game, paula, 30, "staple", game.player);
    hold(game, {}, 2);
    expect(paula.awareness).toBe("patrol");
    expect(paula.facing).toBe(facing);
    expect(game.player.health).toBe(100);
    expect(happened(game, "windowSeen")).toBe(1);
  });

  it("shows something that isn't the wall", () => {
    const game = createQuietFloor();
    const window = placeOfWindow(findWindow(game)!);
    const x = window.x + Math.cos(window.angle) * 1.3;
    const y = window.y + Math.sin(window.angle) * 1.3;
    Object.assign(game.player, { x, y, z: floorAt(game.level, x, y), angle: window.angle + Math.PI, torchOn: false });
    const screen = new Screen();
    const effects = new Effects(true);
    effects.torch = 0;
    effects.eyeHeight = game.player.z + 0.62;
    game.level.light.fill(0);
    drawScene(screen, game, effects);
    const bright = [...screen.ink].filter((ink) => unpackColor(ink)[2] > 30).length;
    expect(bright).toBeGreaterThan(400);
  }, 20_000);
});
