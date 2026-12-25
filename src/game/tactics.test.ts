import { afterEach, describe, expect, it, vi } from "vitest";
import { createInitialState, gameReducer } from "./engine";
import { giftRoomOn, isGiftATrap } from "./giftRoom";
import { groupRepeats } from "./logLines";
import { canSeePlayer } from "./sight";
import type { Enemy, GameState } from "./types";

afterEach(() => vi.restoreAllMocks());

const OPEN_ROOM = ["##########", "#........#", "#........#", "#........#", "##########"];

function startRun(): GameState {
  return gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg" });
}

/* A small lit room with the player at (2, 2), looking east, and one enemy. */
function roomWithEnemy(x: number, y: number, map = OPEN_ROOM): GameState {
  const started = startRun();
  const template = started.enemies.find((enemy) => !enemy.isBoss)!;
  const enemy: Enemy = {
    ...template,
    id: "target", x, y, floor: 0, alive: true,
    trait: undefined, swarm: undefined, behavior: undefined, chasing: 0,
    stats: { ...template.stats, hp: 500, maxHp: 500, def: 0 },
  };
  return {
    ...started,
    maps: started.maps.map((other, floor) => (floor === 0 ? map : other)),
    enemies: [enemy],
    npcs: [], puzzles: [], merchants: [], uplinks: [], traps: [], groundItems: [], doors: [],
    powerOut: undefined, floorEvent: undefined, sideJob: undefined, huntedFloor: undefined,
    onMap: true, facing: 2, spawnTimer: 999,
    player: { ...started.player!, x: 2, y: 2 },
  };
}

function fight(state: GameState): GameState {
  return { ...state, mode: "COMBAT", currentEnemy: state.enemies[0] };
}

describe("enemies", () => {
  it("need to see the player: a wall in between hides them", () => {
    const withWall = ["##########", "#...#....#", "#...#....#", "#...#....#", "##########"];
    const open = roomWithEnemy(7, 2);
    const hidden = roomWithEnemy(7, 2, withWall);
    expect(canSeePlayer(open, open.enemies[0])).toBe(true);
    expect(canSeePlayer(hidden, hidden.enemies[0])).toBe(false);
  });

  it("keep chasing for a few steps after losing sight, then give up", () => {
    const withWall = ["##########", "#...#....#", "#...#....#", "#...#....#", "##########"];
    let state = roomWithEnemy(8, 2, withWall);
    state = { ...state, enemies: [{ ...state.enemies[0], chasing: 2 }] };
    const step = (dy: number) => gameReducer(state, { type: "MOVE", dx: 0, dy });
    state = step(-1);
    expect(state.enemies[0].x).toBeLessThan(8);
    state = step(1);
    const { x, y } = state.enemies[0];
    state = step(-1);
    expect(state.enemies[0].chasing).toBe(0);
    expect(state.enemies[0]).toMatchObject({ x, y });
  });

  it("notice a flashlight in the dark from further away", () => {
    const dark = {
      ...roomWithEnemy(8, 2),
      powerOut: { floor: 0, x: 0, y: 0, on: false },
    };
    const withLight = { ...dark, flashlight: { on: true, battery: 80 } };
    const without = { ...dark, flashlight: { on: false, battery: 80 } };
    expect(canSeePlayer(withLight, dark.enemies[0])).toBe(true);
    expect(canSeePlayer(without, dark.enemies[0])).toBe(false);
  });
});

describe("shoving", () => {
  it("into a rack hurts and stuns", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.9);
    const state = fight({ ...roomWithEnemy(3, 1), facing: 1 });
    const after = gameReducer(state, { type: "SHOVE" });
    expect(after.log.join(" ")).toContain("into a rack");
    expect(after.currentEnemy!.stats.hp).toBeLessThan(500);
    expect(after.player!.stats.hp).toBe(state.player!.stats.hp);
    const again = gameReducer(after, { type: "SHOVE" });
    expect(again.currentEnemy!.stats.hp).toBe(after.currentEnemy!.stats.hp);
  });

  it("into open space gets it off you, and never moves a boss", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.9);
    const state = fight(roomWithEnemy(3, 2));
    const after = gameReducer(state, { type: "SHOVE" });
    expect(after.mode).toBe("EXPLORE");
    expect(after.enemies[0].x).toBe(4);

    const boss = { ...state.enemies[0], isBoss: true };
    const withBoss = { ...state, enemies: [boss], currentEnemy: boss };
    expect(gameReducer(withBoss, { type: "SHOVE" }).enemies[0].x).toBe(3);
  });
});

describe("the room she prepared", () => {
  /* The tile left of the box, so that the next step opens it. */
  function besideBox(affection: number) {
    for (let attempt = 0; attempt < 300; attempt++) {
      const started = { ...startRun(), iswAffection: affection };
      for (const floor of [1, 2, 3]) {
        const gift = giftRoomOn(started, floor);
        if (!gift || started.maps[floor][gift.box.y][gift.box.x - 1] !== ".") continue;
        const player = { ...started.player!, floor, x: gift.box.x - 1, y: gift.box.y };
        return { ...started, player, enemies: [], traps: [], powerOut: undefined, spawnTimer: 999 };
      }
    }
    throw new Error("no gift room found");
  }

  it("opens once, with either a gift or a trap inside", () => {
    for (let run = 0; run < 12; run++) {
      const state = besideBox(run % 2 === 0 ? 90 : 5);
      const after = gameReducer(state, { type: "MOVE", dx: 1, dy: 0 });
      if (isGiftATrap(state)) {
        expect(after.giftOpened).toBe("trap");
        expect(after.enemies.length).toBeGreaterThan(0);
      } else {
        expect(after.giftOpened).toBe("gift");
        expect(after.player!.credits).toBeGreaterThan(state.player!.credits);
      }
      expect(giftRoomOn(after, after.player!.floor)).toBeNull();
    }
  });

  it("is a gift far more often when she likes the player", () => {
    const traps = (affection: number) =>
      Array.from({ length: 200 }, (_, seed) => ({ seed: seed * 7919, iswAffection: affection }))
        .filter((state) => isGiftATrap(state as GameState)).length;
    expect(traps(90)).toBeLessThan(50);
    expect(traps(5)).toBeGreaterThan(120);
  });
});

it("the log puts repeated messages on one line", () => {
  expect(groupRepeats(["a", "a", "a", "b", "", "", "a"])).toEqual(["a (x3)", "b", "", "a"]);
});
