/* The void, the hook, loose cables, ventilators, terminals and the style meter. */

import { describe, expect, it } from "vitest";
import { runCommand } from "./commands";
import { CABLE, FAN, STYLE, TERMINAL, VOID } from "./config";
import { createGame } from "./game";
import { bodyOf } from "./player";
import { moveWithCollision } from "./geometry";
import {
  isWalkingSurface,
  setTile,
  surfaceAt,
  tileAt,
  tileIndex,
  type Level,
  type SideFan,
} from "./level";
import { createStyle, RANKS } from "./style";
import { addRobot, createEmptyRoom, hold, placeBlock, press, unaware } from "./testRoom";
import type { Game, GameEvent } from "./types";

function digVoid(level: Level, fromX: number, toX: number) {
  for (let y = 1; y < 10; y++) {
    for (let x = fromX; x <= toX; x++) {
      level.floors[tileIndex(level, x, y)] = VOID.floor;
      level.surfaces[tileIndex(level, x, y)] = "void";
    }
  }
}

const eventsOfType = (game: Game, type: GameEvent["type"]) =>
  game.events.filter((event) => event.type === type);

describe("the void", () => {
  it("kills whoever falls into it, after a warning", () => {
    const game = createEmptyRoom();
    digVoid(game.level, 7, 12);
    hold(game, { forward: 1 }, 1);
    expect(eventsOfType(game, "playerFalls")).toHaveLength(1);
    expect(game.status).toBe("playing");
    hold(game, { forward: 1 }, 3);
    expect(game.status).toBe("dead");
    expect(game.killer).toBe("the void");
  });

  it("can be escaped with the hook", () => {
    const game = createEmptyRoom();
    digVoid(game.level, 7, 12);
    hold(game, { forward: 1 }, 0.4);
    while (game.player.z > -2) press(game, {});
    /* Look back up at the edge. */
    game.player.angle = Math.PI;
    game.player.pitch = 1.1;
    hold(game, { hook: true }, 1.2);
    hold(game, { forward: 1 }, 0.5);
    expect(game.status).toBe("playing");
    expect(surfaceAt(game.level, game.player.x, game.player.y)).not.toBe("void");
    expect(game.player.z).toBeGreaterThanOrEqual(0);
  });

  it("is where robots that get pushed off end up", () => {
    const game = createEmptyRoom();
    digVoid(game.level, 9, 14);
    const robot = addRobot(game, "walker", 8.6, 5.5);
    robot.pushX = 14;
    hold(game, {}, 3);
    expect(game.robots).not.toContain(robot);
    expect(eventsOfType(game, "robotKilled")).toMatchObject([{ method: "void" }]);
  });

  it("is never entered by a robot that chases the player", () => {
    const game = createEmptyRoom();
    digVoid(game.level, 8, 11);
    const robot = addRobot(game, "walker", 14.5, 5.5, { stunTime: 0 });
    hold(game, {}, 5);
    expect(robot.z).toBeGreaterThanOrEqual(0);
    expect(robot.x).toBeGreaterThan(11);
  });

  it("doesn't hide the player from robots when they stand on the edge", () => {
    const game = createEmptyRoom();
    digVoid(game.level, 7, 12);
    hold(game, {}, 0.5);
    game.player.x = 7.05;
    hold(game, {}, 0.6);
    expect(game.player.isOnGround).toBe(true);
    const robotTile = tileIndex(game.level, 2, 5);
    expect(game.stepsToPlayer[robotTile]).toBeGreaterThanOrEqual(0);
  });
});

it("nobody gets stuck with their head in a low ceiling", () => {
  const { level, player } = createEmptyRoom();
  /* A low hallway with a platform right next to its end. */
  for (let y = 1; y < 10; y++) {
    level.ceilings[tileIndex(level, 6, y)] = 1.9;
    placeBlock(level, 7, y, 1.4);
  }
  Object.assign(player, { x: 6.5, z: 0.95 });
  moveWithCollision(level, player, 0.6, 0, bodyOf(player));
  expect(player.x + bodyOf(player).radius).toBeLessThanOrEqual(7);
});

describe("the hook", () => {
  it("pulls the player to a wall", () => {
    const game = createEmptyRoom();
    hold(game, { hook: true }, 1.3);
    expect(game.player.x).toBeGreaterThan(14);
    expect(eventsOfType(game, "hookAttaches")).toHaveLength(1);
  });

  it("pulls the player on top of something that is too high to jump on", () => {
    const game = createEmptyRoom();
    for (let y = 1; y < 10; y++) {
      for (let x = 10; x < 20; x++) placeBlock(game.level, x, y, 2);
    }
    game.player.pitch = 0.2;
    hold(game, { hook: true, forward: 1 }, 1.5);
    expect(game.player.z).toBe(2);
  });

  it("lets go when the button is released", () => {
    const game = createEmptyRoom();
    hold(game, { hook: true }, 0.3);
    expect(game.player.hook).not.toBeNull();
    press(game, {});
    expect(game.player.hook).toBeNull();
  });

  it("pulls small robots to the player", () => {
    const game = createEmptyRoom();
    const robot = addRobot(game, "sweeper", 11.5, 5.5, { stunTime: 0 });
    game.player.pitch = -0.08;
    press(game, { hook: true });
    hold(game, { hook: true }, 0.8);
    expect(eventsOfType(game, "hookYanks")).toHaveLength(1);
    expect(robot.x).toBeLessThan(8);
  });
});

describe("loose cables", () => {
  function addCable(game: Game) {
    game.cables = [{ x: 5.5, y: 5.5, phase: 0, state: "off", alreadyHit: [] }];
  }

  it("warn first, then bite once", () => {
    const game = createEmptyRoom();
    addCable(game);
    game.time = CABLE.liveTime;
    hold(game, {}, CABLE.cycle - CABLE.liveTime - 0.1);
    expect(eventsOfType(game, "cableWarns")).toHaveLength(1);
    expect(game.player.health).toBe(100);
    game.player.health = 1000;
    hold(game, {}, 0.5);
    expect(game.player.health).toBe(1000 - CABLE.damage);
  });

  it("can be jumped over", () => {
    const game = createEmptyRoom();
    addCable(game);
    Object.assign(game.player, { z: CABLE.height + 0.1, isOnGround: false, speedZ: 3 });
    press(game, {});
    expect(game.player.health).toBe(100);
  });

  it("fry robots that are chasing somebody", () => {
    const game = createEmptyRoom();
    addCable(game);
    game.player.x = 15.5;
    const hunter = addRobot(game, "walker", 5.5, 5.5);
    const patrol = addRobot(game, "walker", 5.5, 5.9, unaware);
    hold(game, {}, 0.1);
    expect(hunter.health).toBeLessThan(patrol.health);
  });
});

describe("ventilators", () => {
  function addVentilator(game: Game): SideFan {
    const fan: SideFan = {
      kind: "side",
      area: { left: 1, right: 20, back: 1, front: 10 },
      angle: 0,
      phase: 0,
      machine: { x: 1.2, y: 5.5, z: 0.6 },
    };
    game.fans = [fan];
    return fan;
  }

  it("blow the player away, but only part of the time", () => {
    const game = createEmptyRoom();
    addVentilator(game);
    hold(game, {}, FAN.blowTime);
    const { x } = game.player;
    expect(x).toBeGreaterThan(7);
    hold(game, {}, 1);
    expect(game.player.x).toBe(x);
  });

  it("shred whatever touches them", () => {
    const game = createEmptyRoom();
    addVentilator(game);
    const robot = addRobot(game, "walker", 1.6, 5.5);
    press(game, {});
    expect(game.robots).not.toContain(robot);
    expect(eventsOfType(game, "robotKilled")).toMatchObject([{ method: "fan" }]);
  });

  it("lift the player when they are in the floor", () => {
    const game = createEmptyRoom();
    const area = { left: 5, right: 6, back: 5, front: 6 };
    game.fans = [{ kind: "up", area, maxHeight: 2.6 }];
    hold(game, {}, 1.5);
    expect(game.player.z).toBeGreaterThan(1.5);
  });
});

describe("terminals", () => {
  function useTerminal(game: Game) {
    game.terminals = [{ x: 6.3, y: 5.5, usesLeft: TERMINAL.uses, hasOffered: true }];
    press(game, { use: true });
    expect(game.openTerminal).not.toBeNull();
  }

  it("take the keyboard, so the player can't walk", () => {
    const game = createEmptyRoom();
    useTerminal(game);
    hold(game, { forward: -1, attack: true, turn: 0.01 }, 0.5);
    expect(game.player.x).toBe(5.5);
    expect(game.player.angle).toBeGreaterThan(0.1);
    expect(eventsOfType(game, "swing")).toHaveLength(0);
  });

  it("kill robots by name, close by first", () => {
    const game = createEmptyRoom();
    const robots = [9, 11, 13, 15].map((x) => addRobot(game, "drone", x, 5.5));
    const walker = addRobot(game, "walker", 10, 7.5);
    useTerminal(game);
    expect(runCommand(game, "ls").join()).toContain("drone x4");
    runCommand(game, "KILL -9 drones");
    const alive = [...robots, walker].filter((robot) => robot.health > 0);
    expect(alive).toEqual([robots[3], walker]);
  });

  it("open doors, and die after a few commands", () => {
    const game = createEmptyRoom();
    setTile(game.level, 12, 5, "D");
    useTerminal(game);
    runCommand(game, "open all");
    expect(tileAt(game.level, 12, 5)).toBe(".");
    runCommand(game, "cables off");
    expect(game.cablesOffUntil).toBeGreaterThan(game.time);
    runCommand(game, "lights on");
    expect(game.openTerminal).toBeNull();
    hold(game, {}, 0.1);
    press(game, { use: true });
    expect(game.openTerminal).toBeNull();
  });

  it("don't charge for typos, help or nonsense", () => {
    const game = createEmptyRoom();
    useTerminal(game);
    const useless = ["", "hlep", "help", "kill", "kill bob", "kill nightshift", "constructor", "vim"];
    for (const text of useless) runCommand(game, text);
    expect(game.openTerminal?.usesLeft).toBe(TERMINAL.uses);
    runCommand(game, "exit");
    expect(game.openTerminal).toBeNull();
  });
});

describe("the style meter", () => {
  function killOne(game: Game, x: number) {
    addRobot(game, "drone", x, 5.5, { health: 1 });
    press(game, { attack: true });
    hold(game, {}, 0.6);
  }

  it("gives less for doing the same thing again", () => {
    const game = createEmptyRoom();
    for (let count = 0; count < 3; count++) killOne(game, 6.4);
    const kills = game.style.entries.filter((entry) => entry.label === "paperwork");
    expect(kills.length).toBeGreaterThanOrEqual(2);
    expect(kills[1].points).toBeLessThan(kills[0].points);
  });

  it("fades, and drops when the player gets hurt", () => {
    const game = createEmptyRoom();
    game.style.points = 400;
    hold(game, {}, 1);
    const { points } = game.style;
    expect(points).toBeLessThan(400);
    game.cables = [{ x: 5.5, y: 5.5, phase: -game.time, state: "off", alreadyHit: [] }];
    press(game, {});
    expect(game.style.points).toBeLessThan(points * STYLE.keptWhenHurt);
  });

  it("sends robots when it gets boring", () => {
    const boring = createGame(5);
    boring.robots = [];
    boring.style = createStyle();
    boring.nextPatrolAt = Infinity;
    boring.nextAmbushAt = Infinity;
    hold(boring, {}, STYLE.boredAfter + 1);
    expect(eventsOfType(boring, "chanBored").length).toBeGreaterThan(0);
  });

  it("has ranks in the right order", () => {
    const starts = RANKS.map((rank) => rank.from);
    expect(starts).toEqual([...starts].sort((first, second) => first - second));
  });
});

it("every floor has cables, terminals and a void, and starts on solid ground", () => {
  for (let floor = 0; floor < 5; floor++) {
    for (let seed = 1; seed <= 8; seed++) {
      const game = createGame(seed * 97, floor);
      const { level, player } = game;
      expect(game.cables.length).toBeGreaterThan(0);
      expect(game.terminals.length).toBeGreaterThan(0);
      expect(level.surfaces).toContain("void");
      expect(level.surfaces).toContain("bridge");
      expect(isWalkingSurface(surfaceAt(level, player.x, player.y))).toBe(true);
      for (const thing of [...game.robots, ...game.items, ...game.terminals, ...game.cables]) {
        expect(surfaceAt(level, thing.x, thing.y)).not.toBe("void");
      }
      press(game, {});
      expect(player.isOnGround).toBe(true);
    }
  }
});
