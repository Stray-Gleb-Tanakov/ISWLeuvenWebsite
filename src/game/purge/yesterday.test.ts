/* Yesterday's You, Dial-Up and the quiet floor. */

import { describe, expect, it } from "vitest";
import { makeNoise } from "./awareness";
import { DIAL_UP, FLOORS, RECORDING, YESTERDAY } from "./config";
import { damageRobot } from "./damage";
import { chooseUpgrade, createGame, updateGame } from "./game";
import { countStepsTo, distanceBetween, stepsAt } from "./geometry";
import { createQuietLevel } from "./quietFloor";
import { ACTIONS, createYesterday, type Yesterday } from "./recording";
import { addRobot, createEmptyRoom, FRAME, hold, press } from "./testRoom";
import { enterSpecialFloor } from "./specialFloors";
import { TestPlayer } from "./testPlayer";
import type { Game } from "./types";
import { Voice } from "./voice";

function playFor(game: Game, seconds: number) {
  const testPlayer = new TestPlayer();
  for (let time = 0; time < seconds; time += FRAME) {
    game.player.health = 1_000_000;
    updateGame(game, testPlayer.play(game, FRAME), FRAME);
  }
}

function recordRun(seed: number, seconds = 25): { game: Game; yesterday: Yesterday } {
  const game = createGame(seed);
  playFor(game, seconds);
  return { game, yesterday: createYesterday(game)! };
}

describe("Yesterday's You", () => {
  it("remembers where the player walked and what they did", () => {
    const { game, yesterday } = recordRun(12);
    const { steps } = yesterday;
    expect(steps.length).toBeCloseTo(25 / RECORDING.interval, -1);
    expect(distanceBetween(steps[steps.length - 1], game.player)).toBeLessThan(1.5);
    expect(steps.some((step) => step.actions & ACTIONS.attack)).toBe(true);
  });

  it("walks the same way again, in the same level, a few seconds later", () => {
    const { game: first, yesterday } = recordRun(12);
    const game = createGame(999, 0, "curious", yesterday);
    expect(game.level.tiles).toEqual(first.level.tiles);
    game.robots = [];
    game.nextPatrolAt = Infinity;
    game.nextAmbushAt = Infinity;
    game.player.health = 1_000_000;

    const findEcho = () => game.robots.find((robot) => robot.kind === "echo");
    hold(game, {}, YESTERDAY.delay + 1);
    expect(findEcho(), "it waits while the player is standing there").toBeUndefined();
    game.player.x = game.exit.x + 0.5;
    game.player.y = game.exit.y + 0.5;
    hold(game, {}, 0.1);
    const echo = findEcho()!;
    expect(echo).toBeDefined();
    for (let time = 0; time < 6; time += FRAME) {
      press(game, {});
      const hasNoticedPlayer = game.robots.some((robot) => robot.awareness === "hunting");
      if (hasNoticedPlayer) break;
      const step = yesterday.steps[Math.floor(echo.age / RECORDING.interval)];
      expect(distanceBetween(echo, step)).toBeLessThan(2);
    }
  });

  it("only haunts one floor, and never the same level twice", () => {
    const { yesterday } = recordRun(12);
    const game = createGame(999, 0, "curious", yesterday);
    expect(game.isRepeatedLevel).toBe(true);
    playFor(game, 25);
    expect(createYesterday(game)).toBeNull();
    expect(createGame(999, 1, "curious", yesterday).isRepeatedLevel).toBe(false);
  });

  it("isn't made from a run that was over right away", () => {
    const game = createGame(12);
    playFor(game, 3);
    expect(createYesterday(game)).toBeNull();
  });

  it("drops what the player was carrying", () => {
    const game = createEmptyRoom();
    game.yesterday = { ...recordRun(12).yesterday, staples: 60, toner: 4 };
    const echo = addRobot(game, "echo", 8.5, 5.5);
    damageRobot(game, echo, 9999, "blade", game.player);
    const kinds = game.items.map((item) => item.kind);
    expect(kinds.filter((kind) => kind === "staples")).toHaveLength(3);
    expect(kinds).toContain("toner");
    expect(kinds).toContain("heal");
  });
});

describe("Dial-Up", () => {
  it("doesn't notice somebody who stands still in front of it", () => {
    const game = createEmptyRoom();
    game.player.torchOn = true;
    const dialUp = addRobot(game, "dialup", 9.5, 5.5, {
      awareness: "patrol",
      stunTime: 0,
      facing: Math.PI,
      restTime: 99,
    });
    /* Doesn't wander: only what it notices matters here. */
    dialUp.patrolGoal = null;
    hold(game, {}, 0.5);
    expect(dialUp.awareness).toBe("patrol");
  });

  it("screams, then runs to the last sound it heard", () => {
    const game = createEmptyRoom();
    game.player.x = 2.5;
    game.player.y = 2.5;
    const dialUp = addRobot(game, "dialup", 9.5, 5.5, { awareness: "patrol", stunTime: 0 });
    makeNoise(game, { x: 16.5, y: 8.5 }, 7);
    expect(game.events).toContainEqual(expect.objectContaining({ type: "dialUpScreams" }));
    hold(game, {}, DIAL_UP.screamTime - 0.2);
    expect(dialUp.x).toBeCloseTo(9.5, 1);
    hold(game, {}, 2.2);
    expect(distanceBetween(dialUp, { x: 16.5, y: 8.5 })).toBeLessThan(1);
    hold(game, {}, DIAL_UP.listenTime + 0.2);
    expect(dialUp.awareness).toBe("patrol");
  });

  it("goes for the player when it is hit, instead of crashing the game", () => {
    const game = createEmptyRoom();
    const dialUp = addRobot(game, "dialup", 9.5, 5.5, { awareness: "patrol", stunTime: 0 });
    damageRobot(game, dialUp, 10, "staple", game.player);
    hold(game, {}, DIAL_UP.screamTime + 2);
    expect(game.player.health).toBeLessThan(100);
  });

  it("also hits robots that are in the way", () => {
    const game = createEmptyRoom();
    game.player.x = 2.5;
    addRobot(game, "dialup", 10.5, 5.5, { awareness: "patrol", stunTime: 0 });
    const victim = addRobot(game, "walker", 12.5, 5.5);
    makeNoise(game, { x: 14.5, y: 5.5 }, 7);
    hold(game, {}, 3);
    expect(victim.health).toBeLessThanOrEqual(0);
  });
});

/* It comes after the third floor. */
const QUIET_FLOOR = 2;
const LINES = 14;

describe("the quiet floor", () => {
  it("has a story from the stairs to the lift, in order", () => {
    const { level, start, exit, places } = createQuietLevel();
    const steps = countStepsTo(level, { x: exit.x + 0.5, y: exit.y + 0.5 });
    expect(stepsAt(level, steps, start)).toBeGreaterThan(200);
    expect(places).toHaveLength(LINES);
    for (const place of places) expect(stepsAt(level, steps, place)).toBeGreaterThanOrEqual(0);
  });

  it("comes after the third floor, without robots, and leads to the fourth", () => {
    const game = createGame(7, QUIET_FLOOR);
    game.status = "choosingUpgrade";
    game.upgradeChoices = ["coffee"];
    chooseUpgrade(game, "coffee");
    expect(game.special === "quiet").toBe(true);
    expect(game.robots).toHaveLength(0);
    game.events = [];
    playFor(game, 180);
    const lines = game.events.filter((event) => event.type === "memory");
    expect(lines).toHaveLength(LINES);
    expect(game.special === "quiet").toBe(false);
    expect(game.floor).toBe(QUIET_FLOOR + 1);
    expect(game.status).toBe("playing");
  });

  it("gives every line the time to be read, even if the player runs straight to the lift", () => {
    const game = createGame(7, QUIET_FLOOR);
    enterSpecialFloor(game, "quiet");
    const start = game.time;
    const toldAt: number[] = [];
    const testPlayer = new TestPlayer();
    while (game.special === "quiet" && game.time < start + 200) {
      updateGame(game, testPlayer.play(game, FRAME), FRAME);
      if (game.events.some((event) => event.type === "memory")) toldAt.push(game.time);
      game.events = [];
    }
    expect(toldAt).toHaveLength(LINES);
    const pauses = toldAt.slice(1).map((time, index) => time - toldAt[index]);
    expect(Math.min(...pauses)).toBeGreaterThan(5);
  });

  it("goes dark when the plug is pulled, and only then", () => {
    const game = createGame(7, QUIET_FLOOR);
    enterSpecialFloor(game, "quiet");
    const wasDark: boolean[] = [];
    game.story.unlocked = LINES;
    while (game.story.told < LINES) {
      hold(game, {}, 0.5);
      wasDark[game.story.told] = game.story.isDark;
    }
    const darkLines = wasDark.flatMap((isDark, line) => (isDark ? [line] : []));
    expect(darkLines).toEqual([9, 10]);
  });

  it("lets nothing interrupt her story", () => {
    const game = createGame(7, QUIET_FLOOR);
    enterSpecialFloor(game, "quiet");
    const voice = new Voice();
    expect(voice.react(game, { type: "liftPowered" })).toBeNull();
    expect(voice.react(game, { type: "torchEmpty" })).toBeNull();
    expect(voice.react(game, { type: "memory", line: "open day" })).toBe("open day");
  });

  it("lets somebody who knows the story leave early", () => {
    const game = createGame(7, QUIET_FLOOR);
    enterSpecialFloor(game, "quiet");
    press(game, { use: true });
    expect(game.story.told).toBe(0);
    game.player.x = game.exit.x - 0.8;
    game.player.y = game.exit.y + 0.5;
    hold(game, {}, 1);
    expect(game.special === "quiet").toBe(true);
    press(game, { use: true });
    hold(game, { forward: 1 }, 8);
    expect(game.special === "quiet").toBe(false);
  });

  it("has somebody behind the player, who is gone when they look", () => {
    const game = createGame(7, QUIET_FLOOR);
    enterSpecialFloor(game, "quiet");
    const last = game.story.places[LINES - 1];
    Object.assign(game.story, { unlocked: LINES, told: LINES - 1 });
    Object.assign(game.player, { x: last.x, y: last.y, angle: 0 });
    hold(game, {}, 0.2);
    expect(game.robots).toHaveLength(1);
    const [figure] = game.robots;
    damageRobot(game, figure, 9999, "blade", game.player);
    expect(game.robots).toHaveLength(1);
    game.player.angle = Math.atan2(figure.y - game.player.y, figure.x - game.player.x);
    hold(game, {}, 1);
    expect(game.robots).toHaveLength(0);
    expect(game.player.health).toBe(100);
  });
});

it("every floor says how many cables and terminals it has", () => {
  for (const floor of FLOORS.slice(0, 5)) {
    expect(floor.cables).toBeGreaterThan(0);
    expect(floor.terminals).toBeGreaterThan(0);
  }
});
