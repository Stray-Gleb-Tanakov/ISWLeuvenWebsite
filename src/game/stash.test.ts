import { describe, it, expect } from "vitest";
import { openStash, STORIES } from "./stash";
import { generateFloor } from "./mapgen";
import { FLOOR_MAPS } from "./data";
import { createInitialState, gameReducer } from "./engine";

describe("stashes at the end of dead ends", () => {
  it("every generated floor has some, at dead ends or tucked-away corners", () => {
    for (let seed = 1; seed <= 15; seed++) for (let f = 0; f < 5; f++) {
      const rows = generateFloor(f, seed * 211, FLOOR_MAPS[f]);
      const spots: { x: number; y: number }[] = [];
      rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === "S") spots.push({ x, y }); }));
      expect(spots.length, `seed ${seed} floor ${f + 1}`).toBeGreaterThan(0);
      const rooms = spots.map(({ x, y }) => `${Math.floor((x - 1) / 14)},${Math.floor((y - 1) / 10)}`);
      expect(new Set(rooms).size, "one per room").toBe(rooms.length);
      for (const { x, y } of spots) {
        // a dead end, or a tucked-away corner (two walls meeting)
        const ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => !"#▓".includes(rows[y + dy][x + dx]));
        expect(ways.length === 1 || (ways.length === 2 && ways[0][0] !== -ways[1][0] && ways[0][1] !== -ways[1][1])).toBe(true);
      }
    }
  });

  it("half stories, half finds: credits, a NanoMed, an éclair, or her", () => {
    const kinds = new Set<string>();
    const stories = new Set<string>();
    for (let v = 0; v < 2000; v++) {
      const s = openStash(v, 2);
      kinds.add(s.kind === "item" ? s.item.name : s.kind);
      if (s.kind === "story") stories.add(s.lines[0]);
    }
    expect([...kinds].sort()).toEqual(["NanoMed Kit", "credits", "her", "story", "Éclair"].sort());
    expect(stories.size).toBe(STORIES.length);
  });

  it("walking onto one opens it", () => {
    const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg" });
    const p = s.player!;
    const m = s.maps[p.floor];
    const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => m[p.y + b]?.[p.x + a] === ".")!;
    const stash = { id: "t", name: "Something tucked away", description: "", type: "stash" as const, value: 3, x: p.x + dx, y: p.y + dy, floor: p.floor, picked: false };
    const before = { ...s, enemies: [], groundItems: [stash], puzzles: [], npcs: [], merchants: [], uplinks: [], traps: [] };
    const after = gameReducer(before, { type: "MOVE", dx, dy });
    expect(after.groundItems[0].picked).toBe(true);
    expect(after.log.join(" ")).toContain("✉");
  });
});
