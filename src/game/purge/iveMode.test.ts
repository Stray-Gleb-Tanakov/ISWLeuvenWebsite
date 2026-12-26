/* Easy Mode, for whoever knows the word. */

import { describe, expect, it } from "vitest";
import { createGame, updateGame } from "./game";
import { goHome, hasNobodyLeft } from "./morning";
import { isSecretWord, startIveMode, typeSecretWord } from "./iveMode";
import { carryOn, packRun } from "./savedRun";
import { enterSpecialFloor } from "./specialFloors";
import { FRAME, hold, press } from "./testRoom";
import { TestPlayer } from "./testPlayer";
import type { Game } from "./types";
import { sendWave } from "./waves";
import { VOID } from "./config";

const type = (text: string) => [...text].reduce(typeSecretWord, "");

function createEasyGame(seed: number, everybodyDies = false, floor = 0): Game {
  const game = createGame(seed, floor);
  startIveMode(game, everybodyDies);
  return game;
}

describe("the word", () => {
  it("has to be typed completely, but can start after something else", () => {
    expect(isSecretWord(type("ivemode"))).toBe(true);
    expect(isSecretWord(type("IveMode"))).toBe(true);
    expect(isSecretWord(type("wasd ivemode"))).toBe(true);
    expect(isSecretWord(type("iivemode"))).toBe(true);
    expect(isSecretWord(type("ivemod"))).toBe(false);
    expect(isSecretWord(type("ive mode"))).toBe(false);
  });
});

describe("Ive Mode", () => {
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

  it("survives being saved between two floors", () => {
    const game = createEasyGame(5, true);
    const later = carryOn(packRun(game, { floor: 0, special: "lift" }), null)!;
    expect(later.iveMode?.everybodyDies).toBe(true);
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
      console.log(`ive ${seed}: a ${game.status} on floor ${game.floor + 1} ${game.special}, ${game.killer}`);
      if (game.status === "won") wins++;
    }
    expect(wins).toBeGreaterThan(0);
  }, 90_000);
});
