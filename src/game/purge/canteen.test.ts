/* The second floor: a maze with a canteen in it, and everybody who is still at lunch. */

import { describe, expect, it } from "vitest";
import { COPIER, COPY, HUM, LUNCH } from "./canteenConfig";
import { kneelingLunchModel, placeArm } from "./canteenModels";
import { damageRobot } from "./damage";
import { takeDayOff } from "./dayOff";
import { createGame } from "./game";
import { angleTo, countStepsTo, distanceBetween, stepsAt } from "./geometry";
import { hideIn } from "./hiding";
import { shareHeard, stackOf } from "./hum";
import { floorAt, isSolid } from "./level";
import { grabPlayer } from "./lunch";
import type { Part } from "./model";
import { copiersIn } from "./copiers";
import { makeNoise } from "./awareness";
import { addRobot, createEmptyRoom, hold, press } from "./testRoom";
import type { Belly, Game, GameEvent, Robot } from "./types";
import { Voice } from "./voice";

const happened = (game: Game, type: GameEvent["type"]) => game.events.filter((event) => event.type === type).length;
const SEEDS = Array.from({ length: 30 }, (_, index) => index + 1);

/* A Lunch Break right in front of the player, who looks at it. */
function meetLunch(distance: number, changes: Partial<Robot> = {}) {
  const game = createEmptyRoom();
  const { x, y } = game.player;
  const robot = addRobot(game, "lunch", x + distance, y, { stunTime: 0, cooldown: 0, belly: "fuse", ...changes });
  Object.assign(robot, { facing: Math.PI, awareness: "hunting" });
  game.player.angle = 0;
  return { game, robot };
}

function knockDown(belly: Belly) {
  const { game, robot } = meetLunch(0.9, { belly });
  game.fusesNeeded = 2;
  damageRobot(game, robot, 9999, "blade", { x: robot.x + 1, y: robot.y });
  hold(game, {}, 0.1);
  const [wreck] = game.wrecks;
  /* Next to its mouth, but not quite in front of it. */
  Object.assign(game.player, { x: wreck.fed!.mouth.x - 0.5, y: wreck.fed!.mouth.y + 0.3 });
  return { game, wreck };
}

describe("the maze", () => {
  it("has no dead ends: every tile has a second way out", () => {
    for (const seed of SEEDS.slice(0, 12)) {
      const { level, exit, player } = createGame(seed, 1);
      const steps = countStepsTo(level, player);
      expect(stepsAt(level, steps, exit), `seed ${seed}`).toBeGreaterThan(20);
      const ways = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (let y = 1; y < level.height; y += 3) {
        for (let x = 1; x < level.width; x += 3) {
          /* A cell is two by two tiles. How many of its sides have a hole? */
          if (isSolid(level, x, y)) continue;
          const open = ways.filter(([wayX, wayY]) => {
            const besideX = x + (wayX > 0 ? 2 : wayX);
            const besideY = y + (wayY > 0 ? 2 : wayY);
            const isNextOpen = !isSolid(level, besideX + Math.abs(wayY), besideY + Math.abs(wayX));
            return !isSolid(level, besideX, besideY) || isNextOpen;
          });
          expect(open.length, `seed ${seed}, ${x},${y}`).toBeGreaterThan(1);
        }
      }
    }
  });

  it("has four guests with two fuses, three copiers, one stack of servers, and staples close to the start", () => {
    for (const seed of SEEDS) {
      const game = createGame(seed, 1);
      const bellies = game.robots.map(({ kind, belly }) => (kind === "lunch" ? belly : kind));
      expect(bellies.sort(), `seed ${seed}`).toEqual(["fuse", "fuse", "leftovers", "shredder"]);
      expect(game.items.some(({ kind }) => kind === "fuse")).toBe(false);
      expect(game.fusesNeeded).toBe(2);
      expect(copiersIn(game)).toHaveLength(3);
      expect(stackOf(game)).not.toBeNull();
      expect(game.lockers[0].content).toBe("staples");
      const cables = game.props.filter(({ kind }) => kind === "floorCable");
      for (const copier of copiersIn(game)) {
        expect(cables.some((cable) => distanceBetween(cable, copier) < 0.8)).toBe(true);
      }
    }
  });
});

describe("ISW-Chan", () => {
  it("knows where the fuses are, and that the servers are loud", () => {
    const game = createGame(3, 1);
    const voice = new Voice(() => 0);
    expect(voice.react(game, { type: "floorEntered", floor: 1 })).toContain("somebody ate them");
    expect(voice.react(game, { type: "floorEntered", floor: 2 })).toContain("carpet");
    game.time += 60;
    const hum = { type: "serversHum", x: 0, y: 0 } as const;
    expect(voice.react(game, { ...hum, isNextTo: false })).toBeNull();
    expect(voice.react(game, { ...hum, isNextTo: true })).toContain("nobody can hear you");
    expect(voice.react(game, { type: "copyWraps", look: 5 })).toBe("that's danny. get it off your face.");
  });
});

describe("the Lunch Break", () => {
  it("opens its arms first, and misses somebody who gets out of there", () => {
    const { game } = meetLunch(1.4);
    hold(game, { sideways: 1 }, 0.1);
    expect(happened(game, "lunchOpens")).toBe(1);
    hold(game, { sideways: 1 }, 1.3);
    expect(happened(game, "lunchMisses")).toBe(1);
    expect(game.grab).toBeNull();
    expect(game.player.health).toBe(100);
  });

  it("grabs somebody who stays, and bites until they tear themselves loose", () => {
    const { game, robot } = meetLunch(1.2);
    hold(game, {}, LUNCH.openTime + 0.1);
    expect(game.grab?.robotId).toBe(robot.id);
    const { x } = game.player;
    hold(game, { forward: -1 }, 0.4);
    expect(game.player.x).toBeCloseTo(x, 1);
    hold(game, { use: true }, LUNCH.tearTime + 0.1);
    expect(game.grab).toBeNull();
    expect(happened(game, "tornLoose")).toBe(1);
    expect(game.player.health).toBeLessThan(100 - LUNCH.grabDamage);
    expect(game.player.health).toBeGreaterThan(40);
    /* A moment to run. */
    const { health } = game.player;
    hold(game, {}, 0.8);
    expect(game.player.health).toBe(health);
  });

  it("eats somebody who is too weak, whatever they do", () => {
    const { game, robot } = meetLunch(0.8);
    game.player.health = LUNCH.eatsBelow;
    grabPlayer(game, robot);
    hold(game, { use: true }, LUNCH.eatTime - 0.2);
    expect(game.status).toBe("playing");
    hold(game, { use: true }, 0.4);
    expect(game.status).toBe("dead");
    expect(game.killer).toContain("delicious");
    expect(game.bodyFall?.isEaten).toBe(true);
  });

  it("doesn't like the taste of anybody in easy mode", () => {
    const { game, robot } = meetLunch(0.8);
    takeDayOff(game, { word: "x", everybodyDies: false });
    game.robots = [robot];
    game.player.health = 10;
    grabPlayer(game, robot);
    hold(game, {}, LUNCH.spitsOutAfter + 0.1);
    expect(game.grab).toBeNull();
    expect(game.status).toBe("playing");
  });

  it("chokes on a staple, and lets go, but it needs a while before the next one works", () => {
    const { game, robot } = meetLunch(0.8);
    game.player.weapons = ["cutter", "stapler"];
    game.player.weapon = "stapler";
    game.player.ammo.staples = 6;
    grabPlayer(game, robot);
    hold(game, { attack: true }, 0.3);
    expect(happened(game, "lunchJams")).toBe(1);
    expect(game.grab).toBeNull();
    robot.stunTime = 0;
    damageRobot(game, robot, 5, "staple", game.player);
    expect(robot.stunTime).toBe(0);
    game.time = robot.jamsAgainAt + 0.1;
    damageRobot(game, robot, 5, "staple", game.player);
    expect(robot.stunTime).toBe(LUNCH.jamTime);
  });

  it("takes less from the front than from behind", () => {
    const hurtFrom = (side: number) => {
      const { game, robot } = meetLunch(1.4);
      const before = robot.health;
      damageRobot(game, robot, 100, "blade", { x: robot.x + side, y: robot.y });
      return before - robot.health;
    };
    expect(hurtFrom(-1)).toBeCloseTo(100 * LUNCH.frontArmour);
    expect(hurtFrom(1)).toBe(100);
  });

  it("only lies down for a while", () => {
    const { game, wreck } = knockDown("leftovers");
    expect(wreck.fed?.belly).toBe("leftovers");
    expect(game.robots).toHaveLength(0);
    game.player.x -= 3;
    hold(game, {}, wreck.fed!.risesAt - game.time + 0.1);
    expect(game.robots.map(({ kind, belly }) => [kind, belly])).toEqual([["lunch", "leftovers"]]);
    expect(happened(game, "lunchTwitches")).toBeGreaterThan(3);
  });

  it("gives back what it has swallowed to whoever reaches in, and is hungry after that", () => {
    const { game, wreck } = knockDown("fuse");
    hold(game, { use: true }, LUNCH.reachTime - 0.3);
    press(game, {});
    expect(game.fusesFound).toBe(0);
    hold(game, { use: true }, LUNCH.reachTime + 0.1);
    expect(game.fusesFound).toBe(1);
    expect(wreck.fed?.belly).toBeNull();

    const gun = knockDown("shredder").game;
    hold(gun, { use: true }, LUNCH.reachTime + 0.1);
    expect(gun.player.weapons).toContain("shredder");
  });

  it("has the player's arm in its mouth, and not next to it", () => {
    const { game, wreck } = knockDown("fuse");
    hold(game, { use: true }, LUNCH.reachTime * 0.6);
    const { mouth, facing } = wreck.fed!;
    const { player } = game;
    expect(distanceBetween(player, mouth)).toBeCloseTo(LUNCH.armsLength, 1);
    expect(Math.cos(angleTo(mouth, player) - facing)).toBeGreaterThan(0.99);

    const arm = placeArm(game)!;
    expect([arm.x, arm.y, arm.angle]).toEqual([wreck.x, wreck.y, facing]);
    const isOfLength = (length: number) => ({ shape, size }: Part) => {
      return shape === "tube" && Math.abs(size[2] - length) < 0.03;
    };
    const forearm = arm.model().parts.filter(isOfLength(0.3)).at(-1)!;
    const wrist = forearm.at.map((from, axis) => from + forearm.axes[2][axis] * forearm.size[2]);
    /* Past the throat, in the middle, and between the upper and the lower teeth. */
    expect(wrist[1]).toBeLessThan(LUNCH.mouthAt);
    expect(Math.abs(wrist[0])).toBeLessThan(0.05);
    const tips = kneelingLunchModel(game, wreck)
      .parts.filter(({ shape, size }) => shape === "tube" && size[1] < 0.002)
      .map(({ at, axes, size }) => at[2] + axes[2][2] * size[2]);
    expect(wrist[2]).toBeGreaterThan(Math.min(...tips));
    expect(wrist[2]).toBeLessThan(Math.max(...tips));

    /* And it comes out again with something in the hand. */
    const before = arm.model().parts.length;
    hold(game, { use: true }, LUNCH.reachTime * 0.3);
    expect(placeArm(game)!.model().parts.length).toBeGreaterThan(before);
    hold(game, { use: true }, LUNCH.reachTime * 0.15);
    expect(placeArm(game)).toBeNull();
    expect(game.fusesFound).toBe(1);
  });

  it("bites whoever still has an arm in there when it wakes up", () => {
    const { game, wreck } = knockDown("fuse");
    wreck.fed!.risesAt = game.time + 1;
    hold(game, { use: true }, 1.1);
    expect(game.player.health).toBe(100 - LUNCH.caughtDamage);
    expect(game.fusesFound).toBe(0);
  });

  it("walks around a table to get to somebody", () => {
    const { game, robot } = meetLunch(5);
    const { level, player } = game;
    const [x, y] = [Math.floor(player.x) + 2, Math.floor(player.y)];
    for (const tileY of [y - 1, y, y + 1]) {
      level.surfaces[tileY * level.width + x] = "table";
      level.floors[tileY * level.width + x] = 0.45;
    }
    hold(game, {}, 9);
    expect(distanceBetween(robot, player)).toBeLessThan(1.6);
  });

  it("prefers paper, and smells somebody in a locker", () => {
    const { game, robot } = meetLunch(4);
    game.wrecks = [{ kind: "copy", x: robot.x, y: robot.y + 1.6, look: 2 }];
    hold(game, {}, 3);
    expect(happened(game, "lunchEats")).toBeGreaterThan(0);
    expect(game.wrecks).toHaveLength(0);

    const other = meetLunch(3).game;
    other.lockers = [{ x: other.player.x, y: other.player.y, open: true, content: "nothing" }];
    hideIn(other, other.lockers[0]);
    hold(other, {}, 6);
    expect(happened(other, "looksInside")).toBe(1);
    expect(happened(other, "lunchGrabs")).toBe(1);
  });
});

describe("a copy", () => {
  function meetCopy(distance: number) {
    const game = createEmptyRoom();
    const robot = addRobot(game, "copy", game.player.x + distance, game.player.y, { stunTime: 0, look: 5 });
    robot.awareness = "hunting";
    return { game, robot };
  }

  it("wraps itself around the head, until somebody tears it off", () => {
    const { game } = meetCopy(1);
    hold(game, {}, 0.8);
    expect(game.wrapped?.look).toBe(5);
    expect(game.robots).toHaveLength(0);
    hold(game, {}, COPY.wrapHurtsEvery + 0.1);
    expect(game.player.health).toBeLessThan(100);
    hold(game, { use: true }, COPY.tearTime + 0.1);
    expect(game.wrapped).toBeNull();
    expect(game.wrecks).toMatchObject([{ kind: "copy", look: 5 }]);
  });

  it("can be cut with one swing, and pinned down with a staple", () => {
    const { game, robot } = meetCopy(3);
    damageRobot(game, robot, 5, "staple", game.player);
    hold(game, {}, 2);
    expect(distanceBetween(robot, game.player)).toBeCloseTo(3, 1);
    damageRobot(game, robot, 40, "blade", game.player);
    hold(game, {}, 0.1);
    expect(game.robots).toHaveLength(0);
    expect(game.wrecks[0].kind).toBe("copy");
  });

  it("comes out of a copier, until somebody pulls the plug", () => {
    const game = createEmptyRoom();
    const { x, y } = game.player;
    game.props = [{ kind: "copier", x: x + 5, y, angle: Math.PI, printsAt: 0 }];
    hold(game, {}, 0.1);
    expect(happened(game, "copierStarts")).toBe(1);
    hold(game, {}, COPIER.printTime + 0.2);
    expect(game.robots.map(({ kind }) => kind)).toEqual(["copy"]);

    game.robots = [];
    game.props[0].printsAt = game.time;
    Object.assign(game.player, { x: x + 4.2, angle: angleTo({ x: x + 4.2, y }, game.props[0]) });
    press(game, {});
    game.player.ammo.staples = 3;
    const { staples } = game.player.ammo;
    press(game, { use: true });
    expect(game.player.ammo.staples).toBeGreaterThan(staples);
    hold(game, {}, COPIER.printTime + 1);
    expect(game.robots).toHaveLength(0);
  });
});

describe("the servers", () => {
  it("are so loud that nobody hears the player next to them", () => {
    const game = createGame(3, 1);
    const stack = stackOf(game)!;
    const beside = { x: stack.x + 1.6, y: stack.y };
    expect(floorAt(game.level, beside.x, beside.y)).toBe(0);
    expect(shareHeard(game, beside)).toBe(HUM.share);
    expect(shareHeard(game, { x: stack.x + 8, y: stack.y })).toBe(1);
    const hears = (source: { x: number; y: number }) => {
      game.robots = [];
      const robot = addRobot(game, "lunch", source.x + 3, source.y, { awareness: "patrol" });
      robot.awareness = "patrol";
      makeNoise(game, source, 7);
      return (robot.awareness as string) === "hunting";
    };
    expect(hears(beside)).toBe(false);
    expect(hears({ x: stack.x + 8, y: stack.y })).toBe(true);
  });
});
