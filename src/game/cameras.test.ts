import { describe, it, expect, vi, afterEach } from "vitest";
import { createInitialState, gameReducer } from "./engine";
import { camerasOn, cameraSees, cameraFacing, SWEEP_STEPS } from "./cameras";

afterEach(() => vi.restoreAllMocks());
const run = () => gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg" });

describe("security cameras", () => {
  it("more the deeper you go (2-3 on floor 1, 6-7 on floor 5), in room corners on floor tiles, never in the start room", () => {
    for (let i = 0; i < 10; i++) {
      const s = run();
      for (let f = 0; f < 5; f++) {
        const cams = camerasOn(s, f);
        expect(cams.length).toBeGreaterThanOrEqual(2 + f);
        expect(cams.length).toBeLessThanOrEqual(3 + f);
        expect(new Set(cams.map((c) => c.id)).size).toBe(cams.length);
        for (const c of cams) expect(s.maps[f][c.y][c.x]).toBe(".");
      }
      const p = s.player!;
      for (const c of camerasOn(s, 0)) expect(Math.abs(c.x - p.x) + Math.abs(c.y - p.y)).toBeGreaterThan(0);
    }
  });

  it("it sweeps: a new direction every few steps", () => {
    const cam = camerasOn(run(), 0)[0];
    expect(cameraFacing(cam, 0)).toBe(cam.dirs[0]);
    expect(cameraFacing(cam, SWEEP_STEPS)).toBe(cam.dirs[1]);
  });

  it("walk into its view: alarm. Sneak in two tiles out: nothing. Pull its cable: dead. Behind it: never seen", () => {
    const STEPS8 = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
    let checked = 0;
    for (let i = 0; i < 30 && checked < 3; i++) {
      const s = run();
      for (const cam of camerasOn(s, 0)) {
        const [dx, dy] = STEPS8[cam.dirs[0]];
        const one = { x: cam.x + dx, y: cam.y + dy }, two = { x: cam.x + dx * 2, y: cam.y + dy * 2 }, three = { x: cam.x + dx * 3, y: cam.y + dy * 3 };
        if (![one, two, three].every((t) => s.maps[0][t.y]?.[t.x] === ".")) continue;
        const base = { ...s, enemies: [], npcs: [], puzzles: [], groundItems: [], traps: [], merchants: [], uplinks: [], turnCount: 0, floorEvent: undefined, floorSteps: 0, player: { ...s.player!, x: three.x, y: three.y } };
        const walk = { type: "MOVE" as const, dx: -dx, dy: -dy };
        // walking in along its line of sight (turn 0: it looks this way)
        const seen = gameReducer(base, walk);
        expect(seen.player!.x).toBe(two.x);
        expect(seen.floorEvent?.kind).toBe("alarm");
        // the same step, sneaking: not seen from two tiles out
        const sneaky = gameReducer({ ...base, player: { ...base.player, stealthMode: true, stealth: 100 } }, walk);
        expect(sneaky.floorEvent?.kind).not.toBe("alarm");
        // its cable pulled: nothing
        const cut = gameReducer({ ...base, player: { ...base.player, x: one.x, y: one.y } }, { type: "CUT_CAMERA", x: cam.x, y: cam.y });
        expect(cut.camerasOff).toContain(cam.id);
        expect(gameReducer({ ...cut, player: { ...cut.player!, x: three.x, y: three.y } }, walk).floorEvent?.kind).not.toBe("alarm");
        // behind it: never
        expect(cameraSees(s, cam, cam.x - dx * 2, cam.y - dy * 2, 0)).toBe(false);
        checked++;
        break;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});
