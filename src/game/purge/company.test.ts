/* The phones and the Intern: things on a floor that aren't trying to kill anybody. Mostly. */

import { describe, expect, it } from "vitest";
import { INTERN, PHONE } from "./config";
import { explode } from "./damage";
import { createGame } from "./game";
import { distanceBetween } from "./geometry";
import { meetIntern } from "./intern";
import { phoneInReach } from "./phones";
import { addRobot, createEmptyRoom, hold, press, unaware } from "./testRoom";
import type { Game, GameEvent } from "./types";
import { Voice } from "./voice";

const find = (game: Game, type: GameEvent["type"]) =>
  game.events.filter((event) => event.type === type);

describe("phones", () => {
  function addPhone(game: Game, x: number, y = 5.5) {
    const phone = { x, y, ringsFor: PHONE.ringTime, isDead: false };
    game.phones = [phone];
    return phone;
  }

  it("lure robots that haven't seen the player", () => {
    const game = createEmptyRoom();
    addPhone(game, 17.5);
    const robot = addRobot(game, "walker", 9.5, 5.5, unaware);
    hold(game, {}, 9);
    expect(find(game, "phoneRings").length).toBeGreaterThan(2);
    expect(robot.x).toBeGreaterThan(10.5);
  });

  it("stop by themselves", () => {
    const game = createEmptyRoom();
    addPhone(game, 17.5);
    hold(game, {}, PHONE.ringTime + 1);
    const count = find(game, "phoneRings").length;
    hold(game, {}, 5);
    expect(find(game, "phoneRings")).toHaveLength(count);
  });

  it("can be answered once, by anybody", () => {
    const callers = new Set<string>();
    for (let seed = 0; seed < 60; seed++) {
      const game = createEmptyRoom();
      for (let skip = 0; skip < seed; skip++) game.random();
      const phone = addPhone(game, 6.3);
      expect(phoneInReach(game)).toBe(phone);
      press(game, { use: true });
      const [event] = find(game, "phoneAnswered");
      const line = new Voice().react(game, event)!;
      expect(line.startsWith("[phone] ")).toBe(true);
      callers.add(line.slice(0, 24));
      expect(phoneInReach(game)).toBeNull();
      expect(game.status).toBe("playing");
    }
    expect(callers.size).toBeGreaterThanOrEqual(5);
  });
});

describe("the Intern", () => {
  function meet(): Game {
    const game = createEmptyRoom();
    meetIntern(game, { x: 4.5, y: 5.5 });
    return game;
  }

  it("waits in a locker on the first floor", () => {
    const contents = createGame(3).lockers.map((locker) => locker.content);
    expect(contents).toContain("intern");
  });

  it("follows the player", () => {
    const game = meet();
    hold(game, { forward: 1 }, 2);
    hold(game, {}, 1.5);
    expect(distanceBetween(game.intern!, game.player)).toBeLessThan(INTERN.followDistance + 0.1);
  });

  it("copies the player, a bit too late", () => {
    const game = meet();
    press(game, { jump: true });
    hold(game, {}, INTERN.copyDelay - 0.1);
    expect(game.intern!.z).toBe(0);
    hold(game, {}, 0.3);
    expect(game.intern!.z).toBeGreaterThan(0.3);
  });

  it("brings things", () => {
    const game = meet();
    game.player.ammo.staples = 0;
    game.internFetchesAt = 0;
    game.items = [{ id: 50, kind: "staples", x: 9.5, y: 8.5 }];
    hold(game, {}, 6);
    expect(game.player.ammo.staples).toBeGreaterThan(0);
  });

  it("dies for good", () => {
    const game = meet();
    hold(game, {}, 2.5);
    for (let count = 0; count < 3; count++) {
      explode(game, { ...game.intern!, z: 0.3 }, 1, 5);
      hold(game, {}, INTERN.safeTime + 0.1);
      if (!game.intern) break;
    }
    expect(game.intern).toBeNull();
    expect(find(game, "internDies")).toHaveLength(1);
    expect(game.hasMetIntern).toBe(true);
  });
});
