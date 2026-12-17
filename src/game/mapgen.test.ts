import { describe, it, expect } from "vitest";
import { generateFloor, roomNameAt, GEN_W, GEN_H, MIN_EXIT } from "./mapgen";
import { FLOOR_MAPS, floorWalls, parseFloor } from "./data";
import { isWinnable } from "./placement";
import { createInitialState, gameReducer } from "./engine";

const stairsOf = (rows: string[]) => { const y = rows.findIndex((r) => r.includes(">")); return { x: rows[y].indexOf(">"), y }; };
/* steps on foot from a to b (anything that isn't a wall is walkable here) */
function walk(rows: string[], a: { x: number; y: number }, b: { x: number; y: number }): number {
  const d = new Map<number, number>([[a.y * 1000 + a.x, 0]]);
  const q = [a];
  while (q.length) {
    const c = q.shift()!;
    if (c.x === b.x && c.y === b.y) return d.get(c.y * 1000 + c.x)!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = { x: c.x + dx, y: c.y + dy };
      const ch = rows[n.y]?.[n.x];
      if (!ch || ch === "#" || ch === "▓" || d.has(n.y * 1000 + n.x)) continue;
      d.set(n.y * 1000 + n.x, d.get(c.y * 1000 + c.x)! + 1);
      q.push(n);
    }
  }
  return -1;
}
const startOf = (rows: string[]) => { const y = rows.findIndex((r) => r.includes("@")); return { x: rows[y].indexOf("@"), y }; };

describe("generated floors", () => {
  it("floors 1-5 are built from rooms on a grid; floor 6 is still the hand-made NEXUS chamber", () => {
    const s = createInitialState();
    for (let f = 0; f < 5; f++) {
      expect(s.maps[f]).toHaveLength(GEN_H);
      expect(s.maps[f][0]).toHaveLength(GEN_W);
    }
    expect(s.maps[5]).toEqual(floorWalls(5));
  });

  it("start and stairs are both somewhere different every run, the stairs at least MIN_EXIT steps away on foot", () => {
    const starts = new Set<string>(), exits = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) for (let f = 0; f < 5; f++) {
      const rows = generateFloor(f, seed * 104729, FLOOR_MAPS[f]);
      const a = startOf(rows), b = stairsOf(rows);
      expect(walk(rows, a, b), `seed ${seed} floor ${f + 1}`).toBeGreaterThanOrEqual(MIN_EXIT);
      if (f === 0) { starts.add(`${a.x},${a.y}`); exits.add(`${b.x},${b.y}`); }
    }
    expect(starts.size).toBeGreaterThan(12);
    expect(exits.size).toBeGreaterThan(12);
  });

  it("the stairs are never in the only way through (with a mini-boss alive they throw you back)", () => {
    for (let seed = 1; seed <= 60; seed++) for (let f = 0; f < 5; f++) {
      const rows = generateFloor(f, seed * 6151, FLOOR_MAPS[f]);
      const a = startOf(rows), b = stairsOf(rows);
      // how many tiles you can reach from the start
      const open = (r: string[]) => {
        const seen = new Set([a.y * 1000 + a.x]), q = [a];
        while (q.length) {
          const c = q.shift()!;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const ch = r[c.y + dy]?.[c.x + dx], k = (c.y + dy) * 1000 + c.x + dx;
            if (!ch || ch === "#" || ch === "▓" || seen.has(k)) continue;
            seen.add(k); q.push({ x: c.x + dx, y: c.y + dy });
          }
        }
        return seen.size;
      };
      const without = rows.map((r, y) => (y === b.y ? r.slice(0, b.x) + "#" + r.slice(b.x + 1) : r));
      expect(open(without), `seed ${seed} floor ${f + 1}`).toBe(open(rows) - 1);
    }
  }, 60_000);

  it("rooms come from the floor's own pool, and you can tell which room you're in", () => {
    const names = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const rows = generateFloor(2, seed, FLOOR_MAPS[2]);
      const a = startOf(rows);
      names.add(roomNameAt(2, seed, FLOOR_MAPS[2], a.x, a.y) ?? "?");
    }
    expect(names.has("?")).toBe(false);
    expect(names.has("Back Hallway")).toBe(false); // you never start in a corridor piece
    const offices = ["Reception", "Open-Plan Hell", "Corner Office", "Archive", "Private Lift Hall", "Boardroom"];
    for (const n of names) expect(offices).toContain(n);
  });

  it("every generated floor can be won, for many runs", () => {
    for (let seed = 1; seed <= 40; seed++) for (let f = 0; f < 5; f++) {
      const p = parseFloor(f, seed * 7919);
      expect(isWinnable(p.cleanMap.map((r, y) => (y === p.playerStart.y ? r.slice(0, p.playerStart.x) + "@" + r.slice(p.playerStart.x + 1) : r))), `seed ${seed} floor ${f + 1}`).toBe(true);
    }
  }, 60_000);

  it("floor 2 still has her shrine's worn wall, with floor in front of it; floors with a mini-boss still have one", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const rows = generateFloor(1, seed * 31337, FLOOR_MAPS[1]);
      const y = rows.findIndex((r) => r.includes("▓"));
      expect(y, `seed ${seed}`).toBeGreaterThan(0);
      expect(rows[y - 1][rows[y].indexOf("▓")]).toBe(".");
      // ...and nothing gets put there in the finished floor either (enemies, terminals, items)
      const done = parseFloor(1, seed * 31337);
      const sy = done.cleanMap.findIndex((r) => r.includes("▓"));
      const front = { x: done.cleanMap[sy].indexOf("▓"), y: sy - 1 };
      const things = [...done.enemies, ...done.npcs, ...done.groundItems, ...done.puzzles, ...done.traps, ...done.merchants, ...done.uplinks];
      expect(things.filter((t) => t.x === front.x && t.y === front.y), `seed ${seed}, finished floor`).toEqual([]);
      for (const f of [2, 3, 4]) expect(generateFloor(f, seed * 31337, FLOOR_MAPS[f]).join("")).toContain("M");
    }
  });

  it("the talk run keeps the hand-drawn floors (its rooms are placed on them)", () => {
    const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Social Engineer" });
    expect(s.maps[0]).toEqual(floorWalls(0));
  });
});
