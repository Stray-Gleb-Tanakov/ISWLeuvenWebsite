/* The Night Shift has hold of somebody: how long, how much it hurts, how they get out, and what they see meanwhile. */

import { describe, expect, it } from "vitest";
import { NIGHT_SHIFT } from "./config";
import { Effects } from "./effects";
import { createGame, NO_INPUT, updateGame } from "./game";
import { distanceBetween } from "./geometry";
import { tearTimeOf } from "./nightShiftGrab";
import { nightBonesOf } from "./nightShiftPoses";
import { eyesAt, HOLDS_AT, SHAKING, stanceAt } from "./shaking";
import { shakingFilm } from "./shakingFilm";
import { isInFilm, shakenView } from "./shakingView";
import { STOREY_FLOOR } from "./storeyConfig";
import { addRobot, createEmptyRoom, hold } from "./testRoom";
import type { Game, Input, Robot } from "./types";
import { Voice } from "./voice";

const FRAME = 1 / 60;

/* It comes from behind. */
function getGrabbed(timesShaken = 0): { game: Game; robot: Robot } {
  const game = createEmptyRoom();
  Object.assign(game, { timesShaken });
  Object.assign(game.player, { x: 5.5, y: 5.5, angle: Math.PI });
  const robot = addRobot(game, "night", 6.6, 5.5, { stunTime: 0, cooldown: 0 });
  for (let step = 0; step < 200 && !game.grab; step++) updateGame(game, NO_INPUT, FRAME);
  expect(game.grab?.by).toBe("night");
  return { game, robot };
}

/* Until it's over. Returns how many seconds that took. */
function sitThrough(game: Game, inputAt: (time: number) => Partial<Input> = () => ({}), atMost = 12): number {
  let time = 0;
  while (game.grab && time < atMost) {
    updateGame(game, { ...NO_INPUT, ...inputAt(time) }, FRAME);
    time += FRAME;
  }
  return time;
}

const count = (game: Game, type: string): number => game.events.filter((event) => event.type === type).length;

describe("the first time", () => {
  it("shakes somebody four times, looks at them, and lets go by itself", () => {
    const { game } = getGrabbed();
    const time = sitThrough(game);
    expect(count(game, "nightShiftShakes")).toBe(4);
    expect(time).toBeGreaterThan(SHAKING.turnsFor + SHAKING.loop * 2 + SHAKING.looksFor);
    expect(time).toBeLessThan(4);
    expect(count(game, "nightShiftTouches")).toBe(1);
    expect(game.robots).toHaveLength(0);
    /* About as much as when it only touched them. */
    expect(game.player.health).toBeGreaterThanOrEqual(100 - NIGHT_SHIFT.damage - 2);
    expect(game.player.health).toBeLessThan(80);
    expect(game.nightShiftArrivesAt).toBeGreaterThan(game.time + 30);
  });

  it("nobody can walk, shoot or turn away meanwhile, and they look at it afterwards", () => {
    const { game, robot } = getGrabbed();
    const { x, y } = game.player;
    sitThrough(game, () => ({ forward: 1, attack: true, raise: true, turn: 0.2, jump: true }));
    expect(distanceBetween(game.player, { x, y })).toBeLessThan(0.05);
    expect(count(game, "shot")).toBe(0);
    expect(Math.cos(game.player.angle - Math.atan2(robot.y - y, robot.x - x))).toBeGreaterThan(0.99);
  });

  it("whoever pulls gets out sooner, and with more health", () => {
    const { game } = getGrabbed();
    const time = sitThrough(game, () => ({ use: true }));
    expect(count(game, "tornLoose")).toBe(1);
    expect(time).toBeLessThan(2);
    expect(count(game, "nightShiftShakes")).toBeLessThan(3);
    expect(game.robots).toHaveLength(0);
  });
});

describe("after that", () => {
  it("it doesn't let go any more, until somebody tears themselves loose", () => {
    const { game } = getGrabbed(1);
    game.player.health = 1000;
    expect(sitThrough(game, () => ({}), 8)).toBeGreaterThanOrEqual(8);
    expect(game.grab).not.toBeNull();
    const time = sitThrough(game, () => ({ use: true }));
    expect(time).toBeLessThan(tearTimeOf({ ...game, isFirst: false } as never) + 0.5);
    expect(game.grab).toBeNull();
    expect(game.robots).toHaveLength(0);
  });

  it("whoever does nothing dies in its hands", () => {
    const { game } = getGrabbed(1);
    sitThrough(game);
    expect(game.status).toBe("dead");
    expect(game.killer).toBe("the Night Shift");
    expect(game.grab).toBeNull();
  });

  it("sudo sends it away", () => {
    const { game } = getGrabbed(1);
    game.player.sudoReady = true;
    hold(game, {}, 0.6);
    hold(game, { sudo: true }, 0.1);
    hold(game, {}, 0.4);
    expect(game.grab).toBeNull();
    expect(game.status).toBe("playing");
  });

  it("she only says once that it lets go once", () => {
    const linesAfter = (timesShaken: number) => {
      const { game } = getGrabbed(timesShaken);
      const voice = new Voice(() => 0);
      sitThrough(game, () => ({ use: timesShaken > 0 }));
      const [event] = game.events.filter(({ type }) => type === "nightShiftTouches");
      return voice.react(game, event);
    };
    expect(linesAfter(0)).toContain("it always lets you go. once.");
    expect(linesAfter(1)).toContain("i said once.");
  });
});

describe("where it comes", () => {
  const callsAfter = (floor: number, fuses: number): boolean => {
    const game = createGame(8, floor);
    Object.assign(game, { robots: [], fusesFound: fuses - 1, iceArrivesAt: Infinity, nextAmbushAt: Infinity });
    game.items = [{ id: 1, kind: "fuse", x: game.player.x, y: game.player.y }];
    hold(game, {}, 0.2);
    return Number.isFinite(game.nightShiftArrivesAt);
  };

  it("on the first floor, and once more on the fourth", () => {
    expect(callsAfter(0, 1)).toBe(true);
    expect(callsAfter(0, 2)).toBe(false);
    expect(callsAfter(STOREY_FLOOR, 1)).toBe(false);
    expect(callsAfter(STOREY_FLOOR, 2)).toBe(true);
    for (const floor of [1, 2, 4]) for (const fuses of [1, 2]) expect(callsAfter(floor, fuses)).toBe(false);
  });

  it("down there it only gets hold of somebody once", () => {
    const { game } = getGrabbed();
    game.floor = STOREY_FLOOR;
    sitThrough(game);
    expect(game.nightShiftArrivesAt).toBe(Infinity);
  });
});

describe("the film", () => {
  it("begins and ends in the same position, so it can go round and round", () => {
    const [first, last] = [stanceAt(0), stanceAt(SHAKING.loop)];
    first.wrists.flat().forEach((value, index) => expect(last.wrists.flat()[index]).toBeCloseTo(value, 5));
    expect(last.nod).toBeCloseTo(first.nod, 5);
    expect(eyesAt(SHAKING.loop).ahead).toBeCloseTo(eyesAt(0).ahead, 5);
    expect(stanceAt(0).strain).toBeCloseTo(0, 5);
    expect(stanceAt(SHAKING.loop / 2).strain).toBeCloseTo(1, 5);
  });

  it("its hands stay on their shoulders, and its head never goes through theirs", () => {
    for (let time = 0; time < SHAKING.loop; time += 0.05) {
      const { arms, head } = nightBonesOf(stanceAt(time));
      const { ahead } = eyesAt(time);
      for (const { end } of arms) expect(ahead - end[1]).toBeGreaterThan(0.18);
      for (const { end } of arms) expect(ahead - end[1]).toBeLessThan(0.28);
      expect(ahead - head[1]).toBeGreaterThan(0.17);
    }
  });

  it("shakes slowly enough: less than three times per second", () => {
    expect(SHAKING.shakesPerLoop / SHAKING.loop).toBeLessThan(2.5);
  });

  it("takes over from the body in the level only once its pictures are there", () => {
    const { game, robot } = getGrabbed();
    hold(game, {}, 0.6);
    expect(shakingFilm.isReady).toBe(false);
    expect(isInFilm(game, robot)).toBe(false);
    for (const picture of shakingFilm.rough) shakingFilm.keep(picture, new Uint32Array(1));
    expect(isInFilm(game, robot)).toBe(true);
  });
});

describe("what they see", () => {
  const swingOf = (isCalm: boolean): number => {
    const { game } = getGrabbed();
    const places: number[] = [];
    const rolls: number[] = [];
    for (let step = 0; step < 100; step++) {
      updateGame(game, NO_INPUT, FRAME);
      const view = shakenView(game, isCalm)!;
      if (game.grab!.time < SHAKING.turnsFor) continue;
      places.push(view.x);
      rolls.push(Math.abs(view.roll));
    }
    return Math.max(...places) - Math.min(...places) + Math.max(...rolls);
  };

  it("flies back and forth, but not for whoever wants less of that", () => {
    expect(swingOf(false)).toBeGreaterThan(0.1);
    expect(swingOf(true)).toBeLessThan(0.001);
  });

  it("is turned around, and held at arm's length", () => {
    const { game, robot } = getGrabbed();
    hold(game, {}, 0.5);
    const view = shakenView(game, true)!;
    expect(Math.cos(view.angle - Math.atan2(robot.y - view.y, robot.x - view.x))).toBeGreaterThan(0.999);
    expect(distanceBetween(view, robot)).toBeCloseTo(HOLDS_AT, 2);
  });

  it("their eyes fall shut before it's gone, and open again", () => {
    const { game } = getGrabbed();
    const effects = new Effects(true);
    let shutWhenGone = 0;
    for (let step = 0; step < 400; step++) {
      const wasHeld = game.grab !== null;
      updateGame(game, NO_INPUT, FRAME);
      if (wasHeld && !game.grab) shutWhenGone = effects.eyelids;
      effects.react(game.events);
      game.events = [];
      effects.update(game, FRAME);
    }
    expect(shutWhenGone).toBe(1);
    expect(effects.eyelids).toBe(0);
    expect(effects.shaken).toBeNull();
  });
});
