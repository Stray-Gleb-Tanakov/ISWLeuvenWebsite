/* The helpdesk: people who have been on hold since 2019. */

import { describe, expect, it } from "vitest";
import { makeNoise } from "./awareness";
import { damageRobot } from "./damage";
import { rememberFloor } from "./floorMemory";
import { createGame } from "./game";
import { distanceBetween } from "./geometry";
import { callersOn, callNext, isAngry, lineInReach, pullLine, pullTicket } from "./helpdesk";
import { HELPDESK, HELPDESK_FLOOR, ON_HOLD, PICK_UP } from "./helpdeskConfig";
import { BEHIND, DESK, IN_FRONT, NEXT_BUTTON, WAITING_ROOM } from "./helpdeskPlan";
import { linesFor } from "./pickUp";
import { hold, press } from "./testRoom";
import type { Game, GameEvent, Robot } from "./types";
import { climbTo } from "./wayUp";

const count = (game: Game, type: GameEvent["type"]) => game.events.filter((event) => event.type === type).length;
const statesOf = (robots: Robot[]) => robots.map(({ call }) => call!.state);

/* Only the people on hold are there. */
function enterHelpdesk(seed = 3): Game {
  const game = createGame(seed, HELPDESK_FLOOR);
  game.robots = game.robots.filter(({ call }) => call);
  Object.assign(game, { cables: [], nextAmbushAt: Infinity });
  game.player.health = 100_000;
  press(game, {});
  return game;
}

const standAt = (game: Game, x: number, y: number, angle = 0) => {
  Object.assign(game.player, { x, y, z: 0, angle, speedX: 0, speedY: 0 });
};

describe("the waiting room", () => {
  it("is full of people who don't mind anybody that keeps quiet", () => {
    const game = enterHelpdesk();
    expect(callersOn(game, "guests")).toHaveLength(11);
    expect(callersOn(game, "operators").length).toBeGreaterThan(3);
    pullTicket(game);
    standAt(game, WAITING_ROOM.left + 1, WAITING_ROOM.middle);
    hold(game, { forward: 1 }, 5);
    expect(isAngry(game)).toBe(false);
    expect(game.helpdesk!.isMusicOn).toBe(true);
    expect(new Set(statesOf(game.robots))).toEqual(new Set(["sitting"]));
  });

  it("goes silent when somebody cuts the line, and they get up, but only on that side of the counter", () => {
    const game = enterHelpdesk();
    standAt(game, 17, WAITING_ROOM.middle);
    makeNoise(game, game.player, ON_HOLD.annoyedFrom + 2);
    expect(count(game, "musicStops")).toBe(1);
    hold(game, {}, ON_HOLD.staresFor + ON_HOLD.staresForSpread + ON_HOLD.riseTime + 0.2);
    const standing = statesOf(callersOn(game, "guests")).filter((state) => state === "up").length;
    expect(standing).toBeGreaterThan(2);
    expect(standing).toBeLessThanOrEqual(ON_HOLD.mostStanding);
    expect(statesOf(callersOn(game, "operators"))).not.toContain("up");
  });

  it("really comes for the player, as far as the cords reach, and sits down again later", () => {
    const game = enterHelpdesk();
    standAt(game, 15.6, WAITING_ROOM.middle);
    makeNoise(game, game.player, 12);
    hold(game, {}, 9);
    expect(game.player.health).toBeLessThan(100_000);
    for (const robot of game.robots) {
      const { socket } = robot.call!;
      expect(distanceBetween(robot, socket)).toBeLessThan(ON_HOLD.cord + 0.3);
    }
    standAt(game, 4, 14.5);
    hold(game, {}, HELPDESK.staysAngryFor + 16);
    expect(new Set(statesOf(game.robots))).toEqual(new Set(["sitting"]));
    expect(game.helpdesk!.isMusicOn).toBe(true);
  });

  it("lets nobody walk through somebody who stands there", () => {
    const game = enterHelpdesk();
    const [robot] = callersOn(game, "guests");
    Object.assign(robot, { x: 17, y: WAITING_ROOM.middle, awareness: "hunting", stunTime: 0, cooldown: 99 });
    Object.assign(robot.call!, { state: "up", time: 0, socket: { x: 17, y: WAITING_ROOM.middle } });
    game.helpdesk!.angryUntil = Infinity;
    game.robots = [robot];
    standAt(game, 15.5, WAITING_ROOM.middle);
    let closest = Infinity;
    for (let step = 0; step < 90; step++) {
      press(game, { forward: 1 });
      closest = Math.min(closest, distanceBetween(robot, game.player));
    }
    expect(closest).toBeGreaterThan(ON_HOLD.elbowRoom * 0.8);
  });
});

describe("a cord", () => {
  it("can be cut with the blade, and then nothing holds them back", () => {
    const game = enterHelpdesk();
    const [robot] = callersOn(game, "guests");
    robot.call!.state = "up";
    robot.awareness = "hunting";
    damageRobot(game, robot, 10, "blade", game.player);
    expect(robot.call!.isCut).toBe(true);
    expect(count(game, "cordCut")).toBe(1);
  });

  it("ends in the wall, and whoever pulls the plug there has hung up on them", () => {
    const game = enterHelpdesk();
    const [robot] = callersOn(game, "guests");
    const { socket } = robot.call!;
    const isInNorth = socket.y < WAITING_ROOM.middle;
    standAt(game, socket.x, socket.y + (isInNorth ? 0.5 : -0.5), isInNorth ? -Math.PI / 2 : Math.PI / 2);
    expect(lineInReach(game)).not.toBeNull();
    const kills = game.kills;
    pullLine(game, robot);
    expect(robot.health).toBe(0);
    expect(game.kills).toBe(kills + 1);
    expect(game.wrecks.some(({ caller }) => caller?.state === "hungUp")).toBe(true);
  });
});

describe("the button behind the counter", () => {
  it("calms everybody down, except for the one whose number it is", () => {
    const game = enterHelpdesk();
    makeNoise(game, { x: 17, y: WAITING_ROOM.middle }, 12);
    expect(isAngry(game)).toBe(true);
    standAt(game, NEXT_BUTTON.x + 0.5, NEXT_BUTTON.y, Math.PI);
    press(game, {});
    press(game, { use: true });
    expect(isAngry(game)).toBe(false);
    expect(game.helpdesk!.serving).toBe(HELPDESK.firstNumber + 1);
    const [called, ...others] = game.robots.filter(({ call }) => call!.isNext);
    expect(others).toEqual([]);
    hold(game, {}, 14);
    expect(called.call!.state).toBe("called");
    expect(distanceBetween(called, IN_FRONT)).toBeLessThan(0.6);
  });
});

describe("when the last fuse is in", () => {
  function powerUp(): Game {
    const game = enterHelpdesk();
    standAt(game, BEHIND.x + 0.6, BEHIND.y, Math.PI);
    game.liftPowered = true;
    hold(game, {}, HELPDESK.untilYourTurn + 0.1);
    return game;
  }

  it("it's the player's turn, and all eleven of them get up", () => {
    const game = powerUp();
    expect(count(game, "yourTurn")).toBe(1);
    expect(game.helpdesk!.serving).toBe(HELPDESK.yourNumber);
    hold(game, {}, 4);
    expect(statesOf(callersOn(game, "guests")).every((state) => state === "up")).toBe(true);
    hold(game, {}, HELPDESK.staysAngryFor + 5);
    expect(isAngry(game), "it doesn't pass by itself").toBe(true);
  });

  it("whoever gives up their turn may climb over the counter, and nobody moves", () => {
    const game = powerUp();
    hold(game, {}, 3);
    callNext(game);
    expect(count(game, "turnGivenUp")).toBe(1);
    expect(isAngry(game)).toBe(false);
    hold(game, {}, 14);
    standAt(game, DESK.x + 0.5, WAITING_ROOM.middle);
    game.player.z = HELPDESK.deskHeight;
    hold(game, {}, 1);
    expect(count(game, "climbsOverDesk")).toBe(1);
    expect(isAngry(game)).toBe(false);
  });
});

describe("on the way back up", () => {
  function comeBack(prepare: (game: Game) => void = () => undefined): Game {
    const game = enterHelpdesk();
    prepare(game);
    rememberFloor(game);
    game.wayUp = { startedAt: 0, dog: null, hasBadge: false };
    climbTo(game, HELPDESK_FLOOR);
    game.passage = null;
    return game;
  }

  function ring(game: Game) {
    standAt(game, IN_FRONT.x - 0.5, IN_FRONT.y);
    press(game, {});
    press(game, { use: true });
  }

  const spokenIn = (game: Game) => game.events.flatMap((event) => (event.type === "chanPicksUp" ? [event.line] : []));

  it("the stairs are open all the time. Somebody rings, she picks up, and they all hang up", () => {
    const game = comeBack();
    hold(game, {}, PICK_UP.byHerselfAfter - 1);
    expect(count(game, "counterRings")).toBe(0);
    expect(game.liftPowered).toBe(true);
    const waiting = game.robots.filter(({ call }) => call).length;
    expect(waiting).toBeGreaterThan(10);
    ring(game);
    expect(count(game, "counterRings")).toBe(1);
    const time = PICK_UP.waitsFor + PICK_UP.lineTime * 7 + PICK_UP.betweenClicks * waiting;
    hold(game, {}, time);
    expect(spokenIn(game).slice(0, -1)).toEqual(linesFor(true));
    expect(count(game, "lineDies")).toBe(waiting);
    expect(game.robots.filter(({ call }) => call)).toHaveLength(0);
    expect(game.liftPowered).toBe(true);
    expect(game.helpdesk!.isMusicOn).toBe(false);
    expect(game.kills, "that wasn't the player").toBe(0);
  });

  it("nobody is there any more when the player has broken all of them", () => {
    const game = comeBack((before) => {
      before.robots = [];
    });
    ring(game);
    hold(game, {}, PICK_UP.waitsFor + PICK_UP.lineTime * 6);
    expect(spokenIn(game).slice(0, -1)).toEqual(linesFor(false));
    expect(game.liftPowered).toBe(true);
  });
});
