/* The Intern and the dog walk along without standing in anybody, and without twitching. */

import { describe, expect, it } from "vitest";
import { createDog } from "./dog";
import { createGame, updateGame } from "./game";
import { angleDifference, distanceBetween } from "./geometry";
import { createIntern } from "./intern";
import { isSolid } from "./level";
import { gapTo } from "./solidBoxes";
import { solidThingsIn } from "./solidThings";
import { enterSpecialFloor } from "./specialFloors";
import { createEmptyRoom, FRAME, hold } from "./testRoom";
import { TestPlayer } from "./testPlayer";
import type { Dog, Game, Input, Intern, Prop } from "./types";
import { climbTo } from "./wayUp";

const DOG_APART = 0.68;
const INTERN_APART = 0.44;

function walkWithBoth(): { game: Game; dog: Dog; intern: Intern } {
  const game = createEmptyRoom();
  const { x, y } = game.player;
  const dog = createDog({ x: x - 1.6, y, z: 0 });
  game.wayUp = { startedAt: 0, dog, hasBadge: false };
  game.intern = createIntern(game, { x: x - 1, y: y + 1 });
  return { game, dog, intern: game.intern };
}

/* Runs step by step, and looks at everybody after each of them. */
function watch(game: Game, input: Partial<Input>, seconds: number, look: () => void) {
  for (let time = 0; time < seconds; time += FRAME) {
    hold(game, input, FRAME);
    look();
  }
}

describe("the Intern and the dog", () => {
  it("never stand in the player or in each other, also when somebody walks right at them", () => {
    const { game, dog, intern } = walkWithBoth();
    const look = () => {
      expect(distanceBetween(dog, game.player)).toBeGreaterThan(DOG_APART);
      expect(distanceBetween(intern, game.player)).toBeGreaterThan(INTERN_APART);
      expect(distanceBetween(intern, dog)).toBeGreaterThan(INTERN_APART);
    };
    watch(game, { forward: 1 }, 2, look);
    watch(game, {}, 1, look);
    for (const other of [dog, intern, dog]) {
      game.player.angle = Math.atan2(other.y - game.player.y, other.x - game.player.x);
      watch(game, { forward: 1, run: true }, 1.2, look);
      watch(game, { forward: -1 }, 0.7, look);
    }
  });

  it("don't twitch between standing and walking", () => {
    const { game, dog, intern } = walkWithBoth();
    let changes = 0;
    let before = [dog.isMoving, intern.isMoving];
    const look = () => {
      const now = [dog.isMoving, intern.isMoving];
      changes += now.filter((isMoving, index) => isMoving !== before[index]).length;
      before = now;
    };
    /* Across the room, a stop, and back again: both of them start and stop twice. */
    watch(game, { forward: 1 }, 4, look);
    watch(game, {}, 2, look);
    game.player.angle = Math.PI;
    watch(game, { forward: 1 }, 4, look);
    watch(game, {}, 2, look);
    expect(changes).toBeLessThanOrEqual(10);
    expect(changes).toBeGreaterThan(2);
  });

  it("turn around instead of looking the other way all at once", () => {
    const { game, dog, intern } = walkWithBoth();
    let [dogLooked, internLooked] = [dog.facing ?? 0, intern.angle];
    let isFirst = true;
    const look = () => {
      if (!isFirst) {
        expect(angleDifference(dog.facing!, dogLooked)).toBeLessThan(0.45);
        expect(angleDifference(intern.angle, internLooked)).toBeLessThan(0.45);
      }
      isFirst = false;
      [dogLooked, internLooked] = [dog.facing!, intern.angle];
    };
    watch(game, { forward: 1 }, 2, look);
    game.player.angle = Math.PI;
    watch(game, { forward: 1 }, 3, look);
  });

  it("walk around furniture", () => {
    const { game, dog, intern } = walkWithBoth();
    const desks = [8, 10.4, 12.8].map((x): Prop => ({ kind: "fallenDesk", x, y: 5.4, angle: 0 }));
    game.props = desks;
    game.player.y = 7;
    watch(game, { forward: 1 }, 4, () => {
      for (const thing of solidThingsIn(game)) {
        expect(gapTo(thing, dog)).toBeGreaterThan(0.05);
        expect(gapTo(thing, intern)).toBeGreaterThan(0.05);
      }
    });
    expect(distanceBetween(dog, game.player)).toBeLessThan(3);
  });

  it("arrive next to the player and not inside of them", () => {
    for (let floor = 0; floor < 5; floor++) {
      const game = createGame(7, floor);
      const dog = createDog(game.player);
      game.intern = createIntern(game, game.player);
      game.wayUp = { startedAt: 0, dog, hasBadge: false };
      climbTo(game, floor);
      expect(distanceBetween(dog, game.player)).toBeGreaterThan(DOG_APART);
      expect(isSolid(game.level, dog.x, dog.y)).toBe(false);
      hold(game, {}, 0.5);
      expect(distanceBetween(game.intern, game.player)).toBeGreaterThan(INTERN_APART);
    }
  });

  it("keep up all the way home", () => {
    const game = createGame(5, 0);
    const dog = createDog(game.player);
    game.intern = createIntern(game, game.player);
    game.wayUp = { startedAt: 0, dog, hasBadge: false };
    enterSpecialFloor(game, "morning");
    const testPlayer = new TestPlayer();
    let furthest = 0;
    let closest = Infinity;
    for (let time = 0; time < 40; time += FRAME) {
      updateGame(game, testPlayer.play(game, FRAME), FRAME);
      if (time < 3) continue;
      furthest = Math.max(furthest, distanceBetween(dog, game.player));
      closest = Math.min(closest, distanceBetween(dog, game.player), distanceBetween(game.intern!, game.player));
    }
    expect(furthest).toBeLessThan(7);
    expect(closest).toBeGreaterThan(INTERN_APART);
  });
});
