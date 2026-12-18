import { describe, it, expect } from "vitest";
import { ALL_ROOMS, ROOM_W, ROOM_H, BIG_W, mazeRoom, shapeRoom } from "./rooms";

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
    expect(seen.size).toBeGreaterThan(250);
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
});
