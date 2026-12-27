/* From NEXUS back to the front door. */

import { describe, expect, it } from "vitest";
import { FLOOR_COUNT, NEXUS_FLOOR, WAY_UP } from "./config";
import { createGame, updateGame } from "./game";
import { countStepsTo, distanceBetween, stepsAt } from "./geometry";
import { floorAt } from "./level";
import { canGoBack, canGoHome, canRing, DOORBELL, HOME } from "./morning";
import { answerPhone } from "./phones";
import { makeNoise, startHunting } from "./awareness";
import { STOREY_FLOOR } from "./storeyConfig";
import { damageRobot } from "./damage";
import { openLocker } from "./player";
import { createRobot } from "./spawn";
import { enterSpecialFloor, goDown } from "./specialFloors";
import { HELPDESK_FLOOR } from "./helpdeskConfig";
import { decideAboutNexus, FRAME, hold, press, switchOffNexus, THROUGH_THE_DOOR } from "./testRoom";
import { TestPlayer } from "./testPlayer";
import type { Game, GameEvent } from "./types";
import { Voice } from "./voice";
import { climbTo } from "./wayUp";
import { MORNING } from "./specialConfig";

const happened = (game: Game, type: GameEvent["type"]) =>
  game.events.some((event) => event.type === type);

/* Knocks NEXUS down and decides what happens to him. */
function beatNexus(spare: boolean, seed = 3): Game {
  const game = createGame(seed, NEXUS_FLOOR);
  switchOffNexus(game);
  decideAboutNexus(game, spare);
  return game;
}

const goToExit = (game: Game) => {
  const { x, y } = game.exit;
  Object.assign(game.player, { x: x + 0.5, y: y + 0.5, z: floorAt(game.level, x + 0.5, y + 0.5) });
  hold(game, {}, THROUGH_THE_DOOR);
};

describe("after NEXUS", () => {
  it.each([true, false])("the run goes on, spared: %s", (spare) => {
    const game = beatNexus(spare);
    expect(game.status).toBe("playing");
    expect(game.sparedNexus).toBe(spare);
    expect(game.wayUp!.dog !== null).toBe(spare);
    expect(game.robots).toHaveLength(0);
    expect(game.liftPowered).toBe(false);
    hold(game, {}, WAY_UP.stairsOpenAfter + 0.5);
    expect(happened(game, "stairsOpen")).toBe(true);
    goToExit(game);
    expect(game.floor).toBe(FLOOR_COUNT - 1);
    expect(game.special).toBeNull();
  });
});

describe("a floor on the way up", () => {
  /* Goes down from floor 1, and comes back later. */
  function leaveAndComeBack(change: (game: Game) => void): Game {
    const game = createGame(12);
    change(game);
    goDown(game);
    game.wayUp = { startedAt: 0, dog: null, hasBadge: false };
    game.events = [];
    climbTo(game, 0);
    return game;
  }

  it("is how the player left it", () => {
    let stillAtWork = 0;
    const game = leaveAndComeBack((before) => {
      before.lockers[0].open = true;
      before.kills = 17;
      before.wrecks = [{ x: 3.5, y: 3.5, kind: "drone" }];
      stillAtWork = before.robots.filter(({ kind }) => kind === "dayshift").length;
    });
    expect(game.lockers[0].open).toBe(true);
    expect(game.robots).toHaveLength(Math.max(stillAtWork, WAY_UP.lamps[0]));
    expect(game.wrecks).toHaveLength(1);
    expect(game.robots.every((robot) => robot.awareness !== "hunting")).toBe(true);
    expect(happened(game, "climbs")).toBe(true);
    expect(game.fusesNeeded).toBe(0);
  });

  it("starts at the lift, and has a way to where the player came in", () => {
    for (let floor = 0; floor < FLOOR_COUNT; floor++) {
      for (const seed of [4, 9]) {
        const game = createGame(seed, floor);
        const { entrance, exit } = game;
        goDown(game);
        game.wayUp = { startedAt: 0, dog: null, hasBadge: false };
        climbTo(game, floor);
        expect(distanceBetween(game.player, { x: exit.x + 0.5, y: exit.y + 0.5 })).toBeLessThan(0.1);
        expect(game.exit).toEqual({ x: Math.floor(entrance.x), y: Math.floor(entrance.y) });
        const steps = countStepsTo(game.level, entrance);
        /* On the helpdesk they are side by side, but there somebody has to ring first. */
        const isFar = floor !== HELPDESK_FLOOR;
        expect(stepsAt(game.level, steps, game.player)).toBeGreaterThan(isFar ? 5 : 2);
      }
    }
  });

  /* Comes up to a floor where everything is still as it was. */
  function comeUpTo(floor: number, seed: number, prepare: (game: Game) => void = () => {}): Game {
    const game = createGame(seed, floor);
    prepare(game);
    goDown(game);
    game.wayUp = { startedAt: 0, dog: null, hasBadge: false };
    climbTo(game, floor);
    game.passage = null;
    return game;
  }

  it("only has a few lamp heads who still fight, and nobody comes out of anywhere", () => {
    for (let floor = 0; floor < FLOOR_COUNT; floor++) {
      const game = comeUpTo(floor, 5, (before) => {
        for (const locker of before.lockers) locker.content = "sweeper";
      });
      const fighters = game.robots.filter(({ stillFights }) => stillFights);
      expect(fighters.length, `floor index ${floor}`).toBe(WAY_UP.lamps[floor]);
      expect(fighters.every(({ kind }) => kind === "dayshift")).toBe(true);
      expect(fighters.every((robot) => distanceBetween(robot, game.player) > WAY_UP.lampsFrom)).toBe(true);
      expect(game.robots.every(({ kind }) => kind === "dayshift" || kind === "onhold")).toBe(true);

      /* Everybody else stays calm, whatever the player does to them. */
      game.robots = game.robots.filter(({ stillFights }) => !stillFights);
      game.wrecks.push({ x: game.player.x + 1, y: game.player.y, kind: "walker" });
      for (const locker of game.lockers) openLocker(game, locker);
      for (const robot of game.robots) damageRobot(game, robot, 5, "blade", game.player);
      makeNoise(game, game.player, 40);
      game.events = [];
      hold(game, {}, 60);
      expect(game.robots.some(({ awareness }) => awareness === "hunting"), `floor index ${floor}`).toBe(false);
      expect(game.robots.some(({ kind }) => kind !== "dayshift" && kind !== "onhold")).toBe(false);
      expect(happened(game, "playerHurt")).toBe(false);
    }
  }, 60_000);

  it("has lamp heads who do fight", () => {
    const game = comeUpTo(2, 5);
    const robot = game.robots.find(({ stillFights }) => stillFights)!;
    startHunting(game, robot);
    expect(robot.awareness).toBe("hunting");
  });

  it("never asks for a fuse, and nobody gets blown off a bridge", () => {
    for (let floor = 0; floor < FLOOR_COUNT; floor++) {
      const game = comeUpTo(floor, 8);
      expect(game.liftPowered, `floor index ${floor}`).toBe(true);
      expect(game.items.some(({ kind }) => kind === "fuse")).toBe(false);
      expect(game.props.some(({ kind, isEmpty }) => kind === "fuseBox" && !isEmpty)).toBe(false);
      const blowing = game.fans.filter((fan) => fan.kind === "side" && game.time >= game.fansOffUntil);
      expect(floor === STOREY_FLOOR || blowing.length === 0).toBe(true);
    }
  });

  it.each([0, 1, 2, 3, 4])("can be walked from the lift to the stairs, floor index %i", (floor) => {
    for (const seed of [2, 3, 4]) {
      const game = comeUpTo(floor, seed);
      const testPlayer = new TestPlayer();
      const until = game.time + 260;
      while (game.floor === floor && !game.special && game.status === "playing" && game.time < until) {
        updateGame(game, testPlayer.play(game, FRAME), FRAME);
        game.player.health = 100;
        game.events = [];
      }
      const hasArrived = game.floor !== floor || game.special !== null;
      expect(hasArrived, `seed ${seed}: ${game.status}, ${game.killer}, going to ${testPlayer.goalId}`).toBe(true);
    }
  }, 60_000);

  it("gets brighter behind the player", () => {
    const game = comeUpTo(2, 5);
    game.robots = [];
    const { level, player } = game;
    const start = { x: player.x, y: player.y };
    const lightAt = ({ x, y }: { x: number; y: number }) => level.light[Math.floor(y) * level.width + Math.floor(x)];
    const before = lightAt(start);
    const testPlayer = new TestPlayer();
    const until = game.time + 12;
    while (game.time < until) {
      updateGame(game, testPlayer.play(game, FRAME), FRAME);
      game.player.health = 100;
    }
    expect(happened(game, "lampsComeOn")).toBe(true);
    expect(lightAt(start)).toBeGreaterThan(Math.max(before, 0.4));
  });

  it("has Jonas on the phone on floor 2", () => {
    const game = createGame(4, 1);
    goDown(game);
    game.wayUp = { startedAt: 0, dog: null, hasBadge: false };
    climbTo(game, 1);
    game.events = [];
    answerPhone(game, game.phones[0]);
    expect(game.events[0]).toMatchObject({ line: expect.stringContaining("are you going home?") });
  });

  it("still has the Intern's badge, also when it died somewhere else", () => {
    const sameFloor = leaveAndComeBack((before) => {
      before.props.push({ kind: "badge", x: before.player.x, y: before.player.y });
      before.internDiedAt = { floor: 0, isElsewhere: false };
    });
    expect(sameFloor.props.filter((prop) => prop.kind === "badge")).toHaveLength(1);

    const elsewhere = leaveAndComeBack((before) => {
      before.internDiedAt = { floor: 0, isElsewhere: true };
    });
    elsewhere.robots = [];
    const badge = elsewhere.props.find((prop) => prop.kind === "badge")!;
    Object.assign(elsewhere.player, { x: badge.x, y: badge.y });
    press(elsewhere, {});
    expect(elsewhere.wayUp!.hasBadge).toBe(true);
    expect(elsewhere.props.some((prop) => prop.kind === "badge")).toBe(false);
  });
});

describe("NEXUS on the player's side", () => {
  it("follows, bites what hunts the player, and keeps the Night Shift away", () => {
    const game = beatNexus(true);
    hold(game, {}, WAY_UP.stairsOpenAfter + 0.5);
    goToExit(game);
    expect(game.nightShiftArrivesAt).toBe(Infinity);
    game.robots = [];
    game.wrecks = [];
    game.player.health = 1_000_000;
    const { player } = game;
    const dog = game.wayUp!.dog!;
    const robot = createRobot(game, "drone", { x: player.x + 1.2, y: player.y }, "hunting");
    robot.stunTime = 99;
    game.robots.push(robot);
    hold(game, {}, 5);
    expect(robot.health).toBeLessThanOrEqual(0);
    expect(distanceBetween(dog, player)).toBeLessThan(4);
  });
});

const isHomeLit = (game: Game) => {
  return game.morning!.estate.flats.some((flat) => flat?.kind === "home" && flat.isLit);
};

describe("the morning", () => {
  function enterMorning(spare = true): Game {
    const game = beatNexus(spare);
    game.floor = 0;
    enterSpecialFloor(game, "morning");
    game.events = [];
    return game;
  }

  function walkHome(game: Game, seconds = 90) {
    const testPlayer = new TestPlayer();
    for (let time = 0; time < seconds && !canGoHome(game); time += FRAME) {
      updateGame(game, testPlayer.play(game, FRAME), FRAME);
    }
  }

  it("has a road home, past the bus stop where the Night Shift waits", () => {
    const game = enterMorning();
    const steps = countStepsTo(game.level, HOME);
    expect(stepsAt(game.level, steps, game.player)).toBeGreaterThan(50);
    const kinds = game.props.map((prop) => prop.kind);
    expect(kinds).toContain("nightShift");
    expect(kinds).toContain("doorbell");
    expect(game.level.surfaces).toContain("house");
    expect(game.robots).toHaveLength(0);
  });

  it("has no bus, however long somebody waits", () => {
    const game = enterMorning();
    hold(game, {}, 60);
    expect(game.snow!.bus.isHere).toBe(false);
  });

  it("only lets the player in when she is done talking", () => {
    const game = enterMorning();
    Object.assign(game.player, HOME);
    hold(game, {}, 5);
    expect(canGoHome(game)).toBe(false);
    hold(game, {}, 60);
    expect(canGoHome(game)).toBe(true);
  });

  it("ends at the front door, with a goodbye that she doesn't mean", () => {
    const game = enterMorning();
    walkHome(game);
    expect(canGoHome(game)).toBe(true);
    press(game, { use: true });
    const goodbye = game.events.filter((event) => event.type === "memory").at(-1);
    /* She only smiles when she lies. */
    expect(goodbye).toMatchObject({ line: expect.stringMatching(/:\)$/) });
    expect(game.status).toBe("playing");
    hold(game, { forward: 1 }, MORNING.fadeAfter + 0.5);
    expect(game.status).toBe("won");
    expect(game.ending).toBe("home");
  });

  it("has a doorbell that nobody answers, as long as the player doesn't know the name", () => {
    const game = enterMorning();
    walkHome(game);
    Object.assign(game.player, DOORBELL);
    expect(canGoHome(game)).toBe(false);
    expect(canRing(game)).toBe(true);
    for (let time = 0; time < 5; time++) {
      press(game, { use: true });
      press(game, {});
    }
    expect(canRing(game)).toBe(false);
    expect(game.morning!.choice).toBeNull();
    expect(game.events.filter((event) => event.type === "bellRings")).toHaveLength(2);
    /* The key still works. */
    Object.assign(game.player, HOME);
    expect(canGoHome(game)).toBe(true);
  });

  it("lets somebody in who knows whose name is on the doorbell", () => {
    const game = enterMorning();
    game.knowsHerName = true;
    walkHome(game);
    Object.assign(game.player, DOORBELL);
    press(game, { use: true });
    hold(game, {}, MORNING.fadeAfter + 0.5);
    expect(game.status).toBe("won");
    expect(game.ending).toBe("early");
  });

  it("is dark on the third floor for whoever left everybody behind", () => {
    const game = beatNexus(false);
    game.floor = 0;
    game.hasMetIntern = true;
    game.intern = null;
    game.knowsHerName = true;
    enterSpecialFloor(game, "morning");
    expect(isHomeLit(game)).toBe(false);
    expect(game.morning!.lines.at(-1)).toContain("it's dark");
    walkHome(game);
    /* Nobody answers the bell, whatever the player knows. */
    Object.assign(game.player, DOORBELL);
    press(game, { use: true });
    expect(game.morning!.choice).toBeNull();
    press(game, {});
    Object.assign(game.player, HOME);
    press(game, { use: true });
    hold(game, {}, MORNING.fadeAfter + 0.5);
    expect(game.ending).toBe("alone");
  });

  it("has the light on as soon as there is one of them left", () => {
    for (const change of [{ sparedNexus: true }, { hasMetIntern: false }, { hasBadge: true }]) {
      const game = beatNexus(false);
      const { hasBadge = false, ...rest } = change as { hasBadge?: boolean };
      Object.assign(game, { hasMetIntern: true, intern: null }, rest);
      game.wayUp!.hasBadge = hasBadge;
      enterSpecialFloor(game, "morning");
      expect(isHomeLit(game)).toBe(true);
      expect(game.morning!.lines.at(-1)).toContain("you left the light on");
    }
  });

  it("can also end back inside, and then she means it", () => {
    const game = enterMorning();
    expect(canGoBack(game)).toBe(false);
    hold(game, {}, 12);
    expect(canGoBack(game)).toBe(true);
    press(game, { use: true });
    const line = game.events.filter((event) => event.type === "memory").at(-1);
    expect(line).toMatchObject({ line: expect.not.stringContaining(":)") });
    hold(game, {}, MORNING.fadeAfter + 0.5);
    expect(game.status).toBe("won");
    expect(game.ending).toBe("stayed");
  });

  it("tells a different story to somebody who came alone", () => {
    const withNexus = enterMorning(true).morning!.lines;
    const alone = enterMorning(false).morning!.lines;
    expect(withNexus[1]).not.toBe(alone[1]);
    expect(withNexus).toHaveLength(alone.length);
  });

  it("lets nothing interrupt her, and nobody can fight", () => {
    const game = enterMorning();
    const voice = new Voice(() => 0);
    expect(voice.react(game, { type: "dogBarks", x: 0, y: 0 })).toBeNull();
    press(game, { attack: true });
    expect(happened(game, "swing")).toBe(false);
  });
});
