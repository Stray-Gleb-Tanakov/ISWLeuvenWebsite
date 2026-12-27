/* The Day Shift: how they notice, how they hit, and how they get up again. */

import { describe, expect, it } from "vitest";
import { DAY_SHIFT, FLOORS } from "./config";
import { damageRobot } from "./damage";
import { twitchOf } from "./dayShift";
import { rememberFloor } from "./floorMemory";
import { createGame } from "./game";
import { distanceBetween } from "./geometry";
import { takeItem } from "./player";
import { addRobot, createEmptyRoom, hold, press, swing } from "./testRoom";
import type { Game, GameEvent, Robot } from "./types";
import { Voice } from "./voice";
import { climbTo } from "./wayUp";

const awake: Partial<Robot> = { stunTime: 0, cooldown: 0 };
const happened = (game: Game, type: GameEvent["type"]) => game.events.filter((event) => event.type === type).length;
const dayShiftOf = (game: Game) => game.robots.filter(({ kind }) => kind === "dayshift");

/* Far enough away that it has to scream and run first. */
function createHunt(distance = 6): { game: Game; robot: Robot } {
  const game = createEmptyRoom();
  game.fansOffUntil = Infinity;
  const robot = addRobot(game, "dayshift", 5.5 + distance, 5.5, awake);
  return { game, robot };
}

describe("the Day Shift", () => {
  it("screams first, wakes up the others, and then runs faster than anybody walks", () => {
    const { game, robot } = createHunt(9);
    const other = addRobot(game, "dayshift", 16, 8, { ...awake, awareness: "patrol", restTime: Infinity });
    robot.screamTime = DAY_SHIFT.screamTime;
    const { x } = robot;
    hold(game, {}, DAY_SHIFT.screamTime - 0.05);
    expect(robot.x).toBe(x);
    expect(other.awareness).toBe("hunting");
    hold(game, {}, 1.1);
    expect(x - robot.x).toBeGreaterThan(2.2);
  });

  it("kills with three hits, but not with two", () => {
    const { game } = createHunt(1);
    hold(game, {}, 8);
    expect(game.status).toBe("dead");
    expect(game.killer).toBe("the Day Shift");
    const hits = game.events.filter(({ type }) => type === "playerHurt").length;
    expect(hits).toBe(3);
  });

  it("misses somebody who steps aside, but not somebody who steps back", () => {
    const healthAfter = (input: Parameters<typeof press>[1]) => {
      const { game } = createHunt(1.3);
      hold(game, input, DAY_SHIFT.swingTime + 0.05);
      return game.player.health;
    };
    expect(healthAfter({ sideways: 1 })).toBe(100);
    expect(healthAfter({ forward: -0.3 })).toBeLessThan(100);
  });

  it("can only be stopped by a staple, or by the end of a combo", () => {
    const { game, robot } = createHunt(1.3);
    press(game, {});
    expect(robot.windup).toBeGreaterThan(0);
    damageRobot(game, robot, 40, "blade", game.player);
    expect(robot.windup).toBeGreaterThan(0);
    damageRobot(game, robot, 15, "staple", game.player);
    expect(robot.windup).toBe(0);
    expect(robot.stunTime).toBeGreaterThan(0);
  });

  it("goes down with one swing from behind", () => {
    const { game, robot } = createHunt(1.2);
    Object.assign(robot, { awareness: "patrol", facing: 0, restTime: Infinity });
    swing(game);
    expect(game.robots).toHaveLength(0);
    expect(game.wrecks[0].fallen).toBeDefined();
  });
});

describe("on the floor", () => {
  function knockDown(distance = 1): Game {
    const { game, robot } = createHunt(distance);
    damageRobot(game, robot, 999, "blade", game.player);
    game.robots = [];
    game.events = [];
    return game;
  }

  it("twitches, and gets up again", () => {
    const game = knockDown(9);
    const [wreck] = game.wrecks;
    game.time = wreck.fallen!.risesAt - 0.5;
    expect(twitchOf(game, wreck)).toBeGreaterThan(0.5);
    hold(game, {}, 1);
    expect(game.wrecks).toHaveLength(0);
    const [robot] = dayShiftOf(game);
    expect(robot.look).toBe(wreck.fallen!.look);
    expect(robot.health).toBeLessThan(robot.maxHealth);
    expect(happened(game, "dayShiftRises")).toBe(1);
  });

  it("stays down for good without its battery, and that takes both hands for a while", () => {
    const game = knockDown(0.7);
    game.player.battery = 10;
    hold(game, { use: true, forward: 1 }, DAY_SHIFT.pullTime * 0.7);
    expect(distanceBetween(game.player, { x: 5.5, y: 5.5 })).toBeLessThan(0.1);
    press(game, {});
    expect(game.pulledFor).toBe(0);
    hold(game, { use: true }, DAY_SHIFT.pullTime + 0.1);
    expect(happened(game, "batteryPulled")).toBe(1);
    expect(game.player.battery).toBeGreaterThan(30);
    expect(game.broken.dayshift).toBe(1);
    game.time = game.wrecks[0].fallen!.risesAt + 10;
    hold(game, {}, 1);
    expect(game.robots).toHaveLength(0);
  });

  it("is standing again when the player comes back up, unless the battery is gone", () => {
    const game = createGame(3);
    const [first, second] = dayShiftOf(game);
    for (const robot of [first, second]) damageRobot(game, robot, 999, "blade", game.player);
    game.robots = [];
    game.wrecks[0].isStill = true;
    rememberFloor(game);
    game.time += 900;
    game.wayUp = { startedAt: 0, dog: null, hasBadge: false, risen: 0 };
    climbTo(game, 0);
    hold(game, {}, 0.1);
    expect(dayShiftOf(game)).toHaveLength(1);
    expect(game.wrecks.filter(({ kind }) => kind === "dayshift")).toHaveLength(1);
  });
});

describe("the first floor", () => {
  it("has a few of them, far apart, nothing to shoot with, and a stapler next to the cake", () => {
    for (let seed = 1; seed <= 25; seed++) {
      const game = createGame(seed);
      const shift = dayShiftOf(game);
      /* Paula, and maybe one in the sealed room. */
      const wanted = FLOORS[0].robots.dayshift! + 1;
      expect(shift.length).toBeGreaterThanOrEqual(wanted - 1);
      expect(shift.length).toBeLessThanOrEqual(wanted + 1);
      for (const robot of shift) expect(distanceBetween(robot, game.player)).toBeGreaterThan(4);
      expect(game.player.weapons).toEqual(["cutter"]);
      expect(game.items.some(({ kind }) => kind === "toner" || kind === "pings")).toBe(false);
      expect(game.lockers.some(({ content }) => content === "toner" || content === "pings")).toBe(false);
      const cake = game.props.find(({ kind }) => kind === "oldCake")!;
      expect(game.items.some((item) => item.kind === "staples" && distanceBetween(item, cake) < 1)).toBe(true);
    }
  });

  it("the Night Shift starts after the first fuse", () => {
    const game = createGame(3);
    expect(game.nightShiftArrivesAt).toBe(Infinity);
    game.robots = [];
    takeItem(game, "fuse");
    expect(game.nightShiftArrivesAt).toBeLessThan(game.time + 60);
  });

  it("ISW-Chan doesn't make jokes there", () => {
    const game = createGame(3);
    const voice = new Voice(() => 0);
    game.time = 100;
    expect(voice.react(game, { type: "shotMissed", streak: 4 })).toBeNull();
    expect(voice.react(game, { type: "batteryPulled", look: 0, x: 0, y: 0 })).toContain("Rita");
    const said = voice.react(game, { type: "chanThinks", line: "firstBattery" });
    expect(said).toBe("...that one always said good morning.");
    const next = createGame(3, 2);
    next.time = 200;
    expect(new Voice(() => 0).react(next, { type: "shotMissed", streak: 4 })).not.toBeNull();
  });
});
