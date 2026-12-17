import { describe, it, expect } from "vitest";
import { ALL_ROOMS, ROOM_W, ROOM_H, BIG_W } from "./rooms";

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
});
