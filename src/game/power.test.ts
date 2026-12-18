import { describe, it, expect } from "vitest";
import { createInitialState, gameReducer } from "./engine";
import { planPower, powerDark } from "./power";
import { inspectWall } from "./walls";
import { parseFloor } from "./data";

/* a run standing at the start of floor 3 (a generated floor) */
function onFloor3() {
  const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg" });
  const p = parseFloor(2, s.seed);
  return { ...s, enemies: [], player: { ...s.player!, floor: 2, x: p.playerStart.x, y: p.playerStart.y } };
}
const walk = (map: string[], a: { x: number; y: number }, b: { x: number; y: number }) => {
  const d = new Map([[a.y * 1000 + a.x, 0]]); const q = [a];
  while (q.length) { const c = q.shift()!; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = { x: c.x + dx, y: c.y + dy }; const ch = map[n.y]?.[n.x]; if (!ch || "#D▓".includes(ch) || d.has(n.y * 1000 + n.x)) continue; d.set(n.y * 1000 + n.x, d.get(c.y * 1000 + c.x)! + 1); q.push(n); } }
  return Math.min(...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => d.get((b.y + dy) * 1000 + b.x + dx) ?? Infinity));
};

describe("power cuts", () => {
  it("the breaker is on a wall, at least 20 steps away; dark until it's flipped (from right next to it)", () => {
    for (let i = 0; i < 8; i++) {
      const s = planPower(onFloor3(), 2, () => 0.01);
      const b = s.powerOut!;
      expect(b.floor).toBe(2);
      const map = s.maps[2];
      expect(map[b.y][b.x]).toBe("#");
      expect(walk(map, s.player!, b)).toBeGreaterThanOrEqual(20);
      expect(powerDark(s)).toBe(true);
      expect(s.log.join(" ")).toContain("power is out");
      // stand next to it, on floor
      const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: b.x + dx, y: b.y + dy })).find((p) => map[p.y][p.x] === ".")!;
      const there = { ...s, player: { ...s.player!, ...side } };
      expect(inspectWall(there, b.x, b.y).breaker).toBe(true);
      // from across the floor: nothing
      expect(powerDark(gameReducer(s, { type: "RESTORE_POWER", x: b.x, y: b.y }))).toBe(true);
      const lit = gameReducer(there, { type: "RESTORE_POWER", x: b.x, y: b.y });
      expect(powerDark(lit)).toBe(false);
      expect(lit.log.join(" ")).toContain("lights come on");
    }
  });

  it("not on floor 1, not in the talk run, and most floors keep their lights", () => {
    const s = onFloor3();
    expect(planPower({ ...s, player: { ...s.player!, floor: 0 } }, 0, () => 0.01).powerOut).toBeUndefined();
    expect(planPower(s, 2, () => 0.99).powerOut).toBeUndefined();
  });
});
