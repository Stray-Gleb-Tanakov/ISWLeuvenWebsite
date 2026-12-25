/* The dark, the vents, the new robots, the waves and ISW-Chan's comments on the player's aim. */

import { describe, expect, it } from "vitest";
import { FIREWALL_SHIELD, PLAYER, TORCH, VENTS, WAVES } from "./config";
import { damageRobot } from "./damage";
import { createGame } from "./game";
import { countStepsTo } from "./geometry";
import { DARK } from "./level";
import { takeItem } from "./player";
import { addRobot, createEmptyRoom, hold, press, unaware } from "./testRoom";
import { isLitByTorch, isTorchWorking } from "./torch";
import type { Game, GameEvent, Vent } from "./types";
import { sendWave } from "./waves";

const awake = { stunTime: 0 };

function countEvents(game: Game, type: GameEvent["type"]): number {
  return game.events.filter((event) => event.type === type).length;
}

describe("the flashlight", () => {
  it("runs out, stays off, and charges while it's off", () => {
    const game = createEmptyRoom();
    game.player.battery = 5;
    hold(game, {}, 5 / TORCH.drainPerSecond + 0.2);
    expect(isTorchWorking(game)).toBe(false);
    expect(countEvents(game, "torchEmpty")).toBe(1);

    press(game, { torch: true });
    expect(isTorchWorking(game)).toBe(false);

    hold(game, {}, 8 / TORCH.chargePerSecond);
    press(game, { torch: true });
    expect(isTorchWorking(game)).toBe(true);
  });

  it("only lights up a small circle where the player points it", () => {
    const game = createEmptyRoom();
    const ahead = { x: 10, y: 5.5, z: 0.6 };
    expect(isLitByTorch(game, ahead)).toBe(true);
    expect(isLitByTorch(game, { ...ahead, y: 8.5 })).toBe(false);
    expect(isLitByTorch(game, { ...ahead, x: 2 })).toBe(false);
    game.player.pitch = 0.8;
    expect(isLitByTorch(game, ahead)).toBe(false);
  });

  it("gets a new battery from the floor, but not when it's full", () => {
    const game = createEmptyRoom();
    expect(takeItem(game, "battery")).toBe(false);
    game.player.battery = 10;
    expect(takeItem(game, "battery")).toBe(true);
    expect(game.player.battery).toBe(10 + TORCH.batteryItem);
    expect(game.player.battery).toBeLessThanOrEqual(PLAYER.maxBattery);
  });

  it("matters: most of every floor is dark, but never the first room", () => {
    for (let floor = 0; floor < 5; floor++) {
      const game = createGame(42, floor);
      const { level, player } = game;
      const open = [...level.light].filter((_, index) => {
        return level.tiles[Math.floor(index / level.width)][index % level.width] === ".";
      });
      const dark = open.filter((light) => light < DARK * 2);
      expect(dark.length / open.length).toBeGreaterThan(0.4);
      const firstRoom = level.light[Math.floor(player.y) * level.width + Math.floor(player.x)];
      expect(firstRoom).toBeGreaterThan(0.1);
    }
  });
});

describe("vents", () => {
  /* On the wall behind the player's back. */
  function addVentBehind(game: Game): Vent {
    const vent: Vent = {
      x: 1.5,
      y: 5.5,
      z: VENTS.height,
      wallX: 0,
      wallY: 5,
      state: "closed",
      timeLeft: 0,
      crawlers: 1,
    };
    game.vents = [vent];
    game.nextAmbushAt = 0;
    return vent;
  }

  it("rattle first, then something jumps down and bites the player from behind", () => {
    const game = createEmptyRoom();
    const vent = addVentBehind(game);
    press(game, {});
    expect(vent.state).toBe("rattling");
    expect(game.robots).toHaveLength(0);

    hold(game, {}, VENTS.rattleTime + 0.1);
    expect(vent.state).toBe("open");
    expect(game.robots.map((robot) => robot.kind)).toEqual(["crawler"]);
    expect(game.robots[0].z).toBeGreaterThan(1);

    hold(game, {}, 3);
    expect(game.robots[0].z).toBeLessThan(0.5);
    expect(countEvents(game, "bite")).toBeGreaterThan(0);
    expect(game.player.health).toBeLessThan(100);
  });

  it("stay shut while the player looks at them", () => {
    const game = createEmptyRoom();
    const vent = addVentBehind(game);
    game.player.angle = Math.PI;
    hold(game, {}, 2);
    expect(vent.state).toBe("closed");
  });

  it("hold crawlers that don't dare to come close through the light", () => {
    const closestDistance = (torchOn: boolean) => {
      const game = createEmptyRoom();
      game.player.torchOn = torchOn;
      const crawler = addRobot(game, "crawler", 12, 5.5, awake);
      let closest = Infinity;
      for (let step = 0; step < 90; step++) {
        press(game, { turn: Math.atan2(crawler.y - 5.5, crawler.x - 5.5) - game.player.angle });
        closest = Math.min(closest, Math.hypot(crawler.x - 5.5, crawler.y - 5.5));
      }
      return closest;
    };
    expect(closestDistance(false)).toBeLessThan(1);
    expect(closestDistance(true)).toBeGreaterThan(1.5);
  });
});

describe("the new robots", () => {
  it("Firewall stops shots from the front until its wall falls apart", () => {
    const game = createEmptyRoom();
    const firewall = addRobot(game, "firewall", 9, 5.5, { stunTime: 0, facing: Math.PI });
    const behind = { x: 12, y: 5.5 };
    damageRobot(game, firewall, 10, "staple", game.player);
    expect(firewall.health).toBe(firewall.maxHealth);
    damageRobot(game, firewall, 10, "staple", behind);
    expect(firewall.health).toBeLessThan(firewall.maxHealth);

    const healthBefore = firewall.health;
    firewall.stunTime = 0;
    damageRobot(game, firewall, FIREWALL_SHIELD, "staple", game.player);
    expect(countEvents(game, "firewallBreaks")).toBe(1);
    damageRobot(game, firewall, 10, "staple", game.player);
    expect(firewall.health).toBeLessThan(healthBefore);
  });

  it("vending machine lobs cans that land where the player stands", () => {
    const game = createEmptyRoom();
    addRobot(game, "vending", 13, 5.5, { ...awake, cooldown: 0 });
    hold(game, {}, 4);
    expect(countEvents(game, "explosion")).toBeGreaterThanOrEqual(3);
    expect(game.player.health).toBeLessThan(100);
  });

  it("projector burns whoever stays in the blue line, and misses whoever dashes out", () => {
    const healthAfter = (dashes: boolean) => {
      const game = createEmptyRoom();
      const projector = addRobot(game, "projector", 15, 5.5, { ...awake, cooldown: 0 });
      while (countEvents(game, "beamFires") === 0) {
        const mustDodge = dashes && projector.windup > 0 && projector.windup < 0.25;
        press(game, { sideways: mustDodge ? 1 : 0, dash: mustDodge });
      }
      return game.player.health;
    };
    expect(healthAfter(false)).toBeLessThan(100);
    expect(healthAfter(true)).toBe(100);
  });

  it("mice bite", () => {
    const game = createEmptyRoom();
    for (const y of [4, 5, 6, 7]) addRobot(game, "mouse", 10, y, awake);
    hold(game, {}, 4);
    expect(countEvents(game, "bite")).toBeGreaterThan(2);
  });
});

describe("waves", () => {
  it("come from where the player can't see them, already hunting", () => {
    const game = createGame(3, 2);
    game.robots = [];
    game.events = [];
    game.stepsToPlayer = countStepsTo(game.level, game.player);
    sendWave(game, 5);
    expect(game.robots).toHaveLength(5);
    expect(game.robots.every((robot) => robot.awareness === "hunting")).toBe(true);
    expect(countEvents(game, "waveComes")).toBe(1);
  });

  it("stop when there are already too many hunters", () => {
    const game = createGame(3, 0);
    game.robots = [];
    for (let count = 0; count < 20; count++) sendWave(game, 5);
    expect(game.robots).toHaveLength(WAVES.maxHunters);
  });
});

describe("aim", () => {
  it("is mocked after four misses in a row, and a hit starts over", () => {
    const game = createEmptyRoom();
    game.player.weapon = "stapler";
    const shoot = (times: number) => {
      const { staples } = game.player.ammo;
      while (game.player.ammo.staples > staples - times) press(game, { attack: true });
      hold(game, {}, 0.5);
    };
    shoot(3);
    expect(countEvents(game, "shotMissed")).toBe(0);
    shoot(1);
    expect(countEvents(game, "shotMissed")).toBe(1);

    addRobot(game, "walker", 8, 5.5);
    shoot(1);
    expect(game.missStreak).toBe(0);
    expect(game.shotsHit).toBe(1);
    expect(game.shotsFired).toBe(5);
  });

  it("isn't judged for stabbing", () => {
    const game = createEmptyRoom();
    addRobot(game, "sweeper", 6.5, 5.5, unaware);
    hold(game, { attack: true }, 1);
    expect(game.shotsFired).toBe(0);
  });
});
