/* Saving between two floors, and carrying on later. */

import { describe, expect, it } from "vitest";
import { describeClosing, welcomeBack } from "./closedTab";
import { AMMO, FLOOR_COUNT } from "./config";
import { rememberFloor } from "./floorMemory";
import { chooseUpgrade, createGame, NO_INPUT, updateGame } from "./game";
import { createIntern } from "./intern";
import { carryOn, packRun, placeInSave } from "./savedRun";
import { Session } from "./session";
import { createRobot } from "./spawn";
import { enterSpecialFloor, goDown } from "./specialFloors";
import { TestPlayer } from "./testPlayer";
import { FRAME, hold, THROUGH_THE_DOOR } from "./testRoom";
import type { Game } from "./types";
import { climbTo, startWayUp } from "./wayUp";

const HOUR = 3_600_000;
const IMMORTAL = 1_000_000;

function saveOf(game: Game): string {
  const saves = game.events.flatMap((event) => (event.type === "runSaved" ? [event.save] : []));
  return saves[saves.length - 1];
}

/* What one of the fast version looked like: with style points, a crowd on every floor, and without hands. */
function saveFromFastTimes(): string {
  const game = createGame(12, 2);
  rememberFloor(game);
  const saved = JSON.parse(packRun(game, { floor: 3, special: null }));
  const { state } = saved;
  const { robots } = state.memories[2];
  state.memories[2].robots = Array.from({ length: 50 }, () => robots[0]);
  Object.assign(state, { style: { points: 300 }, score: 1234 });
  Object.assign(state.player, { upgrades: ["rebound", "vest"], ammo: { staples: 180, toner: 40 } });
  state.notes.habits = { dash: 60, hook: 12 };
  delete state.player.hands;
  delete state.rope;
  delete state.helpdesk;
  return JSON.stringify(saved);
}

describe("a saved run", () => {
  it("of the fast version goes on in the slow one", () => {
    const game = carryOn(saveFromFastTimes(), null)!;
    expect(game.special).toBe("quiet");
    expect(game.player.upgrades).toEqual(["vest"]);
    expect(game.player.ammo.staples).toBeLessThanOrEqual(AMMO.staples.max);
    expect(game.memories[2]!.robots.length).toBeLessThan(10);
    game.player.health = IMMORTAL;
    hold(game, { forward: 1, attack: true }, 2);
    expect(game.status).toBe("playing");
    expect(game.notes.habits.run).toBeGreaterThanOrEqual(0);
  });

  it("arrives on the next floor with everything the player had", () => {
    const game = createGame(12);
    game.intern = createIntern(game, game.player);
    Object.assign(game.player, { health: 43, plate: 20, weapons: ["cutter", "stapler"] });
    game.player.ammo.staples = 13;
    game.player.hands.loaded.staples = 4;
    game.status = "choosingUpgrade";
    game.upgradeChoices = ["legDay"];
    game.events = [];
    chooseUpgrade(game, "legDay");
    expect(placeInSave(saveOf(game))).toEqual({ floor: 0, special: "lift" });

    const later = carryOn(saveOf(game), null)!;
    expect(later.special).toBe("lift");
    expect(later.status).toBe("playing");
    expect(later.player.health).toBe(game.player.health);
    expect(later.player.upgrades).toEqual(["legDay"]);
    expect(later.player.weapons).toEqual(["cutter", "stapler"]);
    expect(later.player.ammo.staples).toBe(13);
    expect(later.player.hands.loaded.staples).toBe(4);
    expect(later.intern).not.toBeNull();
    expect(later.time).toBeCloseTo(game.time, 5);
  });

  it("builds the same floor again", () => {
    const game = createGame(12);
    game.special = "lift";
    game.events = [];
    goDown(game);
    const later = carryOn(saveOf(game), null)!;
    expect(later.floor).toBe(1);
    expect(later.level.tiles).toEqual(game.level.tiles);
    expect(later.robots.map(({ kind, x, y }) => [kind, x, y])).toEqual(
      game.robots.map(({ kind, x, y }) => [kind, x, y]),
    );
  });

  it("knows what the floors on the way back up looked like, and stays small", () => {
    const game = createGame(12);
    for (let floor = 0; floor < FLOOR_COUNT; floor++) {
      game.wrecks.push({ x: 5 + floor, y: 5, kind: "drone" });
      goDown(game);
      while (game.special) goDown(game);
    }
    startWayUp(game, createRobot(game, "nexus", game.player), true);
    climbTo(game, 3);
    game.events = [];
    /* The next one is floor 3, where the player left a wreck. */
    game.exit = { x: Math.floor(game.player.x), y: Math.floor(game.player.y) };
    hold(game, {}, THROUGH_THE_DOOR);
    const save = saveOf(game);
    expect(save.length).toBeLessThan(700_000);
    expect(placeInSave(save)).toEqual({ floor: 2, special: null });

    const later = carryOn(save, null)!;
    expect(later.floor).toBe(2);
    expect(later.wayUp!.dog).not.toBeNull();
    expect(later.wrecks).toEqual(game.wrecks);
    expect(later.level.surfaces).toEqual(game.level.surfaces);
    const differences = later.level.floors.map((height, index) => height - game.level.floors[index]);
    expect(Math.max(...differences.map(Math.abs))).toBeLessThan(0.001);
  });

  it("is thrown away when it's broken", () => {
    const save = (text: string | null) => [placeInSave(text), text && carryOn(text, null)];
    expect(save(null)).toEqual([null, null]);
    expect(save("{")).toEqual([null, null]);
    expect(save('{"version":0,"next":{"floor":1,"special":null}}')).toEqual([null, null]);
    expect(save('{"version":1,"next":{"floor":99,"special":null}}')).toEqual([null, null]);
    expect(carryOn('{"version":1,"next":{"floor":1,"special":null},"state":7}', null)).toBeNull();
  });

  /* The tab is closed at every door, all the way down and all the way up. */
  it("can be finished with a break on every floor", async () => {
    let game = createGame(22);
    let testPlayer = new TestPlayer();
    let breaks = 0;
    let steps = 0;
    while (game.status === "playing" || game.status === "choosingUpgrade") {
      game.player.health = IMMORTAL;
      updateGame(game, testPlayer.play(game, FRAME), FRAME);
      const save = saveOf(game);
      game.events = [];
      if (++steps % 4000 === 0) await new Promise((resolve) => setTimeout(resolve));
      if (game.time - game.floorStartedAt > 900) throw new Error(`stuck on ${game.floor} ${game.special}`);
      if (!save) continue;
      game = carryOn(save, null)!;
      testPlayer = new TestPlayer();
      breaks++;
    }
    expect(game.ending).toBe("home");
    expect(breaks).toBeGreaterThan(FLOOR_COUNT * 2);
  }, 120_000);
});

describe("ISW-Chan", () => {
  it("notices when somebody closes the tab", () => {
    const game = createGame(3);
    const first = describeClosing(game, null, 0);
    expect(welcomeBack(game, first, HOUR)).toBe("you closed the tab. i saw that.");
    expect(welcomeBack(game, first, HOUR * 9)).toContain("9 hours");
    const second = describeClosing(game, first, 0);
    expect(second.times).toBe(2);
    expect(welcomeBack(game, second, HOUR)).toContain("again");
  });

  it("especially when they were about to die", () => {
    const game = createGame(3);
    game.player.health = 12;
    game.robots = [createRobot(game, "drone", game.player, "patrol")];
    expect(describeClosing(game, null, 0).wasDying).toBe(false);
    game.robots[0].awareness = "hunting";
    const closed = describeClosing(game, null, 0);
    expect(welcomeBack(game, closed, 1)).toContain("coincidence");
  });

  it("can finish her sentence before the next one starts", () => {
    const save = (() => {
      const game = createGame(12);
      game.special = "lift";
      game.events = [];
      goDown(game);
      return saveOf(game);
    })();
    const session = new Session(carryOn(save, null)!, true);
    session.waitsBeforeTalking = 2;
    let spokeAt: number | null = null;
    for (let time = 0; time < 4 && spokeAt === null; time += 0.05) {
      if (session.update(0.05, () => NO_INPUT).line) spokeAt = time;
    }
    expect(spokeAt).toBeGreaterThan(1.8);
    expect(spokeAt).toBeLessThan(2.2);
  });

  it("says nothing where she can't be heard", () => {
    const game = createGame(3);
    const closed = describeClosing(game, null, 0);
    enterSpecialFloor(game, "quiet");
    expect(welcomeBack(game, closed, 1)).toBeNull();
    enterSpecialFloor(game, "snow");
    expect(welcomeBack(game, closed, 1)).toMatch(/^\[you\]/);
  });
});
