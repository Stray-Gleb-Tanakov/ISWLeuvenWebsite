/* Five o'clock: time cards, the punch clock, and what's left of the Day Shift afterwards. */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { ACHIEVEMENTS, loadAchievements, rememberAchievement } from "./achievements";
import { COLLEAGUES, colleagueOf, PAULA } from "./colleagues";
import { PUNCH_CLOCK } from "./config";
import { damageRobot } from "./damage";
import { createGame } from "./game";
import { distanceBetween } from "./geometry";
import { floorAt, isVoid, setTile, surfaceAt } from "./level";
import { carryOn, packRun } from "./savedRun";
import { enterSpecialFloor } from "./specialFloors";
import { addRobot, createEmptyRoom, hold, press } from "./testRoom";
import { canClockOut, countOnDuty, hasEverybodyLeft, takeCard } from "./timeCards";
import type { Game, GameEvent } from "./types";
import { Voice } from "./voice";
import { climbTo } from "./wayUp";

const happened = (game: Game, type: GameEvent["type"]) => game.events.filter((event) => event.type === type).length;
const goUpstairs = (game: Game) => {
  game.wayUp = { startedAt: 0, dog: null, hasBadge: false, risen: 0 };
};

function standAtPunchClock(game: Game) {
  const clock = game.props.find(({ kind }) => kind === "punchClock")!;
  const x = clock.x + Math.cos(clock.angle!) * 0.7;
  const y = clock.y + Math.sin(clock.angle!) * 0.7;
  Object.assign(game.player, { x, y, z: floorAt(game.level, x, y), angle: clock.angle! + Math.PI });
}

function createAtClock(): Game {
  const game = createGame(3);
  Object.assign(game, { robots: [], cables: [], vents: [], fans: [], events: [] });
  standAtPunchClock(game);
  return game;
}

function pressUse(game: Game) {
  press(game, {});
  press(game, { use: true });
}

describe("the Day Shift are people", () => {
  it("everybody on a floor is somebody else, and Paula is always there", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { shift, robots } = createGame(seed);
      expect(new Set(shift).size).toBe(shift.length);
      expect(shift).toContain(PAULA);
      expect(robots.filter(({ kind }) => kind === "dayshift")).toHaveLength(shift.length);
    }
    const names = [...COLLEAGUES.map(({ name }) => name), colleagueOf(PAULA).name];
    expect(new Set(names).size).toBe(names.length);
  });

  it("nobody falls into the void with their card", () => {
    const game = createEmptyRoom();
    for (let y = 4; y <= 6; y++) for (let x = 10; x <= 12; x++) setTile(game.level, x, y, ".");
    game.level.surfaces.forEach((_, index) => {
      const x = index % game.level.width;
      if (x >= 11) game.level.surfaces[index] = "void";
    });
    const robot = addRobot(game, "dayshift", 12.2, 5.5);
    expect(isVoid(game.level, robot.x, robot.y)).toBe(true);
    damageRobot(game, robot, 999, "blade", game.player);
    const [wreck] = game.wrecks;
    expect(surfaceAt(game.level, wreck.x, wreck.y)).not.toBe("void");
    expect(distanceBetween(wreck, robot)).toBeLessThan(3);
  });
});

describe("the punch clock", () => {
  it("is close to the lift on every first floor", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const game = createGame(seed);
      const clock = game.props.find(({ kind }) => kind === "punchClock")!;
      expect(clock, `seed ${seed}`).toBeDefined();
      expect(distanceBetween(clock, { x: game.exit.x + 0.5, y: game.exit.y + 0.5 })).toBeLessThan(9);
    }
  });

  it("takes one card at a time, and the achievement is for all of them", () => {
    const game = createAtClock();
    expect(canClockOut(game)).toBe(false);
    for (const look of game.shift.slice(1)) takeCard(game, look);
    for (let count = 1; count < game.shift.length; count++) pressUse(game);
    expect(happened(game, "clockedOut")).toBe(game.shift.length - 1);
    expect(countOnDuty(game)).toBe(1);
    expect(happened(game, "achievement")).toBe(0);
    takeCard(game, game.shift[0]);
    pressUse(game);
    expect(hasEverybodyLeft(game)).toBe(true);
    expect(game.events).toContainEqual({ type: "achievement", id: "fiveOClock" });
    expect(canClockOut(game)).toBe(false);
    hold(game, {}, PUNCH_CLOCK.thinksFor + 0.2);
    expect(game.events).toContainEqual({ type: "chanThinks", line: "everybodyOut" });
  });

  it("has one more card for the player, but only on the way out, and only when everybody else has gone", () => {
    const game = createAtClock();
    goUpstairs(game);
    expect(canClockOut(game)).toBe(false);
    game.timeCards = game.shift.map((look) => ({ look, isClockedOut: true }));
    expect(canClockOut(game)).toBe(true);
    pressUse(game);
    expect(game.hasClockedOutSelf).toBe(true);
    expect(game.events).toContainEqual({ type: "achievement", id: "youToo" });
    expect(canClockOut(game)).toBe(false);
    hold(game, {}, PUNCH_CLOCK.thinksFor + 0.2);
    expect(game.events).toContainEqual({ type: "chanThinks", line: "clockedOutSelf" });
  });

  it("cards survive a break", () => {
    const game = createGame(3);
    takeCard(game, 4);
    const later = carryOn(packRun(game, { floor: 1, special: null }), null)!;
    expect(later.timeCards).toEqual([{ look: 4, isClockedOut: false }]);
    expect(later.shift).toEqual(game.shift);
  });
});

describe("afterwards", () => {
  it("nobody is on the first floor any more, and they're waiting for the bus", () => {
    const game = createGame(3);
    const shift = game.robots.filter(({ kind }) => kind === "dayshift");
    for (const robot of shift) damageRobot(game, robot, 999, "blade", game.player);
    game.wrecks.forEach((wreck) => (wreck.isStill = true));
    game.robots = [];
    game.timeCards = game.shift.map((look) => ({ look, isClockedOut: true }));
    game.memories[0] = null;
    enterSpecialFloor(game, "morning");
    const waiting = game.props.filter(({ kind }) => kind === "colleague");
    expect(waiting.map(({ look }) => look)).toEqual(game.shift);
    expect(game.morning!.lines.some((line) => line.includes("they've never met"))).toBe(true);
  });

  it("on the way down it's only muttering, and on the way up it's words", () => {
    const game = createGame(3);
    const { x, y } = game.player;
    const event = { type: "dayShiftMutters", look: 0, x: x + 2, y } as const;
    game.time = 100;
    expect(new Voice(() => 0).react(game, event)).toBeNull();
    goUpstairs(game);
    climbTo(game, 0);
    Object.assign(game.player, { x, y });
    expect(new Voice(() => 0).react(game, event)).toBe("[Rita] is it five yet?");
    expect(new Voice(() => 0).react(game, { ...event, x: x + 20 })).toBeNull();
  });

  it("after somebody went home, ISW-Chan asks once about the others, and then has nothing more to say", () => {
    const game = createGame(3, 2);
    const voice = new Voice();
    const kill: GameEvent = { type: "robotKilled", kind: "drone", method: "void", height: 0, x: 5, y: 5 };
    const listen = (event: GameEvent) => {
      game.time += 60;
      return voice.react(game, event);
    };
    const comments = () => Array.from({ length: 30 }, () => listen(kill)).filter((line) => line !== null);
    game.timeCards = [{ look: 0, isClockedOut: false }];
    expect(comments().length).toBeGreaterThan(3);
    game.timeCards[0].isClockedOut = true;
    expect(listen(kill)).toBe("...did that one have a card?");
    expect(comments()).toEqual([]);
  });

  it("every card says when somebody came in, and only later when they left", () => {
    const game = createGame(3);
    const voice = new Voice(() => 0);
    expect(voice.react(game, { type: "batteryPulled", look: 1, x: 0, y: 0 })).toBe(
      "[card] Marc, accounting. in 08:58. out --:--.",
    );
    expect(voice.react(game, { type: "clockedOut", look: 1, left: 3 })).toContain("out 23:59");
    expect(voice.react(game, { type: "clockedOut", look: null, left: 0 })).toContain("[your card] in 22:54");
    hold(game, {}, 0.1);
  });
});

describe("achievements", () => {
  beforeEach(() => {
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    });
  });

  it("are remembered, and only new once", () => {
    expect(loadAchievements()).toEqual([]);
    expect(rememberAchievement("fiveOClock")).toBe(true);
    expect(rememberAchievement("fiveOClock")).toBe(false);
    expect(loadAchievements()).toEqual(["fiveOClock"]);
    expect(ACHIEVEMENTS.fiveOClock.title).toBe("five o'clock");
  });

  it("survive nonsense in the browser", () => {
    localStorage.setItem("purge_achievements", '["fiveOClock","somethingElse",7]');
    expect(loadAchievements()).toEqual(["fiveOClock"]);
    localStorage.setItem("purge_achievements", "{");
    expect(loadAchievements()).toEqual([]);
  });
});
