/* The robots learn from the player. */

import { describe, expect, it } from "vitest";
import { createGame } from "./game";
import { enterFloor } from "./floors";
import { distanceBetween } from "./geometry";
import { leadAngle } from "./lessons";
import { boardInView, holdMeeting, type LessonId } from "./notes";
import { addRobot, createEmptyRoom, hold, press, unaware } from "./testRoom";
import type { Game, GameEvent } from "./types";
import { damagePlayer } from "./damage";
import { openTerminal, runCommand } from "./commands";

const happened = (game: Game, type: GameEvent["type"]) =>
  game.events.some((event) => event.type === type);

function roomWithLesson(lesson: LessonId): Game {
  const game = createEmptyRoom();
  game.notes.learned = [lesson];
  return game;
}

describe("the notes about the player", () => {
  it("count what the player does", () => {
    const game = createEmptyRoom();
    press(game, { attack: true });
    press(game, { jump: true });
    hold(game, {}, 1);
    game.player.angle = 0;
    press(game, { sideways: 1, dash: true });
    const { habits, dashesRight, dashesLeft } = game.notes;
    expect(habits.blade).toBe(1);
    expect(habits.jump).toBe(1);
    expect(habits.dash).toBe(1);
    expect(dashesRight).toBe(1);
    expect(dashesLeft).toBe(0);
    expect(habits.light).toBeGreaterThan(0.9);
  });

  it("teach one thing on floor 2 and three on floor 4, the biggest habits first", () => {
    const learnedOn = (floor: number) => {
      const game = createEmptyRoom();
      game.floor = floor;
      Object.assign(game.notes.habits, { blade: 400, jump: 100, dash: 60, hook: 2 });
      holdMeeting(game);
      return game.notes.learned;
    };
    expect(learnedOn(1)).toEqual(["blade"]);
    expect(learnedOn(3)).toEqual(["blade", "jump", "dash"]);
  });

  it("cross a habit out when the player stops", () => {
    const game = createEmptyRoom();
    game.floor = 1;
    game.notes.habits.jump = 60;
    holdMeeting(game);
    expect(game.notes.learned).toEqual(["jump"]);
    game.floor = 2;
    game.notes.habits.guns = 90;
    holdMeeting(game);
    expect(game.notes.learned).toEqual(["guns"]);
    expect(game.notes.crossedOut).toEqual(["jump"]);
    expect(game.notes.board.join("\n")).toContain("crossed out: the jumping thing");
    expect(game.notes.toRead).toContain("you stopped");
  });

  it("hang on a board near the start of the next floor, and ISW-Chan reads them", () => {
    let boards = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const game = createGame(seed);
      Object.assign(game.notes.habits, { dash: 50 });
      Object.assign(game.notes, { dashesLeft: 40, dashesRight: 5 });
      game.events = [];
      enterFloor(game, 1);
      const board = game.props.find((prop) => prop.kind === "whiteboard");
      if (!board) continue;
      boards++;
      expect(distanceBetween(board, game.player)).toBeLessThan(6.1);
      Object.assign(game.player, { x: board.x - 1.5, y: board.y, angle: 0 });
      expect(boardInView(game)?.join(" ")).toContain("dashes to the left. 40 of 45 times");
      game.robots = [];
      game.player.health = 1_000_000;
      hold(game, {}, 8);
      const read = game.events.find((event) => event.type === "notesRead");
      expect(read).toMatchObject({ line: expect.stringContaining("dashes to the left") });
    }
    expect(boards).toBeGreaterThanOrEqual(5);
  });

  it("can be read on a terminal", () => {
    const game = createEmptyRoom();
    openTerminal(game, { x: 5.5, y: 4.5, usesLeft: 1, hasOffered: true });
    expect(runCommand(game, "notes").join(" ")).toContain("empty");
    game.floor = 1;
    game.notes.habits.sneak = 9;
    holdMeeting(game);
    expect(runCommand(game, "notes").join(" ")).toContain("in the back");
  });
});

describe("what the robots do with them", () => {
  it("they step back after a swing", () => {
    const distanceAfterSwing = (game: Game) => {
      const robot = addRobot(game, "drone", 7.8, 5.5, { stunTime: 0, cooldown: 99 });
      press(game, { attack: true });
      hold(game, {}, 0.25);
      return distanceBetween(robot, game.player);
    };
    const normal = distanceAfterSwing(createEmptyRoom());
    expect(distanceAfterSwing(roomWithLesson("blade"))).toBeGreaterThan(normal + 0.5);
  });

  it("they jump out of the crosshair, but not every time", () => {
    const game = roomWithLesson("guns");
    game.player.weapon = "stapler";
    const robot = addRobot(game, "sweeper", 11.5, 5.5, { stunTime: 0, windup: 0 });
    press(game, {});
    expect(happened(game, "robotDodges")).toBe(true);
    game.events = [];
    robot.y = 5.5;
    hold(game, {}, 0.5);
    expect(happened(game, "robotDodges")).toBe(false);
  });

  it("they aim at where the player is going", () => {
    const game = roomWithLesson("dash");
    game.player.speedY = 5;
    const from = { x: 12, y: 5.5 };
    /* The player goes south. For a robot in the east that is to the left. */
    expect(leadAngle(game, from, 7.5)).toBeLessThan(-0.2);
    game.player.speedY = 0;
    expect(leadAngle(game, from, 7.5)).toBe(0);
    game.notes.learned = [];
    game.player.speedY = 5;
    expect(leadAngle(game, from, 7.5)).toBe(0);
  });

  it("they shoot at whoever lands", () => {
    const game = roomWithLesson("jump");
    const drone = addRobot(game, "drone", 11.5, 5.5, { stunTime: 0, cooldown: 50 });
    press(game, { jump: true });
    hold(game, {}, 1);
    expect(happened(game, "landed")).toBe(true);
    expect(drone.cooldown).toBeLessThan(5);
  });

  it("they cut the cable of the hook", () => {
    const game = roomWithLesson("hook");
    addRobot(game, "drone", 7.5, 7.5);
    game.player.angle = 0;
    hold(game, { hook: true }, 0.6);
    expect(happened(game, "cableCut")).toBe(true);
    expect(game.player.hook).toBeNull();
    expect(game.player.hookCooldown).toBeGreaterThan(1);
  });

  it("they look behind them", () => {
    const game = roomWithLesson("sneak");
    const robot = addRobot(game, "sweeper", 12.5, 5.5, { ...unaware, facing: 0 });
    press(game, { crouch: true });
    expect(Math.abs(robot.facing)).toBeGreaterThan(3);
  });

  it("they go for the light", () => {
    const game = roomWithLesson("light");
    damagePlayer(game, 5, { x: 0, y: 0 }, "test");
    expect(game.player.battery).toBeLessThan(90);
  });
});
