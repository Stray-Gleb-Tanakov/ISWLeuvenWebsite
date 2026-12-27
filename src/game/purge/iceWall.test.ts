/* The ICE on the third floor, and the radiators that melt it. */

import { describe, expect, it } from "vitest";
import { damageRobot } from "./damage";
import { takeDayOff } from "./dayOff";
import { createGame } from "./game";
import { distanceBetween } from "./geometry";
import { ICE, ICE_PIECES, VALVE } from "./iceConfig";
import { breakIce, howAwake, isSmashable, jerkAt, theIce, thicknessOf } from "./iceWall";
import { carryOn, packRun } from "./savedRun";
import { addRobot, createEmptyRoom, hold, press } from "./testRoom";
import type { Game, GameEvent } from "./types";
import { Voice } from "./voice";

const happened = (game: Game, type: GameEvent["type"]) => game.events.filter((event) => event.type === type).length;

function meetIce(distance: number) {
  const game = createEmptyRoom();
  game.floor = ICE.floor;
  game.player.hasSuit = true;
  const robot = addRobot(game, "ice", game.player.x + distance, game.player.y, { stunTime: 0, cooldown: 0 });
  Object.assign(robot, { facing: Math.PI, awareness: "hunting" });
  game.player.angle = 0;
  return { game, robot };
}

describe("the ICE", () => {
  it("comes in out of sight a while after the player, once, and only on the third floor", () => {
    const game = createGame(3, ICE.floor);
    game.robots = [];
    game.nextAmbushAt = Infinity;
    hold(game, {}, ICE.arrivesAfter - 1);
    expect(theIce(game)).toBeNull();
    hold(game, {}, 2);
    expect(happened(game, "iceArrives")).toBe(1);
    expect(distanceBetween(theIce(game)!, game.player)).toBeGreaterThan(5);
    for (const floor of [0, 1, 3, 4]) expect(createGame(3, floor).iceArrivesAt).toBe(Infinity);
  });

  it("holds on to whoever touches it, until they pull themselves off", () => {
    const { game, robot } = meetIce(1.6);
    hold(game, {}, 1);
    expect(game.stuckToIce).not.toBeNull();
    const { x } = game.player;
    hold(game, { forward: -1, run: true }, 0.5);
    expect(game.player.x).toBeCloseTo(x, 1);
    hold(game, { use: true }, ICE.tearTime + 0.1);
    expect(game.stuckToIce).toBeNull();
    expect(game.player.health).toBe(100 - ICE.tearDamage);
    /* It needs a moment, and it's a bit thinner now. */
    hold(game, {}, 1);
    expect(game.stuckToIce).toBeNull();
    expect(thicknessOf(robot)).toBeLessThan(0.95);
  });

  it("keeps whoever stays, but not in easy mode", () => {
    const { game } = meetIce(0.7);
    hold(game, {}, ICE.freezeTime + 0.3);
    expect(game.status).toBe("dead");
    expect(game.killer).toContain("the ICE");
    expect(happened(game, "playerFrozen")).toBe(1);
    expect(game.bodyFall?.isFrozen).toBe(true);

    const easy = meetIce(0.7);
    takeDayOff(easy.game, { word: "x", everybodyDies: false });
    easy.game.stuckToIce = { time: 0, tornFor: 0 };
    easy.game.robots = [easy.robot];
    hold(easy.game, {}, ICE.freezeTime + 1);
    expect(easy.game.status).toBe("playing");
  });

  it("doesn't get anybody who hangs on a rope, or stands beside it", () => {
    const { game, robot } = meetIce(0.75);
    const place = { x: game.player.x, y: game.player.y, z: 0 };
    game.rope.hanging = { edge: place, from: place, climbed: 0, pull: 0 };
    press(game, {});
    expect(game.stuckToIce).toBeNull();
    const beside = meetIce(0);
    beside.game.player.y = robot.y + ICE.halfWidth + 0.3;
    hold(beside.game, {}, 1 / 30);
    expect(beside.game.stuckToIce).toBeNull();
  });

  it("is a block that nobody can walk into, from behind or from the side", () => {
    for (const [ahead, beside] of [[-0.5, 0], [-0.8, 0.3], [-0.3, 0.8], [0, -0.85]]) {
      const { game, robot } = meetIce(0);
      robot.cooldown = 99;
      const { player } = game;
      Object.assign(robot, { x: 10, y: 5.5 });
      /* It looks to the west. */
      Object.assign(player, { x: robot.x - ahead, y: robot.y - beside });
      hold(game, {}, 0.1);
      const isBesideIt = Math.abs(player.y - robot.y) > ICE.halfWidth;
      const isOutside = isBesideIt || player.x > robot.x + 0.9 || player.x < robot.x - ICE.toFront;
      expect(isOutside, `${ahead} ahead, ${beside} beside`).toBe(true);
      expect(game.stuckToIce).toBeNull();
    }
  });

  it("only cares about heat, and when it's thin it can be smashed", () => {
    const { game, robot } = meetIce(5);
    robot.cooldown = 99;
    damageRobot(game, robot, 200, "shred", game.player);
    expect(thicknessOf(robot)).toBeGreaterThan(0.95);

    game.props = [{ kind: "valve", x: robot.x, y: robot.y + 1, angle: -Math.PI / 2 }];
    const cold = thicknessOf(robot);
    hold(game, {}, 1);
    const warm = thicknessOf(robot);
    expect(cold - warm).toBeCloseTo(ICE.meltsNearRadiator, 1);
    game.props[0].openedAt = game.time;
    hold(game, {}, 3);
    expect(warm - thicknessOf(robot)).toBeGreaterThan(ICE.meltsInSteam * 2.8);
    hold(game, {}, VALVE.steamFor - 3);
    expect(isSmashable(robot)).toBe(true);
    expect(happened(game, "iceIsThin")).toBe(1);

    damageRobot(game, robot, 9999, "blade", game.player);
    hold(game, {}, 0.1);
    expect(theIce(game)).toBeNull();
    expect(happened(game, "iceShatters")).toBe(1);
    expect(game.items.length).toBeGreaterThan(3);
    /* A piece for everybody in there, and nobody gets up. */
    expect(game.wrecks.filter(({ isStill, ice }) => isStill && ice)).toHaveLength(ICE_PIECES.length);
    hold(game, {}, 60);
    expect(game.robots).toHaveLength(0);
  });

  it("has the last player in it, whose things fall out, also after a break", () => {
    const { game, robot } = meetIce(3);
    breakIce(game, robot);
    const usual = game.items.length;
    const other = meetIce(3);
    other.game.isInTheIce = true;
    const save = packRun(other.game, { floor: ICE.floor, special: null });
    expect(carryOn(save, null)!.isInTheIce).toBe(true);
    breakIce(other.game, other.robot);
    expect(other.game.items.length).toBeGreaterThan(usual);
    expect(other.game.isInTheIce).toBe(false);
    const voice = new Voice(() => 0);
    const arrives = { type: "iceArrives", x: 0, y: 0 } as const;
    expect(voice.react(game, { ...arrives, hasPlayerInside: true })).toContain("your jacket");
    expect(voice.react(game, { ...arrives, hasPlayerInside: false })).not.toContain("your jacket");
  });
});

describe("what makes it worse", () => {
  it("opens its eyes and breathes once somebody is stuck, and not before", () => {
    const { game } = meetIce(0.7);
    expect(howAwake(game)).toBe(0);
    hold(game, {}, ICE.wakesAfter);
    expect(happened(game, "iceBreathes")).toBe(0);
    hold(game, {}, ICE.wakesIn + 0.1);
    expect(howAwake(game)).toBe(1);
    expect(happened(game, "iceBreathes")).toBe(1);
    /* And then there is still time to get away. */
    expect(ICE.wakesAfter + ICE.wakesIn + ICE.tearTime).toBeLessThan(ICE.freezeTime);
  });

  it("moves in jerks, but on average it's as fast as before", () => {
    const steps = Array.from({ length: 600 }, (_, step) => jerkAt((step / 600) * ICE.creaksEvery));
    const average = steps.reduce((sum, speed) => sum + speed, 0) / steps.length;
    expect(average).toBeCloseTo(1, 1);
    expect(Math.min(...steps)).toBeGreaterThan(0.2);
    expect(Math.max(...steps)).toBeGreaterThan(2);
  });

  it("knocks from the inside now and then", () => {
    const { game, robot } = meetIce(6);
    robot.cooldown = 99;
    hold(game, {}, ICE.creaksEvery * ICE.knocksEvery * 2 + 0.1);
    expect(happened(game, "iceKnocks")).toBe(2);
  });
});

describe("a valve", () => {
  it("gives steam for a while, and then needs time to fill up again", () => {
    const game = createEmptyRoom();
    const { x, y } = game.player;
    game.props = [{ kind: "valve", x: x + 0.7, y, angle: Math.PI }];
    game.player.angle = 0;
    press(game, { use: true });
    expect(happened(game, "valveOpens")).toBe(1);
    hold(game, {}, 1);
    expect(happened(game, "steam")).toBeGreaterThan(3);
    press(game, { use: true });
    expect(happened(game, "valveOpens")).toBe(1);
    expect(happened(game, "valveIsEmpty")).toBe(1);
    hold(game, {}, VALVE.refillsIn);
    press(game, { use: true });
    expect(happened(game, "valveOpens")).toBe(2);
  });

  it("is there six times on the third floor, and nowhere else", () => {
    const count = (floor: number) => createGame(3, floor).props.filter(({ kind }) => kind === "valve").length;
    expect([0, 1, 2, 3, 4].map(count)).toEqual([0, 0, VALVE.radiators, 0, 0]);
  });
});
