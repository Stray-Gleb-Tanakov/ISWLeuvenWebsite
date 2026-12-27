/* The diary of a run. */

import { describe, expect, it } from "vitest";
import { damagePlayer } from "./damage";
import { describeRun, keepDiary } from "./diary";
import { createGame, NO_INPUT } from "./game";
import { carryOn, packRun } from "./savedRun";
import { Session } from "./session";
import { enterSpecialFloor } from "./specialFloors";
import { TestPlayer } from "./testPlayer";
import type { Game, GameEvent } from "./types";

function happen(game: Game, seconds: number, ...events: GameEvent[]) {
  game.time += seconds;
  game.events.push(...events);
  keepDiary(game);
  game.events = [];
}

const linesOf = (game: Game) => describeRun(game).split("\n");

describe("the diary", () => {
  it("has a line for every place, with how long it took and what happened there", () => {
    const game = createGame(3);
    game.events = [];
    happen(game, 0);
    happen(game, 80, { type: "pickup", kind: "fuse" });
    damagePlayer(game, 34, { x: 1, y: 1 }, "the Day Shift. you were breathing");
    damagePlayer(game, 30, { x: 1, y: 1 }, "the Day Shift");
    damagePlayer(game, 5, { x: 1, y: 1 }, "a loose cable");
    happen(game, 10, { type: "lockerShuts" }, { type: "lockerShuts" }, { type: "clockedOut", look: 1, left: 5 });
    enterSpecialFloor(game, "lift");
    game.events = [];
    happen(game, 0);
    happen(game, 65);
    const [title, first, lift, end] = linesOf(game);
    expect(title).toBe("run diary, seed 3");
    expect(first).toBe(
      "floor 1 1:30 · fuses at 1:20 · hurt by the Day Shift 64, a loose cable 5 · clocked out 1 · hid in a locker 2",
    );
    expect(lift).toBe("stuck lift 1:05");
    expect(end).toMatch(/^stopped playing: stuck lift at \d+,\d+ with 31 health, after 2:35$/);
  });

  it("knows which doors somebody knocked on, and who opened", () => {
    const game = createGame(3, 1);
    enterSpecialFloor(game, "panelki");
    game.events = [];
    const flats = game.panelki!.flats;
    const knockOn = (isDoor: (flat: (typeof flats)[number]) => boolean) => {
      game.panelki!.talk = { flat: flats.find(isDoor)!, nextAt: 0 };
      happen(game, 5, { type: "knocks", x: 0, y: 0 });
    };
    knockOn(({ neighbour }) => neighbour === "soup");
    knockOn(({ kind }) => kind === "nobody");
    knockOn(({ kind }) => kind === "robots");
    happen(game, 1, { type: "flatOpens", isDark: true, x: 0, y: 0 });
    expect(linesOf(game)[1]).toContain("doors: soup, dark, dark (robots)");
  });

  it("goes on after a break, and starts empty when the save is older than the diary", () => {
    const game = createGame(3);
    happen(game, 0);
    happen(game, 90);
    const save = packRun(game, { floor: 1, special: null });
    const later = carryOn(save, null)!;
    later.events = [];
    happen(later, 1);
    expect(later.diary.map(({ place }) => place)).toEqual(["floor 1", "stuck lift"]);

    const old = JSON.parse(save) as { state: Partial<Game> };
    delete old.state.diary;
    expect(carryOn(JSON.stringify(old), null)!.diary).toEqual([]);
  });

  it("is written while somebody plays, until the end", () => {
    const session = new Session(createGame(27), true);
    const testPlayer = new TestPlayer();
    session.autoPlay = (game, seconds) => testPlayer.play(game, seconds);
    const { game } = session;
    for (let frame = 0; frame < 60 * 60 && game.status === "playing" && game.floor === 0; frame++) {
      session.update(1 / 60, () => ({}) as never);
    }
    if (game.status === "playing") damagePlayer(game, 9999, game.player, "the Night Shift");
    session.update(1 / 60, () => ({}) as never);
    const lines = linesOf(game);
    expect(lines[1]).toMatch(/^floor 1 \d+:\d\d/);
    expect(lines[2]).toMatch(/^ended: .+, floor 1 at/);
    expect(lines.every((line) => line.length < 400)).toBe(true);
  });

  it("doesn't say that the void hurt anybody, only that it was the end", () => {
    const session = new Session(createGame(27), true);
    const { game } = session;
    game.robots = [];
    const edge = game.level.surfaces.indexOf("void");
    const place = { x: (edge % game.level.width) + 0.5, y: Math.floor(edge / game.level.width) + 0.5 };
    session.autoPlay = () => NO_INPUT;
    session.update(1 / 60, () => ({}) as never);
    Object.assign(game.player, { ...place, z: 0, isOnGround: false });
    for (let frame = 0; frame < 60 * 5 && game.status === "playing"; frame++) {
      session.update(1 / 60, () => ({}) as never);
    }
    const lines = linesOf(game);
    expect(lines[1]).not.toContain("void");
    expect(lines[2]).toMatch(/^ended: the void, floor 1 at/);
  });
});
