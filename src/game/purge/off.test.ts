/* The duel with OFF. */

import { describe, expect, it } from "vitest";
import { damageRobot } from "./damage";
import { createGame, updateGame } from "./game";
import { angleTo, distanceBetween } from "./geometry";
import { isDecoy } from "./off";
import { robotCentre } from "./robotBody";
import { enterSpecialFloor } from "./specialFloors";
import { FRAME, hold, press } from "./testRoom";
import { TestPlayer } from "./testPlayer";
import { areLampsOff, isLitByTorch } from "./torch";
import type { Game, GameEvent, Robot } from "./types";
import { OFF } from "./specialConfig";

function enterDuel(): { game: Game; off: Robot } {
  const game = createGame(7, 3);
  enterSpecialFloor(game, "duel");
  game.events = [];
  return { game, off: game.robots[0] };
}

const count = (game: Game, type: GameEvent["type"]) =>
  game.events.filter((event) => event.type === type).length;

function turnTo(game: Game, target: Robot) {
  game.player.angle = angleTo(game.player, target);
  game.player.pitch = 0;
}

describe("OFF", () => {
  it("is never where the light is", () => {
    const { game, off } = enterDuel();
    for (let time = 0; time < 4; time += FRAME) {
      press(game, { turn: 0.03 });
      if (off.stunTime > 0) break;
      expect(isLitByTorch(game, robotCentre(off))).toBe(false);
    }
  });

  it("can't be hurt in the light", () => {
    const { game, off } = enterDuel();
    turnTo(game, off);
    off.x = game.player.x + 2;
    off.y = game.player.y;
    turnTo(game, off);
    damageRobot(game, off, 100, "blade", game.player);
    expect(off.health).toBe(off.maxHealth);
    game.player.torchOn = false;
    damageRobot(game, off, 100, "blade", game.player);
    expect(off.health).toBe(off.maxHealth - 100);
  });

  function waitForClick(game: Game) {
    for (let time = 0; time < 10 && count(game, "offClicks") === 0; time += FRAME) press(game, {});
  }

  it("clicks, and then strikes from behind", () => {
    const { game } = enterDuel();
    waitForClick(game);
    expect(count(game, "offClicks")).toBe(1);
    expect(game.player.health).toBe(100);
    hold(game, {}, OFF.clickTimes[0] + OFF.lungeTime);
    expect(game.player.health).toBeLessThan(100);
  });

  it("freezes when it is lit up after the click, and is weaker then", () => {
    const { game, off } = enterDuel();
    waitForClick(game);
    turnTo(game, off);
    press(game, {});
    expect(count(game, "offCaught")).toBe(1);
    expect(off.stunTime).toBeGreaterThan(1);
    expect(distanceBetween(off, game.player)).toBeLessThan(OFF.stunDistance + 0.5);
    const before = off.health;
    game.player.torchOn = false;
    damageRobot(game, off, 50, "blade", game.player);
    expect(before - off.health).toBeCloseTo(50 * OFF.stunMultiplier);
  });

  it("brings copies that are only eyes", () => {
    const { game, off } = enterDuel();
    game.player.torchOn = false;
    damageRobot(game, off, off.maxHealth * 0.4, "blade", game.player);
    const decoys = game.robots.filter(isDecoy);
    expect(decoys).toHaveLength(OFF.decoys[1]);
    damageRobot(game, decoys[0], 1, "blade", game.player);
    press(game, {});
    expect(game.robots.filter(isDecoy)).toHaveLength(OFF.decoys[1] - 1);
  });

  it("is only a dark room in the end", () => {
    const { game, off } = enterDuel();
    expect(areLampsOff(game)).toBe(true);
    game.player.torchOn = false;
    damageRobot(game, off, off.maxHealth * 2, "blade", game.player);
    hold(game, {}, 0.1);
    expect(game.robots).toHaveLength(0);
    expect(areLampsOff(game)).toBe(false);
    expect(game.liftPowered).toBe(true);
    expect(game.level.light[30]).toBeGreaterThan(0.3);
  });

  it("can be beaten, and the lift goes on to the fifth floor", () => {
    const { game } = enterDuel();
    const testPlayer = new TestPlayer();
    for (let time = 0; time < 240 && game.special === "duel"; time += FRAME) {
      game.player.health = 1_000_000;
      updateGame(game, testPlayer.play(game, FRAME), FRAME);
      game.events = [];
    }
    expect(game.special).toBeNull();
    expect(game.floor).toBe(4);
  });
});
