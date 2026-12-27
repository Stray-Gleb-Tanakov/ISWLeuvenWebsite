/* From NEXUS back to the front door. */

import { describe, expect, it } from "vitest";
import { FLOOR_COUNT, NEXUS_FLOOR, WAY_UP } from "./config";
import { createGame, updateGame } from "./game";
import { countStepsTo, distanceBetween, stepsAt } from "./geometry";
import { floorAt } from "./level";
import { canGoBack, canGoHome, canRing, DOORBELL, HOME } from "./morning";
import { answerPhone } from "./phones";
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
    game.wayUp = { startedAt: 0, dog: null, hasBadge: false, risen: 0 };
    game.events = [];
    climbTo(game, 0);
    return game;
  }

  it("is how the player left it", () => {
    let robotsLeft = 0;
    const game = leaveAndComeBack((before) => {
      before.lockers[0].open = true;
      before.robots = before.robots.slice(0, 5);
      before.kills = 17;
      before.wrecks = [{ x: 3.5, y: 3.5, kind: "drone" }];
      robotsLeft = before.robots.length;
    });
    expect(game.lockers[0].open).toBe(true);
    expect(game.robots).toHaveLength(robotsLeft);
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
        game.wayUp = { startedAt: 0, dog: null, hasBadge: false, risen: 0 };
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

  it("has wrecks that get up again, slower and weaker", () => {
    const game = leaveAndComeBack((before) => {
      before.robots = [];
    });
    const { player } = game;
    game.player.health = 1_000_000;
    game.nextAmbushAt = Infinity;
    /* First they lie still for a moment. */
    game.wrecks = [{ x: player.x, y: player.y, kind: "walker" }];
    hold(game, {}, WAY_UP.wrecksLieStillFor - 0.5);
    expect(game.wrecks[0].isStill).toBeUndefined();
    hold(game, {}, 1);
    game.robots = [];
    let risen = 0;
    for (let attempt = 0; attempt < 30; attempt++) {
      game.wrecks = [{ x: player.x, y: player.y, kind: "walker" }];
      press(game, {});
      if (game.robots.length > 0) risen++;
      const [robot] = game.robots;
      if (robot) {
        expect(robot.isBroken).toBe(true);
        expect(robot.health).toBeLessThan(createRobot(game, "walker", player).health * 0.6);
        expect(robot.stunTime).toBeGreaterThan(1);
      }
      game.robots = [];
      game.wayUp!.risen = 0;
    }
    expect(risen).toBeGreaterThan(6);
    expect(risen).toBeLessThan(24);
  });

  it("never raises more wrecks than it should", () => {
    const game = leaveAndComeBack((before) => {
      before.robots = [];
    });
    game.player.health = 1_000_000;
    game.nextAmbushAt = Infinity;
    const { x, y } = game.player;
    hold(game, {}, WAY_UP.wrecksLieStillFor + 0.1);
    game.wrecks = Array.from({ length: 90 }, () => ({ x, y, kind: "sweeper" as const }));
    press(game, {});
    expect(game.robots.length).toBeGreaterThan(5);
    expect(game.wayUp!.risen).toBeLessThanOrEqual(WAY_UP.mostRise);
    expect(game.robots.length).toBeLessThanOrEqual(WAY_UP.mostRise);
  });

  it("has Jonas on the phone on floor 2", () => {
    const game = createGame(4, 1);
    goDown(game);
    game.wayUp = { startedAt: 0, dog: null, hasBadge: false, risen: 0 };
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
