/* NEXUS: blind, seven years alone, and nobody can break him. */

import { describe, expect, it } from "vitest";
import { makeNoise } from "./awareness";
import { NEXUS, NEXUS_FLOOR } from "./config";
import { damageRobot } from "./damage";
import { createGame } from "./game";
import { distanceBetween } from "./geometry";
import { isSolid } from "./level";
import { breakerInReach, breakersOut } from "./nexus";
import { decideAboutNexus, hold, press, switchOffNexus } from "./testRoom";
import type { Game, Robot } from "./types";

function enterChamber(seed = 3): { game: Game; nexus: Robot } {
  const game = createGame(seed, NEXUS_FLOOR);
  game.player.torchOn = false;
  return { game, nexus: game.robots[0] };
}

const happened = (game: Game, type: string) => game.events.filter((event) => event.type === type).length;

describe("the chamber", () => {
  it("has a breaker on every side that can be reached from the floor", () => {
    const { game } = enterChamber();
    for (const { x, y, angle } of NEXUS.breakers) {
      expect(isSolid(game.level, x - Math.cos(angle) * 0.2, y - Math.sin(angle) * 0.2)).toBe(true);
      const place = { x: x + Math.cos(angle) * 0.6, y: y + Math.sin(angle) * 0.6, z: 0 };
      Object.assign(game.player, { ...place, angle: angle + Math.PI });
      expect(isSolid(game.level, game.player.x, game.player.y)).toBe(false);
      expect(breakerInReach(game)).not.toBeNull();
    }
  });

  it("gets darker with every one of them, and after the last one he lies down", () => {
    const { game, nexus } = enterChamber();
    const [before] = game.level.light;
    switchOffNexus(game);
    expect(breakersOut(game)).toBe(NEXUS.breakers.length);
    expect(happened(game, "breakerPulled")).toBe(NEXUS.breakers.length);
    expect(game.level.light[0]).toBeLessThan(before * 0.3);
    expect(nexus.action).toBe("down");
    const { x } = nexus;
    makeNoise(game, game.player, 13);
    hold(game, {}, 2);
    expect(nexus.x).toBe(x);
  });
});

describe("his ears", () => {
  it("find whoever makes a loud noise: he growls first, and then he runs at that place", () => {
    const { game, nexus } = enterChamber();
    Object.assign(nexus, { x: 10.5, y: 6.5 });
    const noise = { x: 17.5, y: 6.5 };
    makeNoise(game, noise, 8);
    expect(nexus.action).toBe("crouch");
    expect(happened(game, "nexusGrowls")).toBe(1);
    hold(game, { crouch: true }, NEXUS.crouchTime + 0.05);
    expect(nexus.action).toBe("charge");
    const before = distanceBetween(nexus, noise);
    hold(game, { crouch: true }, 0.5);
    expect(distanceBetween(nexus, noise)).toBeLessThan(before - 2);
  });

  it("only make him lift his head for something faint, the first time", () => {
    const { game, nexus } = enterChamber();
    Object.assign(nexus, { x: 13.5, y: 5.5 });
    const faint = { x: 15.5, y: 5.5 };
    makeNoise(game, faint, 2);
    expect(nexus.action).toBe("listen");
    makeNoise(game, faint, 2);
    expect(nexus.action).toBe("crouch");
  });

  it("don't find somebody who sneaks past, not even with the light on", () => {
    const { game, nexus } = enterChamber();
    Object.assign(game.player, { x: 4.5, y: 14.5, torchOn: true });
    Object.assign(nexus, { x: 22, y: 5.5, patrolGoal: null });
    hold(game, { crouch: true, forward: 1 }, 1.5);
    expect(happened(game, "nexusGrowls")).toBe(0);
    expect(game.player.health).toBe(100);
  });
});

it("he can't be broken, and whoever hits him has told him where they are", () => {
  const { game, nexus } = enterChamber();
  Object.assign(game.player, { x: 13.5, y: 15.5 });
  const { health } = nexus;
  damageRobot(game, nexus, 99_999, "ping", game.player);
  expect(nexus.health).toBe(health);
  expect(nexus.action).toBe("crouch");
});

it("he sits when somebody tells him to, for a moment", () => {
  const { game, nexus } = enterChamber();
  press(game, { sit: true });
  expect(nexus.action).toBe("sit");
  const { x } = nexus;
  hold(game, { crouch: true }, NEXUS.sitTime * 0.8);
  expect(nexus.x).toBe(x);
  hold(game, { crouch: true }, NEXUS.sitTime * 0.4);
  expect(nexus.action).not.toBe("sit");
  press(game, { sit: true });
  expect(nexus.action, "not twice in a row").not.toBe("sit");
});

it.each([true, false])("when he's down the player decides what happens to him. pat him: %s", (spare) => {
  const { game } = enterChamber();
  switchOffNexus(game);
  decideAboutNexus(game, spare);
  /* It isn't over yet: see wayUp.test.ts. */
  expect(game.status).toBe("playing");
  expect(game.wayUp).not.toBeNull();
  expect(game.sparedNexus).toBe(spare);
});
