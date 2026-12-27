/* The cable on the suit: one fall per floor. */

import { describe, expect, it } from "vitest";
import { VOID } from "./config";
import { enterFloor } from "./floors";
import { hasRope, ROPE } from "./rope";
import { surfaceAt, tileIndex } from "./level";
import { addRobot, createEmptyRoom, hold, press, unaware } from "./testRoom";
import type { Game } from "./types";

/* A room with a hole behind the player's nose. */
function createRoomWithHole(hasSuit = true): Game {
  const game = createEmptyRoom();
  game.floor = 2;
  game.player.hasSuit = hasSuit;
  for (let y = 1; y < 10; y++) {
    for (let x = 7; x <= 13; x++) {
      game.level.floors[tileIndex(game.level, x, y)] = VOID.floor;
      game.level.surfaces[tileIndex(game.level, x, y)] = "void";
    }
  }
  hold(game, {}, 0.3);
  return game;
}

const count = (game: Game, type: string) => game.events.filter((event) => event.type === type).length;

function climbOut(game: Game) {
  hold(game, { forward: 1 }, ROPE.pulls * ROPE.pullTime + 0.3);
}

describe("the rope", () => {
  it("catches the first fall, and the player has to pull themselves back up", () => {
    const game = createRoomWithHole();
    hold(game, { forward: 1 }, 2.6);
    expect(game.rope.hanging).not.toBeNull();
    expect(game.status).toBe("playing");
    expect(game.player.health).toBeLessThan(100);
    const { z } = game.player;
    climbOut(game);
    expect(game.rope.hanging).toBeNull();
    expect(game.player.z).toBeGreaterThan(z + 2);
    expect(surfaceAt(game.level, game.player.x, game.player.y)).not.toBe("void");
    expect(count(game, "ropePull")).toBe(ROPE.pulls);
    expect(count(game, "ropeTears")).toBe(1);
    /* With the button still down they would walk right back in. */
    hold(game, { forward: 1 }, 2);
    expect(game.player.isOnGround).toBe(true);
    press(game, {});
    game.player.angle = Math.PI;
    const { x } = game.player;
    hold(game, { forward: 1 }, 0.5);
    expect(game.player.x).toBeLessThan(x);
  });

  it("doesn't catch the second one on the same floor, and there's a new one on the next", () => {
    const game = createRoomWithHole();
    hold(game, { forward: 1 }, 2.6);
    climbOut(game);
    press(game, {});
    expect(hasRope(game)).toBe(false);
    hold(game, { forward: 1 }, 6);
    expect(game.status).toBe("dead");
    expect(game.killer).toBe("the void");
    const other = createRoomWithHole();
    other.rope.isTorn = true;
    enterFloor(other, 3);
    expect(hasRope(other)).toBe(true);
  });

  it("isn't there without the suit: then a fall is the end", () => {
    const game = createRoomWithHole(false);
    hold(game, { forward: 1 }, 5);
    expect(game.status).toBe("dead");
  });

  it("slips a bit while the player rests, and everybody close by can hear every pull", () => {
    const game = createRoomWithHole();
    const robot = addRobot(game, "drone", 2.5, 5.5, { ...unaware, facing: Math.PI });
    game.player.torchOn = false;
    hold(game, { forward: 1 }, 2.4);
    hold(game, { forward: 1 }, 0.5);
    const { climbed } = game.rope.hanging!;
    hold(game, {}, 1);
    expect(game.rope.hanging!.climbed).toBeLessThan(climbed);
    hold(game, { forward: 1 }, 2.5);
    expect(robot.awareness).not.toBe("asleep");
    expect(robot.suspicion > 0 || robot.awareness === "hunting").toBe(true);
  });

  it("nobody swings anything while they hang there", () => {
    const game = createRoomWithHole();
    hold(game, { forward: 1 }, 2.6);
    game.events = [];
    press(game, { attack: true });
    hold(game, {}, 1);
    expect(count(game, "swing")).toBe(0);
  });
});
