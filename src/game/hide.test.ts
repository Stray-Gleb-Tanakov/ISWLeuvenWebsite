import { describe, it, expect } from "vitest";
import { createInitialState, gameReducer } from "./engine";
import { hideFloor, startHide, HIDE_STEPS } from "./hide";
import type { GameState } from "./types";

/* a run that just arrived on her hide-and-seek floor */
function onHideFloor(): GameState {
  const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg" });
  const f = hideFloor(s.seed);
  // stand on an open tile of that floor that has open floor next to it
  const m = s.maps[f];
  const y = m.findIndex((row, yy) => [...row].some((c, x) => c === "." && (m[yy][x + 1] === "." || m[yy + 1]?.[x] === ".")));
  const x = [...m[y]].findIndex((c, xx) => c === "." && (m[y][xx + 1] === "." || m[y + 1]?.[xx] === "."));
  return startHide({ ...s, enemies: [], traps: [], player: { ...s.player!, floor: f, x, y } });
}

describe("hide and seek", () => {
  it("one floor per run (2-5), the lights drop and she hides in a rack", () => {
    const s = onHideFloor();
    expect(s.hide).toMatchObject({ status: "hiding", steps: HIDE_STEPS });
    expect(s.maps[s.hide!.floor][s.hide!.y][s.hide!.x]).toBe("#");
    expect(s.log.join(" ")).toContain("i'm hiding in one of the racks");
    expect(hideFloor(s.seed)).toBeGreaterThanOrEqual(1);
    expect(hideFloor(s.seed)).toBeLessThanOrEqual(4);
  });

  it("looking at racks: hot and cold, then found", () => {
    const s = onHideFloor();
    const h = s.hide!;
    const far = gameReducer(s, { type: "SEEK", x: h.x > 20 ? 0 : 39, y: h.y > 10 ? 0 : 19 });
    expect(far.log.at(-1)).toMatch(/cold\.|warmer\./);
    const found = gameReducer(s, { type: "SEEK", x: h.x, y: h.y });
    expect(found.hide!.status).toBe("found");
    expect(found.log.join(" ")).toContain("HOW DID YOU KNOW");
    expect(found.chanAffection!.delta).toBeGreaterThan(0);
  });

  it("walking into her rack finds her too (map view)", () => {
    const s = onHideFloor();
    const h = s.hide!;
    const map = s.maps[h.floor];
    const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => map[h.y + dy]?.[h.x + dx] === ".")!;
    const next = gameReducer({ ...s, player: { ...s.player!, x: h.x + side[0], y: h.y + side[1] } }, { type: "MOVE", dx: -side[0], dy: -side[1] });
    expect(next.hide!.status).toBe("found");
  });

  it("out of steps and she wins", () => {
    let s = onHideFloor();
    s = { ...s, hide: { ...s.hide!, steps: 1 } };
    const map = s.maps[s.player!.floor];
    const p = s.player!;
    const open = [[1, 0], [0, 1]].find(([dx, dy]) => map[p.y + dy]?.[p.x + dx] === ".")!;
    s = gameReducer(s, { type: "MOVE", dx: open[0], dy: open[1] });
    expect(s.hide!.status).toBe("lost");
    expect(s.log.join(" ")).toContain("you walked past me TWICE");
  });
});
