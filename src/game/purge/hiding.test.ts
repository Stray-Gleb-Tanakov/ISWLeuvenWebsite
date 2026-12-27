/* Hiding in a locker, and holding one's breath. */

import { describe, expect, it } from "vitest";
import { startHunting } from "./awareness";
import { DAY_SHIFT, HIDING } from "./config";
import { Effects } from "./effects";
import { hidingPlaceInReach } from "./hiding";
import { drawScene } from "./scene";
import { Screen, unpackColor } from "./screen";
import { addRobot, createEmptyRoom, FRAME, hold, press } from "./testRoom";
import type { Game, GameEvent, Robot, RobotKind } from "./types";

const happened = (game: Game, type: GameEvent["type"]) => game.events.filter((event) => event.type === type).length;

/* An open locker against the north wall, and the player in front of it. */
function createLockerRoom(): Game {
  const game = createEmptyRoom();
  game.lockers = [{ x: 5.5, y: 1.22, open: true, content: "nothing" }];
  Object.assign(game.player, { x: 5.5, y: 2.1, angle: -Math.PI / 2 });
  return game;
}

function hide(game: Game) {
  press(game, { use: true });
  press(game, {});
}

/* It's hunting, but it hasn't seen the player for a while. */
function addSeeker(game: Game, kind: RobotKind = "dayshift"): Robot {
  const robot = addRobot(game, kind, 13, 7, { stunTime: 0, cooldown: 0, lostFor: 2, look: 0 });
  robot.screamTime = 0;
  return robot;
}

/* Holds the breath from the moment somebody looks inside, until they are gone. */
function holdBreathWhenNeeded(game: Game, robot: Robot, seconds: number) {
  for (let time = 0; time < seconds; time += FRAME) {
    const isClose = Math.hypot(robot.x - game.player.x, robot.y - game.player.y) < 2.2;
    press(game, { run: isClose && robot.awareness === "hunting" });
  }
}

describe("hiding in a locker", () => {
  it("needs an open one, and puts the player in it, looking out", () => {
    const game = createLockerRoom();
    game.lockers[0].open = false;
    expect(hidingPlaceInReach(game)).toBeNull();
    press(game, { use: true });
    press(game, {});
    expect(game.hiding).toBeNull();
    hide(game);
    expect(game.hiding).not.toBeNull();
    expect(game.player.angle).toBeCloseTo(Math.PI / 2);
    expect(game.player.torchOn).toBe(false);
    hold(game, { turn: 0.2, forward: 0 }, 1);
    expect(Math.abs(game.player.angle - Math.PI / 2)).toBeLessThanOrEqual(HIDING.turns + 1e-6);
    press(game, { use: true });
    expect(game.hiding).toBeNull();
    expect([game.player.x, game.player.y]).toEqual([5.5, 2.1]);
    expect(game.player.torchOn).toBe(true);
  });

  it("somebody who holds their breath is left alone", () => {
    const game = createLockerRoom();
    const robot = addSeeker(game);
    hide(game);
    holdBreathWhenNeeded(game, robot, 22);
    expect(happened(game, "looksInside")).toBe(1);
    expect(game.player.health).toBe(100);
    expect(robot.awareness).toBe("patrol");
    expect(game.hiding).not.toBeNull();
  });

  it("somebody who breathes is dragged out", () => {
    const game = createLockerRoom();
    addSeeker(game);
    hide(game);
    for (let time = 0; time < 22 && game.hiding; time += FRAME) press(game, {});
    expect(happened(game, "draggedOut")).toBe(1);
    expect(game.hiding).toBeNull();
    expect(game.player.health).toBe(100 - DAY_SHIFT.damage);
  });

  it("somebody who was running can't hold it for long enough", () => {
    const game = createLockerRoom();
    const robot = addSeeker(game);
    Object.assign(robot, { x: 7, y: 3 });
    game.player.breath = 0.12;
    hide(game);
    holdBreathWhenNeeded(game, robot, 12);
    expect(happened(game, "draggedOut")).toBe(1);
  });

  it("doesn't fool anybody who saw it", () => {
    const game = createLockerRoom();
    const robot = addSeeker(game);
    Object.assign(robot, { lostFor: 0, x: 8, y: 4 });
    hide(game);
    expect(robot.knowsLocker).toBe(true);
    hold(game, { run: true }, 4);
    expect(happened(game, "draggedOut")).toBe(1);
  });

  it("works against all the others as well, and against the Night Shift", () => {
    const game = createLockerRoom();
    const robot = addSeeker(game, "drone");
    hide(game);
    hold(game, {}, HIDING.othersSearchFor + 0.5);
    expect(robot.awareness).toBe("patrol");

    const later = createLockerRoom();
    addRobot(later, "night", 9, 6, { stunTime: 0, cooldown: 0 });
    hide(later);
    later.player.angle = Math.PI / 2 - HIDING.turns;
    hold(later, {}, HIDING.nightShiftWaits + 14);
    expect(later.player.health).toBe(100);
    expect(later.robots).toHaveLength(0);
  });

  it("nobody notices the player in there", () => {
    const game = createLockerRoom();
    const robot = addRobot(game, "dayshift", 5.5, 4.5, { awareness: "patrol", stunTime: 0, facing: -Math.PI / 2 });
    robot.restTime = Infinity;
    hide(game);
    hold(game, {}, 5);
    expect(robot.awareness).toBe("patrol");
    startHunting(game, robot);
    expect(game.hiding).not.toBeNull();
  });

  it("looks like the inside of a door with slits in it", () => {
    const game = createLockerRoom();
    game.level.light.fill(1);
    hide(game);
    hold(game, {}, 1);
    const screen = new Screen();
    const effects = new Effects(true);
    drawScene(screen, game, effects);
    const isBright = [...screen.ink].map((ink) => unpackColor(ink)[0] > 16);
    const share = isBright.filter(Boolean).length / isBright.length;
    expect(share).toBeGreaterThan(0.03);
    expect(share).toBeLessThan(0.45);
  });
});
