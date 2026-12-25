/* The bridge that collapses, and the fall. */

import { describe, expect, it } from "vitest";
import { createGame, updateGame } from "./game";
import { isFreeFalling } from "./shaft";
import { enterSpecialFloor } from "./specialFloors";
import { addRobot, FRAME, hold } from "./testRoom";
import { TestPlayer } from "./testPlayer";
import type { Game, GameEvent, SpecialFloor } from "./types";
import { SHAFT } from "./specialConfig";

function enter(special: SpecialFloor): Game {
  const game = createGame(7, 1);
  enterSpecialFloor(game, special);
  game.events = [];
  return game;
}

const happened = (game: Game, type: GameEvent["type"]) =>
  game.events.some((event) => event.type === type);

describe("the bridge", () => {
  it("holds until the player is halfway, then falls apart", () => {
    const game = enter("shaft");
    hold(game, { forward: 1 }, 3.5);
    expect(game.shaft!.brokenAt).toBeNull();
    expect(game.player.isOnGround).toBe(true);
    hold(game, { forward: 1 }, 4);
    expect(happened(game, "plateFalls")).toBe(true);
    expect(happened(game, "bridgeBreaks")).toBe(true);
    expect(isFreeFalling(game)).toBe(true);
    expect(game.status).toBe("playing");
  });

  it("can't be crossed with the hook either", () => {
    const game = enter("shaft");
    game.player.x = SHAFT.breaksAt - 1;
    hold(game, { forward: 1 }, 0.5);
    hold(game, { hook: true, forward: 1 }, 3);
    expect(isFreeFalling(game)).toBe(true);
  });

  it("doesn't kill somebody who jumps off", () => {
    const game = enter("shaft");
    game.player.x = 10;
    hold(game, { sideways: 1 }, 3);
    expect(isFreeFalling(game)).toBe(true);
    expect(game.player.health).toBeGreaterThan(0);
  });
});

describe("the fall", () => {
  function fall(): Game {
    const game = enter("shaft");
    game.player.x = 10;
    hold(game, { sideways: 1 }, 2);
    expect(isFreeFalling(game)).toBe(true);
    return game;
  }

  it("keeps the player where they can shoot, and moves the walls", () => {
    const game = fall();
    game.player.health = 1_000_000;
    hold(game, {}, 5);
    expect(Math.abs(game.player.z)).toBeLessThan(SHAFT.floatRange + 0.1);
    expect(game.shaft!.fallen).toBeGreaterThan(50);
  });

  it("throws robots out of the walls that can be shot", () => {
    const game = fall();
    game.player.health = 1_000_000;
    hold(game, {}, 12);
    expect(happened(game, "wallBursts")).toBe(true);
    expect(game.robots.length).toBeGreaterThan(0);
    expect(game.robots.length).toBeLessThanOrEqual(SHAFT.maxRobots);
    game.robots = [];
    const drone = addRobot(game, "drone", game.player.x + 3, game.player.y);
    drone.z = game.player.z + 0.3;
    drone.health = 10;
    /* A robot's number decides how high it floats. This one is straight ahead. */
    drone.id = 1003;
    game.player.angle = 0;
    game.player.pitch = 0;
    hold(game, { weapon: "stapler", attack: true }, 1.5);
    expect(drone.health).toBeLessThanOrEqual(0);
  });

  it("ends in the snow, alive", () => {
    const game = fall();
    const testPlayer = new TestPlayer();
    for (let time = 0; time < SHAFT.duration + 8 && game.special === "shaft"; time += FRAME) {
      game.player.health = 100;
      updateGame(game, testPlayer.play(game, FRAME), FRAME);
    }
    expect(happened(game, "landsInSnow")).toBe(true);
    expect(game.special).toBe("snow");
    expect(game.shaft).toBeNull();
    expect(game.player.isOnGround).toBe(true);
  });
});
