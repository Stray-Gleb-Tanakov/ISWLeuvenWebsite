import { describe, it, expect, vi, afterEach } from "vitest";
import { createInitialState, gameReducer, SLAM_GAP } from "./engine";
import type { GameState } from "./types";

afterEach(() => vi.restoreAllMocks());

/* a 71 x 41 floor (the generated size): two rooms joined by a doorway at (14,5) and, further down, a second
   doorway at (14,15), so shutting one still leaves a way round. Stairs on the right. */
function floorWith(secondWay: boolean): string[] {
  const rows = Array.from({ length: 41 }, (_, y) => (y === 0 || y === 40 ? "#".repeat(71) : "#" + ".".repeat(69) + "#"));
  const set = (x: number, y: number, ch: string) => { rows[y] = rows[y].slice(0, x) + ch + rows[y].slice(x + 1); };
  for (let y = 1; y < 40; y++) set(14, y, "#");  // a wall between the left and right part
  set(14, 5, ".");                               // the doorway
  if (secondWay) set(14, 15, ".");
  set(60, 5, ">");
  return rows;
}
function at(secondWay: boolean, affection: number, slammedAt?: number): GameState {
  const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg" });
  return {
    ...s, maps: [floorWith(secondWay), ...s.maps.slice(1)], enemies: [], npcs: [], merchants: [], uplinks: [], puzzles: [], groundItems: [], traps: [], doors: [],
    iswAffection: affection, mode: "EXPLORE", spawnTimer: 999, player: { ...s.player!, floor: 0, x: 14, y: 5 },
    slammed: slammedAt === undefined ? undefined : { x: 0, y: 0, floor: 0, at: slammedAt },
  };
}

describe("doors slam behind you when she's cold", () => {
  it("cold, and you just walked through a doorway: it shuts and locks", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.01);
    const after = gameReducer(at(true, 5), { type: "MOVE", dx: 1, dy: 0 });
    expect(after.maps[0][5][14]).toBe("D");
    expect(after.doors.some((d) => d.x === 14 && d.y === 5 && d.locked)).toBe(true);
    expect(after.log.join(" ")).toContain("SLAM");
  });
  it("not when she likes you", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.01);
    expect(gameReducer(at(true, 80), { type: "MOVE", dx: 1, dy: 0 }).maps[0][5][14]).toBe(".");
  });
  it("never if it would cut you off from the stairs", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.01);
    // walking back left through the only doorway: shutting it would trap you away from the stairs
    expect(gameReducer(at(false, 5), { type: "MOVE", dx: -1, dy: 0 }).maps[0][5][14]).toBe(".");
  });
  it("not again right after the last one", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.01);
    const s = at(true, 5, 0);
    expect(gameReducer({ ...s, turnCount: SLAM_GAP - 5 }, { type: "MOVE", dx: 1, dy: 0 }).maps[0][5][14]).toBe(".");
  });
});
