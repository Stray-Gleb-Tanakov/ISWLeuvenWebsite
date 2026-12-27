/* The heap of everything the player broke, the Intern's vault, and what is in it. */

import { describe, expect, it } from "vitest";
import { ISWLIBUR, MICE_PER_PACK, ROBOTS } from "./config";
import { damageRobot, destroyRobot } from "./damage";
import { createGame, updateGame } from "./game";
import { angleTo, distanceBetween } from "./geometry";
import { countBroken, favouriteAttacks, findHeap, heapScale } from "./heap";
import { createIntern } from "./intern";
import { isSolid, setTile } from "./level";
import { moveRobot } from "./robotBody";
import { createRobot } from "./spawn";
import { enterSpecialFloor, goDown } from "./specialFloors";
import { addRobot, aimAndFire, createEmptyRoom, FRAME, hold, press } from "./testRoom";
import { TestPlayer } from "./testPlayer";
import type { Game, GameEvent } from "./types";
import { Voice } from "./voice";
import { HEAP, VAULT } from "./specialConfig";

const MANY: Game["broken"] = { drone: 120, sweeper: 90, walker: 30, mouse: 60 };

function enterArchive(broken: Game["broken"] = MANY): Game {
  const game = createGame(5, 4);
  game.broken = { ...broken };
  enterSpecialFloor(game, "archive");
  game.events = [];
  return game;
}

const happened = (game: Game, type: GameEvent["type"]) =>
  game.events.some((event) => event.type === type);

/* Until it has put itself together. */
function wakeHeap(broken?: Game["broken"]): Game {
  const game = enterArchive(broken);
  game.player.health = 1_000_000;
  hold(game, {}, HEAP.assembleTime + 0.2);
  return game;
}

describe("the heap", () => {
  it("is made of what the player broke", () => {
    const game = createEmptyRoom();
    destroyRobot(game, addRobot(game, "drone", 8, 5), "blade");
    destroyRobot(game, addRobot(game, "drone", 9, 5), "blade");
    destroyRobot(game, addRobot(game, "printer", 10, 5), "blade");
    expect(game.broken).toEqual({ drone: 2, printer: 1 });
    expect(countBroken(game)).toBe(3);
  });

  it("comes after floor 5", () => {
    const game = createGame(5, 4);
    goDown(game);
    expect(game.special).toBe("archive");
    goDown(game);
    expect(game.special).toBeNull();
    expect(game.floor).toBe(5);
  });

  it("can't end up inside the last piece of a shelf", () => {
    const game = createEmptyRoom();
    setTile(game.level, 8, 5, "#");
    const heap = addRobot(game, "heap", 11, 5.5);
    for (let step = 0; step < 200; step++) moveRobot(game, heap, Math.PI, 0.05);
    expect(isSolid(game.level, heap.x, heap.y)).toBe(false);
    expect(heap.x).toBeGreaterThan(9 + ROBOTS.heap.radius - 0.1);
  });

  it("fights with what they broke most", () => {
    expect(favouriteAttacks({ drone: 9, printer: 20, sweeper: 4, walker: 1 })).toEqual([
      "paper",
      "bolts",
      "sweepers",
    ]);
    /* A pack of mice counts as one. */
    expect(favouriteAttacks({ mouse: MICE_PER_PACK * 10, walker: 11 })[0]).toBe("slabs");
    expect(favouriteAttacks({})).toHaveLength(1);
  });

  it("gets bigger and tougher with every broken robot", () => {
    const few = enterArchive({ drone: 8 });
    const many = enterArchive({ drone: 40 });
    expect(findHeap(many)!.health).toBeGreaterThan(findHeap(few)!.health * 1.5);
    for (const game of [few, many]) hold(game, {}, HEAP.assembleTime + 0.2);
    expect(heapScale(many.heap!)).toBeGreaterThan(heapScale(few.heap!) * 1.3);
  });

  it("is only sad when the player hardly broke anything", () => {
    const game = enterArchive({ sweeper: 3 });
    expect(game.heap!.isTiny).toBe(true);
    expect(game.liftPowered).toBe(true);
    hold(game, {}, 20);
    expect(game.player.health).toBe(100);
    expect(game.shots).toHaveLength(0);
  });

  it("can't be hurt while it puts itself together, and is helpless after an attack", () => {
    const game = enterArchive();
    const robot = findHeap(game)!;
    damageRobot(game, robot, 100, "blade", game.player);
    expect(robot.health).toBe(robot.maxHealth);

    const awake = wakeHeap();
    expect(happened(awake, "heapWakes")).toBe(true);
    const heap = findHeap(awake)!;
    const lostIn = (phase: "crawling" | "collapsed") => {
      heap.health = heap.maxHealth;
      heap.shield = 0;
      awake.heap!.phase = phase;
      damageRobot(awake, heap, 100, "blade", awake.player);
      return heap.maxHealth - heap.health;
    };
    expect(lostIn("collapsed")).toBeGreaterThan(lostIn("crawling") * 1.5);
  });

  it("uses every attack, and falls over after each one", () => {
    const attacksOf: Game["broken"][] = [
      { drone: 200, sweeper: 150, walker: 100 },
      { printer: 200, crawler: 150, mouse: 400 },
      { vending: 200, firewall: 150 },
    ];
    for (const broken of attacksOf) {
      const game = wakeHeap(broken);
      const seen = new Set<string>();
      for (let time = 0; time < 60; time += FRAME) {
        press(game, {});
        if (game.heap!.phase === "attacking") seen.add(game.heap!.current!);
        game.robots = game.robots.filter((robot) => robot.kind === "heap");
      }
      expect([...seen].sort()).toEqual([...game.heap!.attacks].sort());
      expect(happened(game, "heapCollapses")).toBe(true);
    }
  });

  it("eats what is broken next to it", () => {
    const game = wakeHeap();
    const robot = findHeap(game)!;
    robot.health -= 900;
    const before = robot.health;
    game.heap!.phase = "collapsed";
    game.heap!.time = -5;
    game.wrecks = [{ x: robot.x + 2, y: robot.y, kind: "sweeper" }];
    hold(game, {}, 2);
    expect(robot.health).toBe(before + HEAP.healPerWreck);
    expect(game.wrecks).toHaveLength(0);
  });

  it("goes through the shelves, but not through the walls", () => {
    const game = wakeHeap();
    const robot = findHeap(game)!;
    const walls = () => game.level.tiles.map((row) => [row[0], row[row.length - 1]].join(""));
    const wallsBefore = walls();
    const vaultBefore = game.level.tiles.slice(0, 5);
    const countShelves = () => game.level.tiles.join("").split("#").length;
    const shelvesBefore = countShelves();
    /* On both sides of a shelf. */
    Object.assign(robot, { x: 9.2, y: 13.5 });
    const { player } = game;
    for (let time = 0; time < 25; time += FRAME) {
      Object.assign(player, { x: 15.5, y: 13.5, speedX: 0, speedY: 0 });
      if (game.heap!.phase !== "crawling") game.heap!.phase = "crawling";
      game.heap!.time = 0;
      robot.cooldown = 9;
      press(game, {});
      if (distanceBetween(robot, player) < 2) break;
    }
    expect(distanceBetween(robot, player)).toBeLessThan(2);
    expect(countShelves()).toBeLessThan(shelvesBefore);
    expect(walls()).toEqual(wallsBefore);
    expect(game.level.tiles.slice(0, 5)).toEqual(vaultBefore);
  });

  it("is full at some point", () => {
    const game = wakeHeap();
    const robot = findHeap(game)!;
    robot.health = 100;
    game.heap!.phase = "collapsed";
    game.heap!.time = -20;
    for (let meal = 0; meal < 60; meal++) {
      game.wrecks = [{ x: robot.x + 0.5, y: robot.y, kind: "sweeper" }];
      hold(game, {}, 0.1);
    }
    const eaten = robot.health - 100;
    expect(eaten).toBeGreaterThan(robot.maxHealth * 0.25);
    expect(eaten).toBeLessThanOrEqual(robot.maxHealth * HEAP.mostEaten + 1);
  });

  it("falls apart, and then the lift works", () => {
    const game = wakeHeap();
    expect(game.liftPowered).toBe(false);
    game.heap!.phase = "crawling";
    damageRobot(game, findHeap(game)!, 1e6, "blade", game.player);
    press(game, {});
    expect(happened(game, "heapFalls")).toBe(true);
    expect(game.liftPowered).toBe(true);
    expect(game.wrecks.length).toBeGreaterThan(5);
    const wrecks = game.wrecks.length;
    hold(game, {}, 2);
    expect(game.wrecks).toHaveLength(wrecks);
  });

  it("can be beaten by the test player", () => {
    const game = enterArchive();
    game.player.weapons.push("shredder");
    game.player.ammo.toner = 24;
    const testPlayer = new TestPlayer();
    for (let time = 0; time < 240 && game.special === "archive"; time += FRAME) {
      game.player.health = 1_000_000;
      updateGame(game, testPlayer.play(game, FRAME), FRAME);
      game.events = [];
    }
    console.log(`the heap took ${Math.round(game.time)} s`);
    expect(game.floor).toBe(5);
  });
});

describe("the vault", () => {
  function beatHeap(hasIntern: boolean): Game {
    const game = enterArchive();
    game.player.health = 1_000_000;
    if (hasIntern) game.intern = createIntern(game, game.player);
    game.hasMetIntern = true;
    hold(game, {}, HEAP.assembleTime + 0.2);
    if (game.intern) game.intern.health = 1000;
    game.heap!.phase = "crawling";
    damageRobot(game, findHeap(game)!, 1e6, "blade", game.player);
    press(game, {});
    return game;
  }

  it("is opened by the Intern, who knows the number", () => {
    const game = beatHeap(true);
    const [door] = game.level.metalDoors;
    expect(isSolid(game.level, door.tiles[0].x, door.tiles[0].y)).toBe(true);
    hold(game, {}, 20);
    expect(game.vault!.state).toBe("open");
    expect(game.events.filter((event) => event.type === "keypadBeeps")).toHaveLength(4);
    expect(isSolid(game.level, door.tiles[0].x, door.tiles[0].y)).toBe(false);
    expect(game.items.length).toBeGreaterThan(12);
  });

  it("stays shut without it, whatever the player types", () => {
    const game = beatHeap(false);
    const { lock } = game.vault!;
    Object.assign(game.player, { x: lock.x, y: lock.y + 0.8, angle: -Math.PI / 2 });
    game.events = [];
    press(game, { use: true });
    expect(game.events).toContainEqual({ type: "wrongNumber", knowsSomebody: true });
    hold(game, {}, 20);
    expect(game.vault!.state).toBe("locked");
  });

  it("gives the Intern its moment, and ISW-Chan only speaks after it", () => {
    const game = beatHeap(true);
    const voice = new Voice(() => 0);
    const said: string[] = [];
    for (let time = 0; time < 24; time += FRAME) {
      press(game, {});
      for (const event of game.events) {
        const line = voice.react(game, event);
        if (line) said.push(line);
      }
      game.events = [];
    }
    const positionOf = (text: string) => said.findIndex((line) => line.includes(text));
    expect(positionOf("i know this door")).toBeGreaterThanOrEqual(0);
    expect(positionOf("zero, four, one, three")).toBeGreaterThan(positionOf("i know this door"));
    expect(positionOf("WHERE did it get")).toBeGreaterThan(positionOf("zero, four, one, three"));
  });

  it("stays shut while the heap is awake", () => {
    const game = enterArchive();
    game.player.health = 1_000_000;
    game.intern = createIntern(game, game.player);
    game.intern.health = 1000;
    hold(game, {}, 8);
    expect(game.vault!.state).toBe("locked");
  });

  it("has a sword in it for whoever kept the Intern alive", () => {
    const game = beatHeap(true);
    hold(game, {}, 20);
    const { sword } = game.vault!;
    Object.assign(game.player, { x: sword.x, y: sword.y + 1, angle: -Math.PI / 2 });
    press(game, { use: true });
    expect(game.player.weapon).toBe("iswlibur");
    expect(game.vault!.hasSword).toBe(false);
    expect(happened(game, "swordPulled")).toBe(true);
    press(game, {});
    press(game, { use: true });
    const swords = game.player.weapons.filter((weapon) => weapon === "iswlibur");
    expect(swords).toHaveLength(1);
  });

  it("is also open to somebody with a tiny heap", () => {
    const game = enterArchive({});
    game.intern = createIntern(game, game.player);
    hold(game, {}, VAULT.internWaits + VAULT.digitTime * 5 + 14);
    expect(game.vault!.state).toBe("open");
  });
});

describe("ISWlibur", () => {
  function roomWithSword(): Game {
    const game = createEmptyRoom();
    game.player.weapons = ["cutter", "iswlibur"];
    game.player.weapon = "iswlibur";
    game.player.angle = 0;
    return game;
  }

  it("fires a beam through every robot on the line, and needs no ammo", () => {
    const game = roomWithSword();
    const robots = [8, 11, 14].map((x) => addRobot(game, "drone", x, 5.5));
    const beside = addRobot(game, "drone", 11, 8.5);
    aimAndFire(game);
    expect(robots.every((robot) => robot.health <= 0)).toBe(true);
    expect(beside.health).toBe(beside.maxHealth);
    const beam = game.events.find((event) => event.type === "hyperBeam");
    expect(beam).toMatchObject({ type: "hyperBeam" });
    if (beam?.type === "hyperBeam") expect(beam.x).toBeGreaterThan(18);
  });

  it("goes through a Firewall's wall, but not through real ones", () => {
    const game = roomWithSword();
    const firewall = addRobot(game, "firewall", 9, 5.5, { facing: Math.PI, stunTime: 0, cooldown: 99 });
    aimAndFire(game);
    expect(firewall.health).toBeLessThan(firewall.maxHealth);
  });

  it("fires every other second at most, which is slow enough for the eyes", () => {
    const game = roomWithSword();
    for (let time = 0; time < 6; time += 2 * FRAME) {
      press(game, { raise: true, attack: true });
      press(game, { raise: true });
    }
    const beams = game.events.filter((event) => event.type === "hyperBeam").length;
    expect(beams).toBeGreaterThanOrEqual(2);
    expect(beams).toBeLessThanOrEqual(4);
  });

  it("is strong, but NEXUS doesn't fall over right away", () => {
    const shots = ROBOTS.nexus.health / ISWLIBUR.nexusDamage;
    expect(shots).toBeGreaterThan(20);
    const walker = createRobot(createEmptyRoom(), "walker", { x: 5, y: 5 });
    expect(ISWLIBUR.damage).toBeGreaterThan(walker.maxHealth);
  });
});

it("nothing in the archive stands in the way of the lift or the vault", () => {
  const game = enterArchive();
  const { player, exit, vault } = game;
  expect(distanceBetween(player, exit)).toBeGreaterThan(20);
  expect(isSolid(game.level, vault!.lock.x, vault!.lock.y)).toBe(false);
  expect(Math.abs(angleTo(player, exit))).toBeLessThan(0.2);
});
