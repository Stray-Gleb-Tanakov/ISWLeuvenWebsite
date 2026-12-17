import { describe, it, expect } from "vitest";
import { createInitialState, gameReducer } from "./engine";
import { planSideJob, jobLine } from "./sidejobs";
import type { GameState } from "./types";

const start = () => gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg" });
function withJob(kind: "reboot" | "fetch" | "clear"): GameState {
  for (let i = 0; i < 200; i++) {
    const s = planSideJob({ ...start() }, 0);
    if (s.sideJob?.kind === kind) return { ...s, enemies: s.enemies.filter((e) => e.floor !== 0) };
  }
  throw new Error("no " + kind);
}
const nextTo = (s: GameState, t: { x: number; y: number }) => {
  const m = s.maps[0];
  const d = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => m[t.y + dy]?.[t.x + dx] === ".")!;
  return { s: { ...s, player: { ...s.player!, x: t.x + d[0], y: t.y + d[1] } }, dx: -d[0], dy: -d[1] };
};

describe("side jobs", () => {
  it("every floor but NEXUS's has one, shown under your stats", () => {
    const s = start();
    expect(s.sideJob).toBeDefined();
    expect(jobLine(s.sideJob, 0)).toMatch(/^SIDE JOB: /);
    expect(planSideJob(s, 5).sideJob).toBeUndefined();
  });

  it("reboot: walk into the three hung racks; done pays credits and a bit of HP", () => {
    let s = withJob("reboot");
    const credits = s.player!.credits;
    for (const t of [...s.sideJob!.targets!]) {
      const n = nextTo(s, t);
      s = gameReducer(n.s, { type: "MOVE", dx: n.dx, dy: n.dy });
    }
    expect(s.sideJob!.complete).toBe(true);
    expect(s.player!.credits).toBe(credits + 60);
    expect(s.log.join(" ")).toContain("you did a chore. for free.");
  });

  it("fetch: walk over the lost thing", () => {
    let s = withJob("fetch");
    const it = s.sideJob!.item!;
    const n = nextTo(s, it);
    s = gameReducer(n.s, { type: "MOVE", dx: n.dx, dy: n.dy });
    expect(s.sideJob!.complete).toBe(true);
    expect(s.log.join(" ")).toContain(`You pick up ${it.name}`);
  });
});
