import { describe, it, expect } from "vitest";
import { generateFloor, generationSteps, roomNameAt, roomLightAt, GEN_W, GEN_H, MIN_EXIT } from "./mapgen";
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
      // the normal way (a keycard shortcut is allowed to be quicker: that's what it's for)
      expect(walk(rows.map((r) => r.replace(/D/g, "#")), a, b), `seed ${seed} floor ${f + 1}`).toBeGreaterThanOrEqual(MIN_EXIT);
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
    const offices = ["Reception", "Open-Plan Hell", "Corner Office", "Archive", "Private Lift Hall", "Boardroom", "Cubicle Farm", "Executive Wing"];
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

  it("the step-by-step recording ends in exactly the floor the game gets", () => {
    for (const seed of [1, 4242, 99991]) for (let f = 0; f < 5; f++) {
      const steps = generationSteps(f, seed, FLOOR_MAPS[f]);
      expect(steps.map((st) => st.label[0])).toEqual(["1", "2", "3", "4", "5", "6"]);
      expect(steps.at(-1)!.rows).toEqual(generateFloor(f, seed, FLOOR_MAPS[f]));
    }
  });

  it("the grid doesn't show: doors off-centre and of different widths, rooms of different shapes", () => {
    let offCentre = 0, wide = 0, tall = 0, ell = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const steps = generationSteps(0, seed, FLOOR_MAPS[0]);
      for (const m of steps[2].marks!) {
        if (m.x % 14 === 0 ? (m.y - 1) % 10 !== 4 : (m.x - 1) % 14 !== 6) offCentre++;
        if (steps[2].marks!.some((o) => o !== m && Math.abs(o.x - m.x) + Math.abs(o.y - m.y) === 1)) wide++;
      }
      const kinds = steps[0].slots!.map((x) => x.kind);
      if (kinds.includes("tall")) tall++;
      if (kinds.includes("L")) ell++;
    }
    expect(offCentre).toBeGreaterThan(100);
    expect(wide).toBeGreaterThan(30);
    expect(tall).toBeGreaterThan(5);
    expect(ell).toBeGreaterThan(5);
  });

  it("locked shortcuts: some floors have a locked door that cuts the walk to the stairs a lot; never needed", () => {
    let floorsWithShortcut = 0;
    for (let seed = 1; seed <= 25; seed++) for (let f = 0; f < 5; f++) {
      const rows = generateFloor(f, seed * 389, FLOOR_MAPS[f]);
      const a = startOf(rows), b = stairsOf(rows);
      const locked = rows.map((r) => r.replace(/D/g, "#"));
      const without = walk(locked, a, b);
      expect(without, `seed ${seed} floor ${f + 1}: the stairs without a keycard`).toBeGreaterThan(0);
      const doors: { x: number; y: number }[] = [];
      rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === "D") doors.push({ x, y }); }));
      if (doors.length) expect(rows.join("")).toContain("K");
      const saves = doors.map((d) => without - walk(locked.map((r, y) => (y === d.y ? r.slice(0, d.x) + "." + r.slice(d.x + 1) : r)), a, b));
      if (saves.some((g) => g >= 12)) floorsWithShortcut++;
    }
    expect(floorsWithShortcut).toBeGreaterThan(40); // of 125
  }, 60_000);

  it("rooms have their own light: mostly normal, some dim, flickering or alarm-red; the start room is normal", () => {
    const seen: Record<string, number> = {};
    for (let seed = 1; seed <= 20; seed++) {
      const rows = generateFloor(1, seed, FLOOR_MAPS[1]);
      const a = startOf(rows);
      expect(roomLightAt(1, seed, FLOOR_MAPS[1], a.x, a.y)).toBe("normal");
      for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) {
        const l = roomLightAt(1, seed, FLOOR_MAPS[1], c * 14 + 7, r * 10 + 5)!;
        seen[l] = (seen[l] ?? 0) + 1;
      }
    }
    expect(Object.keys(seen).sort()).toEqual(["alarm", "dim", "flicker", "normal"]);
    expect(seen.normal).toBeGreaterThan(seen.dim + seen.flicker + seen.alarm);
    // and no floor comes out mostly dim (the first hash clumped)
    for (let seed = 1; seed <= 40; seed++) {
      let dim = 0;
      for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) if (roomLightAt(0, seed * 7919, FLOOR_MAPS[0], c * 14 + 7, r * 10 + 5) === "dim") dim++;
      expect(dim, `seed ${seed}`).toBeLessThan(9);
    }
  });

  it("the talk run keeps the hand-drawn floors (its rooms are placed on them)", () => {
    const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Social Engineer" });
    expect(s.maps[0]).toEqual(floorWalls(0));
  });
});
