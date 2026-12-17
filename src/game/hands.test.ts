import { describe, it, expect, vi, afterEach } from "vitest";
import { createInitialState, gameReducer } from "./engine";
import type { GameState } from "./types";
import { createPuzzle } from "./data";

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
    expect(hit.chanTyped!.good).toBe(true);
    expect(hit.currentEnemy!.stats.hp).toBeLessThan(500);
    vi.restoreAllMocks();
    const s = fight(95, 40);
    herTurn();
    const healed = gameReducer(s, { type: "ATTACK" });
    expect(healed.chanTyped!.text).toBe("sudo heal --you");
    expect(healed.log.join(" ")).toContain("sit still");
  });

  it("cold: she types something useless (not always 'pet') and your turn is gone", () => {
    const typed = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const f = fight(5);
      vi.spyOn(Math, "random").mockReturnValueOnce(0.01).mockReturnValueOnce(i / 40).mockReturnValue(0.99);
      const s = gameReducer(f, { type: "ATTACK" });
      vi.restoreAllMocks();
      expect(s.chanTyped!.good).toBe(false);
      expect(s.currentEnemy!.stats.hp).toBe(500);
      expect(s.log.join(" ")).toContain("Your turn is gone.");
      typed.add(s.chanTyped!.text);
    }
    expect(typed.size).toBeGreaterThan(5);
    expect(typed.has("pet")).toBe(true);
  });

  it("cold: DROP TABLE takes one of your heals", () => {
    const f = fight(5);
    const heals = f.player!.inventory.filter((i) => i.type === "heal").length;
    const drop = 7 / 9 + 0.01; // the DROP TABLE entry (8th of 9)
    vi.spyOn(Math, "random").mockReturnValueOnce(0.01).mockReturnValueOnce(drop).mockReturnValue(0.99);
    const s = gameReducer(f, { type: "ATTACK" });
    expect(s.chanTyped!.text).toBe("DROP TABLE inventory;");
    expect(s.player!.inventory.filter((i) => i.type === "heal").length).toBe(heals - 1);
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
      const found = s.puzzles.find((q) => q.floor === 0)!;
      const z = createPuzzle(0, found.x, found.y, found.id); // a cipher terminal (she only pre-types ciphers)
      s = { ...s, puzzles: s.puzzles.map((q) => (q.id === z.id ? z : q)) };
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
