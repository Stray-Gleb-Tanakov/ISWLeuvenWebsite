import { describe, it, expect, vi, afterEach } from "vitest";
import { createInitialState, gameReducer } from "./engine";
import { rivalOnDescend, stepRival, RIVAL_NAME } from "./rival";
import type { GameState } from "./types";

afterEach(() => vi.restoreAllMocks());
const start = (rival = true) => gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg", rival });
const goDown = (before: GameState) => rivalOnDescend(before, { ...before, player: { ...before.player!, floor: before.player!.floor + 1 } });

describe("the race", () => {
  it("only when the screen rolls for it; she joins next to you", () => {
    expect(start(false).rival).toBeUndefined();
    const s = start();
    expect(s.rival).toMatchObject({ floor: 0, wins: 0, ahead: false });
    expect(Math.abs(s.rival!.x - s.player!.x) + Math.abs(s.rival!.y - s.player!.y)).toBeLessThanOrEqual(2);
    expect(s.log.join(" ")).toContain(`${RIVAL_NAME} joined the floor`);
  });

  it("she heads for the stairs, a bit slower than you", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5); // no sandwich breaks, no lag
    let s = start();
    const stairs = (() => { const m = s.maps[0]; const y = m.findIndex((r) => r.includes(">")); return { x: m[y].indexOf(">"), y }; })();
    const dist = (r = s.rival!) => Math.abs(r.x - stairs.x) + Math.abs(r.y - stairs.y);
    const before = dist();
    for (let i = 0; i < 9; i++) s = stepRival({ ...s, player: { ...s.player!, x: 1, y: 1 } });
    expect(dist()).toBe(before - 6); // 9 of your steps, 6 of hers
  });

  it("you get down first: she wasn't even trying, and she's done for the run", () => {
    const s = goDown(start());
    expect(s.rival!.over).toBe("sulking");
    expect(s.log.join(" ")).toContain("whatever. i wasn't even trying.");
    expect(s.log.join(" ")).not.toContain("trying a little");
  });

  it("she gets down first: the next floor knows you're coming; three in a row and she's bored", () => {
    let s = start();
    s = goDown({ ...s, rival: { ...s.rival!, ahead: true } });
    expect(s.huntedFloor).toBe(1);
    expect(s.rival).toMatchObject({ wins: 1, floor: 1, ahead: false });
    expect(s.log.join(" ")).toContain("took you long enough");
    s = goDown({ ...s, rival: { ...s.rival!, ahead: true } });
    s = goDown({ ...s, rival: { ...s.rival!, ahead: true } });
    expect(s.rival!.over).toBe("bored");
    expect(s.log.join(" ")).toContain("you're boring");
  });

  it("walking into her doesn't move you, and she ends up out of your way", () => {
    let s = start();
    const p = s.player!;
    s = { ...s, rival: { ...s.rival!, x: p.x + 1, y: p.y } }; // right next to you (the start corner is open floor)
    expect(s.maps[0][p.y][p.x + 1]).toBe(".");
    s = gameReducer(s, { type: "MOVE", dx: 1, dy: 0 });
    expect(s.player!.x).toBe(p.x);
    expect(s.log.join(" ")).toContain("i eat food. like sandwiches.");
    expect(Math.abs(s.rival!.x - p.x) + Math.abs(s.rival!.y - p.y)).toBeGreaterThanOrEqual(3);
  });
});
