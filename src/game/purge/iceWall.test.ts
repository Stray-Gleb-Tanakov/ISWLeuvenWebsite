/* The ICE on the third floor, and the radiators that melt it. */

import { describe, expect, it } from "vitest";
import { damageRobot } from "./damage";
import { takeDayOff } from "./dayOff";
import { createGame } from "./game";
import { distanceBetween } from "./geometry";
import { ICE, ICE_PIECES, VALVE } from "./iceConfig";
import { lightInTheCold, theIce } from "./iceCold";
import { breakIce, howAwake, isSmashable, jerkAt, thicknessOf } from "./iceWall";
import { carryOn, packRun } from "./savedRun";
import { addRobot, createEmptyRoom, hold, press } from "./testRoom";
import type { Game, GameEvent } from "./types";
import { Voice } from "./voice";
import { climbTo } from "./wayUp";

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
    /* It needs a moment. But it isn't any thinner: nobody beats it by hugging it. */
    hold(game, {}, 1);
    expect(game.stuckToIce).toBeNull();
    expect(thicknessOf(robot)).toBeGreaterThan(0.9);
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
    const arrives = { type: "iceArrives", isAgain: false, x: 0, y: 0 } as const;
    expect(voice.react(game, { ...arrives, hasPlayerInside: true })).toContain("your jacket");
    expect(voice.react(game, { ...arrives, hasPlayerInside: false })).not.toContain("your jacket");
  });
});

describe("there's no end to it", () => {
  it("can't be beaten with a blade alone, but steam finishes it in seconds", () => {
    const { game, robot } = meetIce(3);
    robot.cooldown = Infinity;
    for (let swing = 0; swing < 100; swing++) {
      damageRobot(game, robot, 58, "blade", game.player, 0);
      hold(game, {}, 0.8);
    }
    expect(thicknessOf(robot)).toBeGreaterThan(0.9);
    expect(happened(game, "iceShrugs")).toBeLessThan(2);

    game.props.push({ kind: "valve", x: robot.x + 0.6, y: robot.y, angle: 0, openedAt: game.time });
    hold(game, {}, VALVE.steamFor - 0.5);
    expect(isSmashable(robot)).toBe(true);
    /* And without any heat it freezes again. */
    game.props = [];
    hold(game, {}, 20);
    expect(isSmashable(robot)).toBe(false);
  });

  it("is a lot faster while nobody looks", () => {
    const distanceAfter = (angle: number) => {
      const { game, robot } = meetIce(6);
      game.player.angle = angle;
      const from = robot.x;
      hold(game, {}, 2.3);
      return from - robot.x;
    };
    expect(distanceAfter(Math.PI)).toBeGreaterThan(distanceAfter(0) * 1.25);
  });

  it("freezes again after somebody has smashed it, but not forever", () => {
    const game = createGame(3, ICE.floor);
    Object.assign(game, { nextAmbushAt: Infinity, fansOffUntil: Infinity });
    let visits = 0;
    for (let round = 0; round < ICE.visits + 2; round++) {
      game.robots = [];
      for (let second = 0; second < ICE.growsAgainAfter + 10 && !theIce(game); second++) hold(game, {}, 1);
      const ice = theIce(game);
      if (!ice) continue;
      visits++;
      breakIce(game, ice);
    }
    expect(visits).toBe(ICE.visits);
  });

  it("finds somebody again who has left it behind", () => {
    const game = createGame(3, ICE.floor);
    game.robots = [];
    game.nextAmbushAt = Infinity;
    hold(game, {}, ICE.arrivesAfter + 1);
    const ice = theIce(game)!;
    ice.cooldown = Infinity;
    const steps = [...game.stepsToPlayer];
    const furthest = steps.indexOf(Math.max(...steps));
    Object.assign(ice, { x: (furthest % game.level.width) + 0.5, y: Math.floor(furthest / game.level.width) + 0.5 });
    const before = distanceBetween(ice, game.player);
    hold(game, {}, ICE.findsAgainAfter + 1);
    expect(distanceBetween(ice, game.player)).toBeLessThan(before);
  });

  it("comes in easy mode too, but not on the way up", () => {
    const easy = createGame(3, ICE.floor);
    takeDayOff(easy, { word: "x", everybodyDies: false });
    hold(easy, {}, ICE.arrivesAfter + 2);
    expect(theIce(easy)).not.toBeNull();

    const game = createGame(3, ICE.floor);
    game.wayUp = { startedAt: 0, dog: null, hasBadge: false };
    climbTo(game, ICE.floor);
    hold(game, {}, ICE.arrivesAfter + 2);
    expect(theIce(game)).toBeNull();
  });

  it("empties the flashlight, and puts out the lamps where it has been", () => {
    const { game, robot } = meetIce(2);
    robot.cooldown = Infinity;
    game.level.light.fill(0.3);
    game.player.torchOn = true;
    const { battery } = game.player;
    hold(game, {}, 3);
    const lost = battery - game.player.battery;
    game.robots = [];
    const later = game.player.battery;
    hold(game, {}, 3);
    expect(lost).toBeGreaterThan((later - game.player.battery) * 2);
    expect(Math.min(...game.level.light)).toBeLessThan(0.05);
    expect(lightInTheCold(game)).toBe(1);
  });
});

describe("letting go", () => {
  it("happens in the dark, and then it's somewhere else", () => {
    const game = createGame(3, ICE.floor);
    game.robots = [];
    game.nextAmbushAt = Infinity;
    hold(game, {}, ICE.arrivesAfter + 1);
    const ice = theIce(game)!;
    const { x, y, angle } = game.player;
    Object.assign(ice, { x: x + Math.cos(angle) * 0.8, y: y + Math.sin(angle) * 0.8, facing: angle + Math.PI });
    hold(game, {}, 0.5);
    expect(game.stuckToIce).not.toBeNull();
    hold(game, { use: true }, ICE.tearTime + 0.1);
    expect(game.stuckToIce).toBeNull();
    expect(game.torchDeadUntil).toBeGreaterThan(game.time);
    hold(game, {}, ICE.darkFor);
    expect(distanceBetween(ice, game.player)).toBeGreaterThan(5);
    expect(happened(game, "iceLeaves")).toBe(1);
    expect(game.torchDeadUntil).toBe(0);
  });
});

describe("what makes it worse", () => {
  it("opens its eyes and breathes once somebody is stuck, and not before", () => {
    const { game } = meetIce(0.7);
    /* They are watching already, but not with their eyes wide open. */
    expect(howAwake(game)).toBeLessThan(0.75);
    expect(howAwake(meetIce(5).game)).toBe(0);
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
