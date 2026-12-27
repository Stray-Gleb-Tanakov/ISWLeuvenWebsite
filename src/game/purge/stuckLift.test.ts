/* Two minutes in a lift with a technician on the roof. */

import { describe, expect, it } from "vitest";
import { createGame, updateGame } from "./game";
import { distanceBetween } from "./geometry";
import { goDown } from "./specialFloors";
import { findTechnician, LIFT_CENTRE } from "./stuckLift";
import { FRAME, hold, press } from "./testRoom";
import { TestPlayer } from "./testPlayer";
import type { Game, GameEvent } from "./types";
import { STUCK_LIFT } from "./specialConfig";

function enterLift(): Game {
  const game = createGame(5, 0);
  goDown(game);
  expect(game.special).toBe("lift");
  game.events = [];
  return game;
}

const happened = (game: Game, type: GameEvent["type"]) =>
  game.events.some((event) => event.type === type);

/* Until he is on the roof. Nobody answers the phone. */
function waitForTechnician(): Game {
  const game = enterLift();
  game.player.health = 1_000_000;
  hold(game, {}, STUCK_LIFT.rideTime + STUCK_LIFT.firstCallAfter + STUCK_LIFT.ringTime + 1);
  expect(findTechnician(game)).not.toBeNull();
  return game;
}

describe("the stuck lift", () => {
  it("rides, stops, rings, and then something lands", () => {
    const game = enterLift();
    hold(game, {}, STUCK_LIFT.rideTime - 0.5);
    expect(happened(game, "liftStops")).toBe(false);
    hold(game, {}, 1);
    expect(happened(game, "liftStops")).toBe(true);
    hold(game, {}, STUCK_LIFT.firstCallAfter);
    expect(happened(game, "phoneRings")).toBe(true);
    expect(happened(game, "roofLands")).toBe(false);

    const [phone] = game.phones;
    Object.assign(game.player, { x: phone.x - 0.6, y: phone.y + 0.6, angle: -Math.PI / 4 });
    press(game, { use: true });
    const call = game.events.find((event) => event.type === "phoneAnswered");
    expect(call).toMatchObject({ line: expect.stringContaining("technician") });
    hold(game, {}, STUCK_LIFT.landsAfterCall + 0.5);
    expect(happened(game, "roofLands")).toBe(true);
  });

  it("leans to where the weight is", () => {
    const game = waitForTechnician();
    const lift = game.stuckLift!;
    const technician = findTechnician(game)!;
    const averageLean = (x: number, y: number) => {
      let total = 0;
      let steps = 0;
      for (let time = 0; time < 8; time += FRAME) {
        Object.assign(technician, { x, y: LIFT_CENTRE.y + y });
        lift.technician!.action = "listening";
        lift.technician!.actionTime = 5;
        lift.time = 1;
        Object.assign(game.player, { x: LIFT_CENTRE.x, y: LIFT_CENTRE.y });
        press(game, {});
        total += lift.leanX;
        steps++;
      }
      return total / steps;
    };
    expect(averageLean(3.7, 0)).toBeGreaterThan(0.03);
    expect(averageLean(1.3, 0)).toBeLessThan(-0.03);
  });

  it("slips when the player stands on the same side, and not on the other side", () => {
    const slipsWith = (playerX: number) => {
      const game = waitForTechnician();
      const lift = game.stuckLift!;
      const technician = findTechnician(game)!;
      lift.slips = 0;
      for (let time = 0; time < 6; time += FRAME) {
        Object.assign(technician, { x: 3.7, y: 2.5 });
        lift.technician!.action = "listening";
        lift.technician!.actionTime = 5;
        Object.assign(game.player, { x: playerX, y: 2.5, speedX: 0, speedY: 0 });
        press(game, {});
      }
      return lift.slips;
    };
    expect(slipsWith(3.7)).toBeGreaterThan(0);
    expect(slipsWith(1.4)).toBe(0);
  });

  it("has a technician who comes to noise, but not to somebody who sneaks", () => {
    const stabsNear = (crouch: boolean) => {
      const game = waitForTechnician();
      let hits = 0;
      let turn = 0;
      for (let time = 0; time < 40; time += FRAME) {
        game.stuckLift!.time = 1;
        game.events = [];
        findTechnician(game)!.health = 420;
        /* Up and down along the west side. */
        turn = Math.floor(time / 0.4) % 2;
        game.player.angle = turn === 0 ? -Math.PI / 2 : Math.PI / 2;
        press(game, { forward: 1, crouch });
        const stab = game.events.find((event) => event.type === "roofStabs");
        if (stab?.type === "roofStabs" && distanceBetween(stab, game.player) < 0.9) hits++;
      }
      return hits;
    };
    expect(stabsNear(false)).toBeGreaterThan(stabsNear(true) + 2);
  });

  it("lets the player cut his leg, and tears the ceiling when he is hurt", () => {
    const game = waitForTechnician();
    const technician = findTechnician(game)!;
    game.stuckLift!.technician!.action = "aiming";
    game.stuckLift!.technician!.actionTime = 0.05;
    Object.assign(technician, { x: 3.5, y: 2.5 });
    Object.assign(game.player, { x: 2.3, y: 2.5, angle: 0, weapon: "cutter" });
    hold(game, { attack: true }, 1);
    expect(technician.health).toBeLessThan(technician.maxHealth);
    technician.health = technician.maxHealth * 0.4;
    hold(game, {}, 3);
    expect(happened(game, "roofTears")).toBe(true);
    expect(Math.max(...game.level.ceilings)).toBeGreaterThan(5);
  });

  it("falls when it's over, and opens on floor 2", () => {
    const game = waitForTechnician();
    findTechnician(game)!.health = 0;
    hold(game, {}, STUCK_LIFT.lastRingTime + STUCK_LIFT.fallTime + 1);
    expect(happened(game, "roofGone")).toBe(true);
    expect(happened(game, "brakesOff")).toBe(true);
    expect(happened(game, "liftArrives")).toBe(true);
    expect(game.special).toBe("lift");
    Object.assign(game.player, { x: 2.5, y: 2.5, angle: 0 });
    /* In boots that takes a moment. */
    hold(game, { forward: 1 }, 1.8);
    expect(game.special).toBeNull();
    expect(game.floor).toBe(1);
    expect(game.stuckLift).toBeNull();
  });

  it("ends by itself, and the test player gets through", () => {
    const game = enterLift();
    const testPlayer = new TestPlayer();
    let damage = 0;
    for (let time = 0; time < 170 && game.special === "lift"; time += FRAME) {
      const before = game.player.health;
      updateGame(game, testPlayer.play(game, FRAME), FRAME);
      damage += Math.max(0, before - game.player.health);
      game.player.health = 100;
      game.events = [];
    }
    console.log(`the test player took ${Math.round(damage)} damage in ${Math.round(game.time)} s`);
    expect(game.floor).toBe(1);
    expect(game.special).toBeNull();
  });
});
