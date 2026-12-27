/* Metal doors, the sealed room, and ISW-Chan's deals and tricks. */

import { describe, expect, it } from "vitest";
import { updateChanDoors } from "./chanDoors";
import { runCommand } from "./commands";
import { TERMINAL } from "./config";
import { acceptDeal, dealText } from "./deals";
import { createGame } from "./game";
import { countStepsFrom, countStepsTo, stepsAt } from "./geometry";
import { generateLevel } from "./levelGenerator";
import { floorAt, isSolid, isVoid, tileAt, tileIndex, type MetalDoor } from "./level";
import { canShutWithoutTrapping, closeAtOnce, moveMetalDoor, setGap } from "./metalDoors";
import { addRobot, createEmptyRoom, hold, press } from "./testRoom";
import { Voice } from "./voice";
import type { DealKind, Game } from "./types";

/* A wall across the test room at x = 12, with an open metal door in it. */
function addDoor(game: Game, hasWayAround = false): MetalDoor {
  /* Next to the player, so nobody counts as locked in. */
  game.terminals = [{ ...game.terminals[0], x: 5.5, y: 4.5 }];
  const { level } = game;
  for (let y = 1; y < 10; y++) {
    const isOpen = y === 5 || y === 6 || (hasWayAround && y === 1);
    level.tiles[y] = level.tiles[y].slice(0, 12) + (isOpen ? "." : "#") + level.tiles[y].slice(13);
  }
  const tiles = [
    { x: 12, y: 5 },
    { x: 12, y: 6 },
  ];
  const door: MetalDoor = { number: 3, tiles, state: "open", gap: 0 };
  level.metalDoors = [door];
  setGap(level, door, 10);
  return door;
}

function useTerminal(game: Game, usesLeft: number = TERMINAL.uses) {
  game.terminals = [{ x: 6.3, y: 5.5, usesLeft, hasOffered: true }];
  press(game, { use: true });
}

describe("metal doors", () => {
  it("close, block the way, and open again", () => {
    const game = createEmptyRoom();
    const door = addDoor(game);
    moveMetalDoor(game, door, false);
    hold(game, {}, 1);
    expect(door.state).toBe("closed");
    expect(isSolid(game.level, 12, 5)).toBe(true);
    moveMetalDoor(game, door, true);
    hold(game, {}, 2);
    expect(door.state).toBe("open");
    expect(tileAt(game.level, 12, 5)).toBe(".");
  });

  it("open again when somebody is locked in, whoever shut them", () => {
    const game = createEmptyRoom();
    const door = addDoor(game);
    /* The terminal is on the other side. */
    game.terminals[0].x = 15.5;
    moveMetalDoor(game, door, false);
    hold(game, {}, 4);
    expect(door.state).toBe("open");
    expect(game.events.some(({ type }) => type === "chanMovesDoor")).toBe(true);

    /* A lift only helps when it has power. */
    game.exit = { x: 3, y: 3 };
    game.liftPowered = false;
    moveMetalDoor(game, door, false);
    hold(game, {}, 4);
    expect(door.state).toBe("open");
    game.liftPowered = true;
    game.exit = { x: 3, y: 3 };
    game.player.x = 9.5;
    moveMetalDoor(game, door, false);
    hold(game, {}, 4);
    expect(door.state).toBe("closed");
  });

  it("never lock anybody in on a real floor, even with all of them shut", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const game = createGame(seed, 2);
      game.robots = [];
      game.nextAmbushAt = Infinity;
      game.nightShiftArrivesAt = Infinity;
      const { level, player } = game;
      for (const [room] of level.metalDoors.map(({ tiles }) => tiles)) {
        for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const place = { x: room.x + x * 2 + 0.5, y: room.y + y * 2 + 0.5 };
          if (isSolid(level, place.x, place.y) || isVoid(level, place.x, place.y)) continue;
          for (const door of level.metalDoors) closeAtOnce(level, door);
          Object.assign(player, place, { z: floorAt(level, place.x, place.y), health: 1_000_000 });
          hold(game, {}, 3);
          const steps = countStepsFrom(level, player);
          const canLeave = game.terminals.some((terminal) => stepsAt(level, steps, terminal) >= 0);
          expect(canLeave, `seed ${seed} at ${place.x}, ${place.y}`).toBe(true);
        }
      }
    }
  });

  it("can't be broken by anything", () => {
    const game = createEmptyRoom();
    const door = addDoor(game);
    moveMetalDoor(game, door, false);
    hold(game, {}, 1);
    game.player.x = 11.2;
    game.player.weapons = ["cutter", "stapler", "shredder", "ping"];
    game.player.ammo = { staples: 90, toner: 24, pings: 18 };
    for (const weapon of game.player.weapons) hold(game, { weapon, attack: true }, 3);
    expect(door.state).toBe("closed");
    expect(game.events).toContainEqual({ type: "metalDoorHit", number: 3 });
  });

  it("crush robots, but not the player", () => {
    const game = createEmptyRoom();
    const door = addDoor(game);
    const robot = addRobot(game, "walker", 12.5, 5.5);
    moveMetalDoor(game, door, false);
    hold(game, {}, 1);
    expect(game.robots).not.toContain(robot);
    expect(game.events).toContainEqual(
      expect.objectContaining({ type: "robotKilled", method: "door" }),
    );

    moveMetalDoor(game, door, true);
    hold(game, {}, 2);
    game.player.x = 12.5;
    moveMetalDoor(game, door, false);
    hold(game, {}, 2);
    expect(game.player.health).toBe(100);
    expect(door.state).toBe("open");
  });

  it("listen to a terminal, even an empty one", () => {
    const game = createEmptyRoom();
    const door = addDoor(game);
    moveMetalDoor(game, door, false);
    hold(game, {}, 1);
    useTerminal(game, 0);
    expect(runCommand(game, "doors").join()).toContain("door 3  SHUT");
    expect(runCommand(game, "scan").join()).toContain("not enough power");
    runCommand(game, "open 3");
    hold(game, {}, 2);
    expect(door.state).toBe("open");
  });
});

describe("levels", () => {
  it("mostly have a sealed room, with a fuse behind closed doors", () => {
    let sealedRooms = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const { sealedRoom } = generateLevel(seed);
      if (sealedRoom) sealedRooms++;
    }
    expect(sealedRooms).toBeGreaterThan(18);
  });

  it("always have a terminal that can be reached while a fuse can't", () => {
    let unreachable = 0;
    for (let seed = 1; seed <= 24; seed++) {
      /* Only on the third floor there is something important behind a metal door. */
      const game = createGame(seed * 13, 2);
      const steps = countStepsTo(game.level, game.player);
      const canReach = ({ x, y }: { x: number; y: number }) => {
        return steps[tileIndex(game.level, x, y)] >= 0;
      };
      const fuses = game.items.filter((item) => item.kind === "fuse");
      expect(fuses).toHaveLength(game.fusesNeeded);
      if (fuses.every(canReach)) continue;
      unreachable++;
      expect(game.terminals.some(canReach)).toBe(true);
    }
    expect(unreachable).toBeGreaterThan(10);
  });
});

describe("ISW-Chan", () => {
  function runPastDoor(hasWayAround: boolean) {
    const game = createEmptyRoom();
    const door = addDoor(game, hasWayAround);
    Object.assign(game.player, { x: 9, speedX: 5, speedY: 0 });
    game.chanMovesDoorAt = 0;
    updateChanDoors(game);
    return { game, door };
  }

  it("slams doors in the player's face, and says so", () => {
    const { game, door } = runPastDoor(true);
    expect(door.state).toBe("closing");
    const event = game.events.find(({ type }) => type === "chanMovesDoor")!;
    expect(new Voice().react(game, event)).toBeTruthy();
  });

  it("never locks anybody in", () => {
    const { game, door } = runPastDoor(false);
    expect(door.state).toBe("open");
    expect(canShutWithoutTrapping(game, door, game.player)).toBe(false);
    expect(tileAt(game.level, 12, 5)).toBe(".");
  });

  it("smiles when she lies, and only then", () => {
    const kinds: DealKind[] = ["doors", "fuse", "forget", "heal"];
    for (const kind of kinds) {
      expect(dealText({ kind, isLie: true })).toContain(":)");
      expect(dealText({ kind, isLie: false })).not.toContain(":)");
    }
  });

  it("keeps an honest deal, and breaks a dishonest one", () => {
    const heal = (isLie: boolean) => {
      const game = createEmptyRoom();
      game.player.health = 40;
      game.deal = { kind: "heal", isLie };
      acceptDeal(game);
      expect(game.lightsUntil).toBeGreaterThan(game.time);
      return game.player.health;
    };
    expect(heal(false)).toBe(100);
    expect(heal(true)).toBe(41);
  });

  it("never kills with a deal", () => {
    const game = createEmptyRoom();
    addDoor(game);
    game.player.health = 5;
    game.deal = { kind: "doors", isLie: true };
    acceptDeal(game);
    expect(game.player.health).toBe(1);
    expect(game.status).toBe("playing");
  });
});
