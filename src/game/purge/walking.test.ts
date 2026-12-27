/* Walking. */

import { describe, expect, it } from "vitest";
import { footstepLoudness } from "./awareness";
import { FLOOR_COUNT, WALK } from "./config";
import { createGame } from "./game";
import { createOldBuilding } from "./ruins";
import { createEmptyRoom, hold, placeBlock, press } from "./testRoom";
import type { Game } from "./types";

function createOldRoom(): Game {
  const game = createEmptyRoom();
  game.level.old = createOldBuilding(game.level, 1);
  return game;
}

/* Tiles per second, after getting up to speed. */
function speedWith(input: Parameters<typeof press>[1]): number {
  const game = createOldRoom();
  game.player.x = 9;
  hold(game, input, 0.8);
  return Math.hypot(game.player.speedX, game.player.speedY);
}

describe("on two feet", () => {
  it("running is faster than walking, and walking is faster than sneaking or going backwards", () => {
    const walk = speedWith({ forward: 1 });
    expect(walk).toBeCloseTo(WALK.speed, 1);
    expect(speedWith({ forward: 1, run: true })).toBeCloseTo(WALK.runSpeed, 1);
    expect(speedWith({ forward: 1, crouch: true })).toBeLessThan(walk * 0.7);
    expect(speedWith({ forward: -1 })).toBeLessThan(walk * 0.8);
    expect(speedWith({ forward: -1, run: true }), "nobody runs backwards").toBeLessThan(walk * 0.8);
  });

  it("nobody is fast at once", () => {
    const game = createOldRoom();
    press(game, { forward: 1, run: true });
    expect(Math.hypot(game.player.speedX, game.player.speedY)).toBeLessThan(1);
  });

  it("runs until there's no breath left, pants, and can run again after a while", () => {
    const game = createOldRoom();
    const { player } = game;
    let seconds = 0;
    for (; !player.isOutOfBreath && seconds < 20; seconds += 0.1) {
      hold(game, { forward: 1, run: true }, 0.1);
      if (player.x > 17) player.x = 3;
    }
    expect(seconds).toBeGreaterThan(4);
    expect(seconds).toBeLessThan(8);
    player.x = 3;
    game.events = [];
    hold(game, { forward: 1, run: true }, 1.5);
    expect(Math.hypot(player.speedX, player.speedY)).toBeLessThan(WALK.speed * 1.1);
    expect(game.events.some(({ type }) => type === "pants")).toBe(true);
    hold(game, {}, WALK.canRunAgainFrom / WALK.breathBack);
    expect(player.isOutOfBreath).toBe(false);
  });

  it("running is loud, sneaking is silent", () => {
    const loudnessWith = (input: Parameters<typeof press>[1]) => {
      const game = createOldRoom();
      hold(game, input, 0.8);
      return footstepLoudness(game);
    };
    const walk = loudnessWith({ forward: 1 });
    expect(loudnessWith({ forward: 1, run: true })).toBeGreaterThan(walk * 2);
    expect(loudnessWith({ forward: 1, crouch: true })).toBe(0);
  });

  it("a jump is still high enough for a table", () => {
    const game = createOldRoom();
    placeBlock(game.level, 7, 5, 0.45);
    hold(game, { forward: 1 }, 0.4);
    press(game, { forward: 1, jump: true });
    hold(game, { forward: 1 }, 0.6);
    expect(game.player.z).toBeCloseTo(0.45, 1);
    expect(game.player.breath).toBeLessThan(1);
  });

  it("leg day makes the breath last a third longer", () => {
    const breathAfter = (upgrades: Game["player"]["upgrades"]) => {
      const game = createOldRoom();
      Object.assign(game.player, { upgrades, x: 3 });
      hold(game, { forward: 1, run: true }, 3);
      return 1 - game.player.breath;
    };
    expect(breathAfter(["legDay"])).toBeLessThan(breathAfter([]) * 0.8);
  });
});

describe("the floors", () => {
  it("only have a few robots, and every one of them is a problem", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      for (let floor = 0; floor < FLOOR_COUNT; floor++) {
        const { robots } = createGame(seed, floor);
        /* The people on hold don't count. They were there first. */
        const others = robots.filter(({ call }) => !call);
        expect(others.length, `floor ${floor}`).toBeLessThanOrEqual(12);
        expect(others.length, `floor ${floor}`).toBeGreaterThanOrEqual(2);
      }
    }
  });
});
