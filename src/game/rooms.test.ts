import { describe, it, expect } from "vitest";
import { ALL_ROOMS, ROOM_W, ROOM_H, BIG_W, mazeRoom, shapeRoom } from "./rooms";
import { generateFloor } from "./mapgen";
import { FLOOR_MAPS } from "./data";

/* the shape rules: no 1-tile hallway (floor between two walls, one of them long), no single-tile stub
   (wall with no wall next to it), nothing touching only at a corner. skip(x, y): tiles not to judge */
export function shapeProblems(rows: string[], skip: (x: number, y: number) => boolean = () => false): string[] {
  const out: string[] = [];
  const wall = (x: number, y: number) => rows[y]?.[x] === "#";
  const floor = (x: number, y: number) => rows[y]?.[x] !== undefined && rows[y][x] !== "#" && rows[y][x] !== " ";
  rows.forEach((r, y) => [...r].forEach((_, x) => {
    if (skip(x, y)) return;
    // a 1-tile gap only counts as a hallway when a wall beside it is long (3+ along the gap); between two
    // short pillars it's just the space in a pillar grid, which stays open because the gaps cross
    const run = (x0: number, y0: number, dx: number, dy: number) => { // the unbroken wall through (x0, y0) along (dx, dy)
      let n = 0;
      for (let k = 0; wall(x0 + dx * k, y0 + dy * k) && k < 9; k++) n++;
      for (let k = 1; wall(x0 - dx * k, y0 - dy * k) && k < 9; k++) n++;
      return n;
    };
    const tightLR = wall(x - 1, y) && wall(x + 1, y) && (run(x - 1, y, 0, 1) >= 3 || run(x + 1, y, 0, 1) >= 3);
    const tightUD = wall(x, y - 1) && wall(x, y + 1) && (run(x, y - 1, 1, 0) >= 3 || run(x, y + 1, 1, 0) >= 3);
    if (floor(x, y) && (tightLR || tightUD)) out.push(`1-wide at ${x},${y}`);
    if (wall(x, y) && !wall(x + 1, y) && !wall(x - 1, y) && !wall(x, y + 1) && !wall(x, y - 1)) out.push(`stub at ${x},${y}`);
    const a = wall(x, y), b = wall(x + 1, y), c = wall(x, y + 1), d = wall(x + 1, y + 1);
    if (y + 1 < rows.length && x + 1 < r.length && ((a && d && !b && !c) || (b && c && !a && !d))) out.push(`corner-touch at ${x},${y}`);
  }));
  return out;
}

/* everything wrong with a room: size, blocked doorways, floor you can't reach from the doorways */
function problems(rows: string[]): string[] {
  const w = rows[0].length;
  const out: string[] = [];
  if (rows.length !== ROOM_H) out.push(`${rows.length} rows`);
  rows.forEach((r, y) => { if (r.length !== w) out.push(`row ${y} is ${r.length} wide`); });
  if (w !== ROOM_W && w !== BIG_W) out.push(`${w} wide`);
  const doors = w === ROOM_W ? [[6, 0], [6, 8], [0, 4], [12, 4]] : [[6, 0], [20, 0], [6, 8], [20, 8], [0, 4], [26, 4]];
  for (const [x, y] of doors) if (rows[y]?.[x] !== ".") out.push(`doorway ${x},${y} is blocked`);
  if (out.length) return out;
  const seen = new Set([`${doors[0][0]},${doors[0][1]}`]);
  const q = [doors[0]];
  while (q.length) {
    const [x, y] = q.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${x + dx},${y + dy}`;
      if (rows[y + dy]?.[x + dx] === "." && !seen.has(k)) { seen.add(k); q.push([x + dx, y + dy]); }
    }
  }
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === "." && !seen.has(`${x},${y}`)) out.push(`${x},${y} can't be reached`); }));
  return out;
}

describe("the hand-built rooms", () => {
  it("are the right size, keep their doorways open, and have no sealed-off corners", () => {
    for (const r of ALL_ROOMS()) expect(problems(r.rows), r.name).toEqual([]);
  });

  it("corridor mazes: always valid, thin walls only, and different each time", () => {
    let seed = 7;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const rows = mazeRoom(rng);
      expect(problems(rows), rows.join("\n")).toEqual([]);
      // no 2x2 lump of wall anywhere: the walls are lines, not blocks
      for (let y = 0; y < ROOM_H - 1; y++) for (let x = 0; x < ROOM_W - 1; x++) {
        expect(rows[y][x] + rows[y][x + 1] + rows[y + 1][x] + rows[y + 1][x + 1]).not.toBe("####");
      }
      seen.add(rows.join(""));
    }
    expect(seen.size).toBeGreaterThan(100); // 4 x 3 cells of wide passages: fewer layouts than a fine maze, still plenty
  });

  it("tall and L rooms: every floor tile connected, a walkway all round, the L's missing corner left alone", () => {
    for (let f = 0; f < 5; f++) {
      const shapes = [shapeRoom(f, 1, 2, [true, true]), ...[0, 1, 2, 3].map((miss) => shapeRoom(f, 2, 2, [0, 1, 2, 3].map((k) => k !== miss)))];
      for (const rows of shapes) {
        const cells: [number, number][] = [];
        rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === ".") cells.push([x, y]); }));
        const seen = new Set([cells[0].join()]), q = [cells[0]];
        while (q.length) {
          const [x, y] = q.shift()!;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const k = `${x + dx},${y + dy}`;
            if (rows[y + dy]?.[x + dx] === "." && !seen.has(k)) { seen.add(k); q.push([x + dx, y + dy]); }
          }
        }
        expect(seen.size, `floor ${f + 1}\n${rows.join("\n")}`).toBe(cells.length);
        expect(rows[0][0] === "." || rows[0][0] === " ").toBe(true);
      }
      // the L really is missing a corner
      expect(shapeRoom(f, 2, 2, [false, true, true, true])[0][0]).toBe(" ");
    }
  });

  it("every hand-drawn room: clean shapes, gaps at least 2 wide, a 2-tile walkway round the edge", () => {
    for (const r of ALL_ROOMS()) {
      expect(shapeProblems(r.rows), r.name).toEqual([]);
      const w = r.rows[0].length, h = r.rows.length;
      r.rows.forEach((row, y) => [...row].forEach((ch, x) => {
        if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) expect(ch, `${r.name} edge ${x},${y}`).toBe(".");
      }));
    }
  });

  it("tall and L rooms and the mazes follow the same rules", () => {
    for (let f = 0; f < 5; f++) {
      expect(shapeProblems(shapeRoom(f, 1, 2, [true, true])), `tall, floor ${f + 1}`).toEqual([]);
      for (const miss of [0, 1, 2, 3]) expect(shapeProblems(shapeRoom(f, 2, 2, [0, 1, 2, 3].map((k) => k !== miss))), `L, floor ${f + 1}`).toEqual([]);
    }
    let seed = 11;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 200; i++) expect(shapeProblems(mazeRoom(rng))).toEqual([]);
  });

  it("whole generated floors: no stubs or corner-touching anywhere, no 1-wide hallway inside a room", () => {
    for (let seed = 1; seed <= 15; seed++) for (let f = 0; f < 5; f++) {
      const rows = generateFloor(f, seed * 977, FLOOR_MAPS[f]).map((r) => r.replace(/▓/g, "#").replace(/[^#]/g, ".")); // her worn panel is wall too
      // a doorway in the wall between rooms may be 1 wide (it's a door, not a hallway)
      const onGrid = (x: number, y: number) => x % 14 === 0 || y % 10 === 0;
      expect(shapeProblems(rows, onGrid), `seed ${seed} floor ${f + 1}`).toEqual([]);
    }
  });
});
