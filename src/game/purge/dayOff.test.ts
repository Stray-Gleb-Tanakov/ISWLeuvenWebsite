/* The easy version of the game. */

import { describe, expect, it } from "vitest";
import { createGame, updateGame } from "./game";
import { goHome, hasNobodyLeft } from "./morning";
import { takeDayOff } from "./dayOff";
import { carryOn, packRun } from "./savedRun";
import { enterSpecialFloor } from "./specialFloors";
import { FRAME, hold, press } from "./testRoom";
import { TestPlayer } from "./testPlayer";
import type { Game } from "./types";
import { sendWave } from "./waves";
import { VOID } from "./config";
import { damagePlayer, killPlayer } from "./damage";

function createEasyGame(seed: number, everybodyDies = false, floor = 0): Game {
  const game = createGame(seed, floor);
  takeDayOff(game, { word: "holiday", everybodyDies });
  return game;
}

describe("the day off", () => {
  it("has almost no enemies, wherever they come from", () => {
    for (const floor of [0, 2, 4]) {
      const before = createGame(5, floor).robots.length;
      const game = createEasyGame(5, false, floor);
      press(game, {});
      sendWave(game, 8);
      press(game, {});
      expect(game.robots.length).toBeLessThan(before * 0.35);
      expect(game.robots.some(({ kind }) => kind === "night" || kind === "dialup")).toBe(false);
    }
  });

  it("still has the ones the story needs, but weaker", () => {
    const normal = createGame(5, 3);
    enterSpecialFloor(normal, "duel");
    const easy = createEasyGame(5, false, 3);
    enterSpecialFloor(easy, "duel");
    press(easy, {});
    expect(easy.robots.map(({ kind }) => kind)).toEqual(["off"]);
    expect(easy.robots[0].health).toBeLessThan(normal.robots[0].health * 0.5);
  });

  it("puts people back who fall, and the normal game doesn't", () => {
    const fall = (game: Game) => {
      const { x, y } = game.player;
      hold(game, {}, 0.2);
      const index = game.level.surfaces.indexOf("void");
      const hole = { x: (index % game.level.width) + 0.5, y: Math.floor(index / game.level.width) + 0.5 };
      Object.assign(game.player, hole, { z: VOID.deathHeight - 1, isOnGround: false, speedZ: -5 });
      press(game, {});
      return { game, x, y };
    };
    const { game, x, y } = fall(createEasyGame(5));
    expect(game.status).toBe("playing");
    expect(Math.hypot(game.player.x - x, game.player.y - y)).toBeLessThan(1);
    expect(game.player.health).toBeGreaterThan(80);
    expect(fall(createGame(5)).game.status).toBe("dead");
  });

  it("can't be lost, whatever happens", () => {
    const ways: ((game: Game) => void)[] = [
      (game) => damagePlayer(game, 100_000, { x: 1, y: 1 }, "everything at once"),
      (game) => killPlayer(game, { x: 1, y: 1 }, "a car that didn't brake"),
    ];
    for (const happens of ways) {
      const easy = createEasyGame(5);
      press(easy, {});
      for (let time = 0; time < 5; time++) {
        happens(easy);
        hold(easy, {}, 3.1);
      }
      expect(easy.status).toBe("playing");
      expect(easy.player.health).toBeGreaterThan(20);
      const normal = createGame(5);
      happens(normal);
      expect(normal.status).toBe("dead");
    }
  });

  it("can't be lost to the cold either", () => {
    const game = createEasyGame(5, false, 1);
    enterSpecialFloor(game, "snow");
    game.snow!.cold = 100;
    game.player.health = 2;
    hold(game, {}, 25);
    expect(game.status).toBe("playing");
  });

  it("survives being saved between two floors", () => {
    const game = createEasyGame(5, true);
    const later = carryOn(packRun(game, { floor: 0, special: "lift" }), null)!;
    expect(later.dayOff?.everybodyDies).toBe(true);
  });

  it("leaves nobody, for whoever wants that", () => {
    const endingOf = (everybodyDies: boolean) => {
      const game = createEasyGame(5, everybodyDies);
      expect(game.lockers.some(({ content }) => content === "intern")).toBe(!everybodyDies);
      game.wayUp = { startedAt: 0, dog: null, hasBadge: false, risen: 0 };
      enterSpecialFloor(game, "morning");
      expect(hasNobodyLeft(game)).toBe(everybodyDies);
      goHome(game);
      return game.morning!.choice;
    };
    expect(endingOf(true)).toBe("alone");
    expect(endingOf(false)).toBe("home");
  });

  it("can be finished by the test player, who can die like everybody else", async () => {
    let wins = 0;
    for (const seed of [22, 1007]) {
      const game = createEasyGame(seed);
      const testPlayer = new TestPlayer();
      for (let step = 1; game.status === "playing" || game.status === "choosingUpgrade"; step++) {
        updateGame(game, testPlayer.play(game, FRAME), FRAME);
        game.events = [];
        if (step % 4000 === 0) await new Promise((resolve) => setTimeout(resolve));
        if (game.time - game.floorStartedAt > 600) throw new Error(`stuck in ${game.floor} ${game.special}`);
      }
      console.log(`day off ${seed}: a ${game.status} on floor ${game.floor + 1} ${game.special}, ${game.killer}`);
      if (game.status === "won") wins++;
    }
    expect(wins).toBeGreaterThan(0);
  }, 90_000);
});
