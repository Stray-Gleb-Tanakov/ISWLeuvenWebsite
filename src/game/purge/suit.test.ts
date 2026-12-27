/* The suit at the end of the second floor. */

import { describe, expect, it } from "vitest";
import { openTerminal, runCommand } from "./commands";
import { SUIT } from "./config";
import { Effects } from "./effects";
import { rememberFloor } from "./floorMemory";
import { createGame } from "./game";
import { distanceBetween, hasLineOfSight } from "./geometry";
import { floorAt } from "./level";
import { hasRope } from "./rope";
import { carryOn, packRun } from "./savedRun";
import { drawScene } from "./scene";
import { Screen, unpackColor } from "./screen";
import { enterSpecialFloor } from "./specialFloors";
import { findSuitLocker, openSuitLocker, stateOfSuitLocker } from "./suit";
import { addRobot, createEmptyRoom, hold, placeBlock, press } from "./testRoom";
import type { Game, GameEvent } from "./types";
import { Voice } from "./voice";
import { climbTo } from "./wayUp";

const liftOf = ({ exit }: Game) => ({ x: exit.x + 0.5, y: exit.y + 0.5 });
const happened = (game: Game, type: GameEvent["type"]) => game.events.filter((event) => event.type === type).length;

function putAt(game: Game, x: number, y: number, angle = 0) {
  Object.assign(game.player, { x, y, z: floorAt(game.level, x, y), angle, speedX: 0, speedY: 0 });
}

/* Nobody else is there, and the last fuse is in. */
function createEndOfFloor(seed = 3): Game {
  const game = createGame(seed, 1);
  game.robots = [];
  game.cables = [];
  game.vents = [];
  game.fans = [];
  game.liftPowered = true;
  openSuitLocker(game);
  game.events = [];
  return game;
}

function standAtLocker(game: Game) {
  const locker = findSuitLocker(game)!;
  const angle = locker.angle!;
  putAt(game, locker.x + Math.cos(angle) * 0.7, locker.y + Math.sin(angle) * 0.7, angle + Math.PI);
}

describe("the locker with the suit", () => {
  it("hangs in sight of the lift on every second floor, with a sign on it, and nowhere else", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const game = createGame(seed, 1);
      const locker = findSuitLocker(game)!;
      expect(locker, `seed ${seed}`).not.toBeNull();
      const lift = liftOf(game);
      expect(distanceBetween(locker, lift)).toBeLessThan(6);
      const eyes = (point: { x: number; y: number }) => ({ ...point, z: floorAt(game.level, lift.x, lift.y) + 0.6 });
      const front = {
        x: locker.x + Math.cos(locker.angle!) * SUIT.againstWall,
        y: locker.y + Math.sin(locker.angle!) * SUIT.againstWall,
      };
      expect(hasLineOfSight(game.level, eyes(lift), eyes(front))).toBe(true);
      const signs = game.level.old!.signs.filter(({ kind }) => kind === "workClothes");
      expect(signs).toHaveLength(1);
      expect([signs[0].openX, signs[0].openY]).toEqual([Math.floor(front.x), Math.floor(front.y)]);
    }
    expect(findSuitLocker(createGame(3))).toBeNull();
    expect(findSuitLocker(createGame(3, 2))).toBeNull();
  });

  it("only opens when there is power", () => {
    const game = createEndOfFloor();
    game.liftPowered = false;
    standAtLocker(game);
    expect(stateOfSuitLocker(game)).toBe("locked");
    press(game, { use: true });
    expect(game.dressing).toBeNull();
    game.liftPowered = true;
    expect(stateOfSuitLocker(game)).toBe("full");
    press(game, {});
    press(game, { use: true });
    expect(game.dressing).not.toBeNull();
  });
});

describe("the lift on the second floor", () => {
  it("doesn't take anybody without it, and says so only now and then", () => {
    const game = createEndOfFloor();
    putAt(game, liftOf(game).x, liftOf(game).y);
    hold(game, {}, SUIT.refusesEvery - 1);
    expect(game.passage).toBeNull();
    expect(happened(game, "liftRefuses")).toBe(1);
    hold(game, {}, 2);
    expect(happened(game, "liftRefuses")).toBe(2);
    game.player.hasSuit = true;
    press(game, {});
    expect(game.passage?.kind).toBe("lift");
  });
});

describe("putting it on", () => {
  it("takes a moment, somebody does up the buckles, and nobody can hit the player meanwhile", () => {
    const game = createEndOfFloor();
    standAtLocker(game);
    const robot = addRobot(game, "walker", game.player.x + 0.8, game.player.y, {
      stunTime: 0,
      awareness: "hunting",
      cooldown: 2,
    });
    game.player.health = 1;
    press(game, { use: true });
    const { x, y } = robot;
    game.events = [];
    hold(game, { forward: 1, attack: true }, SUIT.time - 0.1);
    expect(game.dressing).not.toBeNull();
    expect(game.player.health).toBe(1);
    expect([robot.x, robot.y]).toEqual([x, y]);
    hold(game, {}, 0.1 + 1 / 30);
    expect(game.dressing).toBeNull();
    const told = game.events.map(({ type }) => type).filter((type) => /suit|buckle/.test(type));
    expect(told).toEqual(["suitCloses", ...SUIT.buckles.map(() => "buckle"), "suitOn"]);
    expect(stateOfSuitLocker(game)).toBe("empty");
  });

  it("comes with a rope", () => {
    const game = createEndOfFloor();
    standAtLocker(game);
    expect(hasRope(game)).toBe(false);
    press(game, { use: true });
    hold(game, {}, SUIT.time + 0.1);
    expect(hasRope(game)).toBe(true);
  });

  it("gets dark once and bright again once, also with reduced motion", () => {
    const screen = new Screen();
    const brightness = () => {
      let sum = 0;
      for (const ink of screen.ink) sum += unpackColor(ink)[0];
      return sum / screen.ink.length;
    };
    for (const isCalm of [false, true]) {
      const game = createEndOfFloor();
      game.level.light.fill(0.8);
      standAtLocker(game);
      const effects = new Effects(isCalm);
      const levels: number[] = [];
      for (let time = 0; time <= SUIT.time; time += 0.1) {
        game.dressing = { time, locker: findSuitLocker(game)! };
        drawScene(screen, game, effects);
        levels.push(brightness());
      }
      const darkest = Math.min(...levels);
      expect(darkest).toBeLessThan(12);
      const isDark = levels.map((level) => level < levels[0] / 2);
      const changes = isDark.filter((dark, index) => index > 0 && dark !== isDark[index - 1]);
      expect(changes, String(isCalm)).toHaveLength(2);
    }
  });

  it("she says the same thing every day, almost", () => {
    const game = createEndOfFloor();
    const first = new Voice(() => 0).react(game, { type: "suitCloses" });
    expect(first).toBe("it closes at the back. hold still.");
    game.day = 2;
    expect(new Voice(() => 0).react(game, { type: "suitCloses" })).not.toBe(first);
  });
});

describe("everybody who gets further", () => {
  it("is wearing it, also on the first floor on the way back up", () => {
    expect(createGame(3).player.hasSuit).toBe(false);
    expect(createGame(3, 1).player.hasSuit).toBe(false);
    expect(createGame(3, 2).player.hasSuit).toBe(true);
    const game = createGame(3);
    rememberFloor(game);
    enterSpecialFloor(game, "lift");
    expect(game.player.hasSuit).toBe(false);
    enterSpecialFloor(game, "shaft");
    expect(game.player.hasSuit).toBe(true);
    game.wayUp = { startedAt: 0, dog: null, hasBadge: false, risen: 0 };
    climbTo(game, 0);
    expect(game.level.old).not.toBeNull();
    expect(game.player.hasSuit).toBe(true);
    expect(stateOfSuitLocker(game)).toBe("empty");
  });

  it("also when the run was saved before there was a suit", () => {
    const game = createGame(3, 1);
    game.memories[0] = null;
    rememberFloor(game);
    const { state, ...rest } = JSON.parse(packRun(game, { floor: 2, special: null }));
    delete state.player.hasSuit;
    delete state.player.breath;
    delete state.liftRefusedAt;
    delete state.memories[1].level.old;
    const later = carryOn(JSON.stringify({ ...rest, state }), null)!;
    expect(later.player.hasSuit).toBe(true);
    expect(later.memories[1]!.level.old).toBeNull();
    later.wayUp = { startedAt: 0, dog: null, hasBadge: false, risen: 0 };
    climbTo(later, 1);
    expect(later.player.hasSuit).toBe(true);
    drawScene(new Screen(), later, new Effects(true));
  });
});

describe("falling", () => {
  it("nobody is told about a rope before they have one", () => {
    const fall = (floor: number) => new Voice(() => 0).react(createGame(3, floor), { type: "playerFalls" });
    expect(fall(0)).toBe("oh.");
    expect(fall(2)).not.toBe("oh.");
  });
});

describe("the void on the first floor", () => {
  it("doesn't blow anybody off its bridges: the ventilators have stopped", () => {
    for (const seed of [4, 8, 11]) {
      const game = createGame(seed, 0);
      expect(game.fans.length).toBeGreaterThan(0);
      expect(game.time).toBeLessThan(game.fansOffUntil);
      openTerminal(game, game.terminals[0]);
      runCommand(game, "fans off");
      expect(game.fansOffUntil).toBe(Infinity);
    }
    expect(createGame(4, 3).fansOffUntil).toBe(0);
  });

  it("isn't mistaken for a pit that somebody walks down into", () => {
    const game = createEmptyRoom();
    for (let x = 7; x < 12; x++) placeBlock(game.level, x, 5, -1.4);
    hold(game, { forward: 1 }, 1.6);
    expect(game.player.z).toBeLessThan(-0.9);
    expect(happened(game, "playerFalls")).toBe(0);
    expect(game.isFalling).toBe(false);
  });
});
