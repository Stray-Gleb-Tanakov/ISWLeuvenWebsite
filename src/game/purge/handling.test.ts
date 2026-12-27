/* The weapons have weight: everything takes time, and nothing can be done twice at once. */

import { describe, expect, it } from "vitest";
import { isReady } from "./handling";
import { GUNS, HANDS, STRIKES, WEIGHTS } from "./handlingConfig";
import { addRobot, aimAndFire, blow, createEmptyRoom, FRAME, hold, press } from "./testRoom";
import { spreadOf } from "./guns";
import type { Game, GameEvent } from "./types";

const happened = (game: Game, type: GameEvent["type"]) => game.events.filter((event) => event.type === type).length;

function holdGun(gun: "stapler" | "shredder" | "ping", loaded = 1): Game {
  const game = createEmptyRoom();
  Object.assign(game.player, { weapon: gun, weapons: ["cutter", gun] });
  game.player.hands.loaded[GUNS[gun].ammo] = loaded;
  return game;
}

describe("a gun", () => {
  it("doesn't fire from the hip: whoever is too close gets pushed away with it instead", () => {
    const game = holdGun("stapler");
    const robot = addRobot(game, "walker", 6.5, 5.5);
    press(game, { attack: true });
    hold(game, {}, STRIKES.shove.time);
    expect(happened(game, "shoot")).toBe(0);
    expect(game.player.hands.loaded.staples).toBe(1);
    expect(robot.maxHealth - robot.health).toBeLessThan(20);
  });

  it("has to come up first, and gets steadier the longer it's held still", () => {
    const game = holdGun("stapler");
    hold(game, { raise: true }, WEIGHTS.stapler.raiseTime * 0.5);
    expect(isReady(game.player)).toBe(false);
    hold(game, { raise: true }, WEIGHTS.stapler.raiseTime * 0.6);
    expect(isReady(game.player)).toBe(true);
    const wide = spreadOf(game, "stapler");
    hold(game, { raise: true }, GUNS.stapler.steadyTime + 0.1);
    const narrow = spreadOf(game, "stapler");
    expect(narrow).toBeLessThan(wide / 4);
    hold(game, { raise: true, turn: 0.05 }, 0.3);
    expect(spreadOf(game, "stapler")).toBeGreaterThan(narrow * 2);
  });

  it("isn't shaken by a mouse that pushes against the end of the view", () => {
    const game = holdGun("stapler");
    hold(game, { raise: true, look: 0.2 }, 1);
    hold(game, { raise: true, look: 0.05 }, GUNS.stapler.steadyTime + 0.2);
    expect(game.player.hands.steady).toBe(1);
  });

  it("kicks the view up, and not all of it comes back by itself", () => {
    const game = holdGun("shredder");
    aimAndFire(game);
    hold(game, {}, 2);
    expect(game.player.pitch).toBeGreaterThan(GUNS.shredder.kick * 0.3);
    expect(game.player.pitch).toBeLessThan(GUNS.shredder.kick);
  });

  it("needs the lever between two shots", () => {
    const game = holdGun("stapler", 2);
    aimAndFire(game);
    press(game, { raise: true });
    press(game, { raise: true, attack: true });
    expect(happened(game, "shoot")).toBe(1);
    hold(game, { raise: true }, GUNS.stapler.leverTime);
    press(game, { raise: true, attack: true });
    expect(happened(game, "shoot")).toBe(2);
  });

  it("is loaded by hand, and nobody can shoot meanwhile", () => {
    const game = holdGun("stapler", 0);
    game.player.ammo.staples = 4;
    press(game, { reload: true });
    hold(game, { raise: true, attack: true }, GUNS.stapler.reloadTime * 0.7);
    expect(happened(game, "shoot")).toBe(0);
    expect(game.player.hands.loaded.staples).toBe(0);
    hold(game, {}, GUNS.stapler.reloadTime * 0.5);
    expect(game.player.hands.loaded.staples).toBe(4);
    expect(game.player.ammo.staples).toBe(0);
  });

  it("the shredder takes one cartridge at a time, and the ping has to charge", () => {
    const shredder = holdGun("shredder", 0);
    shredder.player.ammo.toner = 2;
    press(shredder, { reload: true });
    hold(shredder, {}, GUNS.shredder.reloadTime + 0.1);
    expect(shredder.player.hands.loaded.toner).toBe(1);
    const ping = holdGun("ping");
    aimAndFire(ping);
    expect(happened(ping, "shoot")).toBe(0);
    hold(ping, { raise: true }, GUNS.ping.chargeTime + 0.1);
    expect(happened(ping, "shoot")).toBe(1);
  });
});

describe("the paper cutter", () => {
  it("hits in the middle of the swing and not when the button is pressed", () => {
    const game = createEmptyRoom();
    const robot = addRobot(game, "walker", 6.6, 5.5);
    press(game, { attack: true });
    expect(robot.health).toBe(robot.maxHealth);
    hold(game, {}, STRIKES.swing.hitsAt * STRIKES.swing.time + 0.1);
    expect(robot.health).toBeLessThan(robot.maxHealth);
  });

  it("costs breath, most of all from above, and out of breath everything takes longer", () => {
    const game = createEmptyRoom();
    press(game, { attack: true });
    expect(game.player.breath).toBeLessThan(1);
    expect(STRIKES.blow.breath).toBeGreaterThan(STRIKES.swing.breath);
    const timeToHit = (isOutOfBreath: boolean) => {
      const room = createEmptyRoom();
      const robot = addRobot(room, "walker", 6.6, 5.5);
      Object.assign(room.player, { isOutOfBreath, breath: isOutOfBreath ? 0 : 1 });
      press(room, { attack: true });
      let time = 0;
      for (; robot.health === robot.maxHealth && time < 2; time += FRAME) press(room, {});
      return time;
    };
    expect(timeToHit(true)).toBeGreaterThan(timeToHit(false) * 1.2);
  });

  it("a blow stops whoever gets it for a moment", () => {
    const game = createEmptyRoom();
    const robot = addRobot(game, "walker", 6.8, 5.5, { stunTime: 0, cooldown: 99, health: 900, maxHealth: 900 });
    hold(game, { raise: true }, WEIGHTS.cutter.raiseTime + 0.05);
    robot.stunTime = 0;
    press(game, { raise: true, attack: true });
    hold(game, { raise: true }, STRIKES.blow.time * STRIKES.blow.hitsAt + 0.1);
    expect(robot.stunTime).toBeGreaterThan(0.2);
  });

  it("can't miss what is right at the player's feet, wherever they look", () => {
    const game = createEmptyRoom();
    const robot = addRobot(game, "crawler", 5.3, 5.5);
    blow(game);
    expect(robot.health).toBeLessThan(robot.maxHealth);
  });
});

it("nobody walks at full speed with a raised weapon", () => {
  const distanceWith = (raise: boolean) => {
    const game = createEmptyRoom();
    hold(game, { forward: 1, raise }, 2);
    return game.player.x - 5.5;
  };
  expect(distanceWith(true)).toBeLessThan(distanceWith(false) * 0.85);
});

it("changing the weapon takes a moment", () => {
  const game = createEmptyRoom();
  press(game, { weapon: "stapler" });
  expect(game.player.weapon).toBe("cutter");
  hold(game, {}, HANDS.switchTime + 0.05);
  expect(game.player.weapon).toBe("stapler");
});
