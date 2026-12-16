import { describe, it, expect, vi, afterEach } from "vitest";
import { createInitialState, gameReducer } from "./engine";
import type { GameState } from "./types";

afterEach(() => vi.restoreAllMocks());

function fight(affection: number, hp?: number): GameState {
  const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg", affection });
  const enemy = { ...s.enemies.find((e) => e.floor === 0)!, stats: { ...s.enemies[0].stats, hp: 500, maxHp: 500 } };
  const p = s.player!;
  return { ...s, mode: "COMBAT", currentEnemy: enemy, player: { ...p, stats: { ...p.stats, hp: hp ?? p.stats.hp } } };
}
const herTurn = () => { vi.spyOn(Math, "random").mockReturnValueOnce(0.01).mockReturnValue(0.99); };

describe("her hands on your keyboard", () => {
  it("adores you (90+): she types something good: a big hit, or a heal when you're hurt", () => {
    const f = fight(95);
    herTurn();
    const hit = gameReducer(f, { type: "ATTACK" });
    expect(hit.chanTyped).toMatchObject({ good: true, text: "attack --crit --no-mercy" });
    expect(hit.currentEnemy!.stats.hp).toBeLessThan(500);
    vi.restoreAllMocks();
    const s = fight(95, 40);
    herTurn();
    const healed = gameReducer(s, { type: "ATTACK" });
    expect(healed.chanTyped!.text).toBe("sudo heal --you");
    expect(healed.log.join(" ")).toContain("sit still");
  });

  it("cold: she types 'pet' and your turn is gone", () => {
    const f = fight(5);
    herTurn();
    const s = gameReducer(f, { type: "ATTACK" });
    expect(s.chanTyped).toMatchObject({ good: false, text: "pet" });
    expect(s.currentEnemy!.stats.hp).toBe(500);
    expect(s.log.join(" ")).toContain("oops. wrong window.");
  });

  it("in between, she keeps her hands to herself (and doesn't even roll for it)", () => {
    const spy = vi.spyOn(Math, "random").mockReturnValue(0.01);
    const s = gameReducer(fight(50), { type: "ATTACK" });
    expect(s.chanTyped).toBeUndefined();
    expect(spy).toHaveBeenCalled(); // the fight itself rolls, she doesn't take over
  });

  it("terminals: half the answer if she adores you, garbage if she's cold", () => {
    const toTerminal = (affection: number) => {
      let s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg", affection });
      const z = s.puzzles.find((q) => q.floor === 0)!;
      const map = s.maps[0];
      const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => map[z.y + dy]?.[z.x + dx] === ".")!;
      s = { ...s, enemies: [], player: { ...s.player!, x: z.x + side[0], y: z.y + side[1] } };
      return { s: gameReducer(s, { type: "MOVE", dx: -side[0], dy: -side[1] }), answer: z.plainText };
    };
    const adored = toTerminal(95);
    expect(adored.s.mode).toBe("PUZZLE");
    expect(adored.answer.startsWith(adored.s.puzzleInput)).toBe(true);
    expect(adored.s.puzzleInput.length).toBeGreaterThan(0);
    expect(toTerminal(5).s.puzzleInput).toBe("lol no");
    expect(toTerminal(50).s.puzzleInput).toBe("");
  });
});
