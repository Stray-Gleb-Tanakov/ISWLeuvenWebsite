import { describe, it, expect, vi, afterEach } from "vitest";
import { createInitialState, gameReducer } from "./engine";
import type { Enemy, GameState } from "./types";

afterEach(() => vi.restoreAllMocks());

const hall = ["##########", "#........#", "#........#", "#........#", "##########"];
const foe = (id: string, x: number, y: number, hp = 300): Enemy => ({
  id, name: "Security Drone", symbol: "E", xpReward: 10, alive: true, x, y, floor: 0, ac: 1, statusEffects: [],
  stats: { maxHp: hp, hp, maxMp: 0, mp: 0, atk: 12, def: 0, spd: 1, int: 0 },
});
/* you at (4,2) facing east (2), in first person, with these enemies around; fighting the first */
function fight(enemies: Enemy[], facing = 2): GameState {
  const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg" });
  const p = { ...s.player!, x: 4, y: 2, stats: { ...s.player!.stats, hp: 999, maxHp: 999 } };
  return { ...s, maps: [hall, ...s.maps.slice(1)], player: p, enemies, traps: [], onMap: true, facing, mode: "COMBAT", currentEnemy: { ...enemies[0] } };
}

describe("fights on the map (first person)", () => {
  it("nothing in front of you: no swing, no lost turn", () => {
    const s = fight([foe("a", 3, 2)]); // it's behind you (west)
    const next = gameReducer(s, { type: "ATTACK" });
    expect(next.log.at(-1)).toContain("nothing in front of you");
    expect(next.currentEnemy!.stats.hp).toBe(300);
    expect(next.player!.stats.hp).toBe(999);
  });

  it("you hit the one you face; the one behind you gets a swing too", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.6);
    const s = fight([foe("a", 5, 2), foe("b", 3, 2)]);
    const next = gameReducer(s, { type: "ATTACK" });
    expect(next.currentEnemy!.id).toBe("a");
    expect(next.currentEnemy!.stats.hp).toBeLessThan(300);
    expect(next.player!.stats.hp).toBeLessThan(999); // a and b both hit you
    expect(next.log.filter((l) => l.includes("Security Drone hits")).length).toBe(2);
  });

  it("turn to face another one and you switch to it (the first keeps its wounds)", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.6);
    let s = gameReducer(fight([foe("a", 5, 2), foe("b", 3, 2)]), { type: "ATTACK" });
    const aHp = s.currentEnemy!.stats.hp;
    s = gameReducer({ ...s, facing: 6 }, { type: "ATTACK" }); // face west
    expect(s.currentEnemy!.id).toBe("b");
    expect(s.enemies.find((e) => e.id === "a")!.stats.hp).toBe(aHp);
  });

  it("step back: you move a tile, it follows you (so stepping back is for pulling one away, not escaping)", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.6);
    const next = gameReducer(fight([foe("a", 5, 2)]), { type: "STEP_BACK" });
    expect(next.player!.x).toBe(3);
    expect(next.enemies.find((e) => e.id === "a")!.x).toBe(4);
    expect(next.mode).toBe("COMBAT");
  });

  it("a wall behind you: you can't step back", () => {
    const walled = ["##########", "#........#", "#...#....#", "#........#", "##########"].map((r, y) => (y === 2 ? "#..#.#...#" : r));
    const s = { ...fight([{ ...foe("a", 6, 2), statusEffects: [{ type: "stun" as const, turnsLeft: 5, damage: 0 }] }]), maps: [walled] };
    const close = { ...s, player: { ...s.player!, x: 4, y: 1 }, enemies: [{ ...s.enemies[0], x: 5, y: 2 }], currentEnemy: { ...s.enemies[0], x: 5, y: 2 }, facing: 3 };
    const next = gameReducer(close, { type: "STEP_BACK" }); // facing south-east, so back is (3,0): the outer wall
    expect(next.log.at(-1)).toContain("No room behind you");
  });

  it("kill the one in front while another is on you: the fight goes on with that one", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.6);
    const s = fight([foe("a", 5, 2, 1), foe("b", 3, 2)]);
    const next = gameReducer(s, { type: "ATTACK" });
    expect(next.mode).toBe("COMBAT");
    expect(next.currentEnemy!.id).toBe("b");
    expect(next.log.join(" ")).toContain("is still on you");
  });
});

describe("enemies chasing you", () => {
  it("never end up two on one tile", () => {
    const room = ["##############", ...Array.from({ length: 10 }, () => "#............#"), "##############"];
    for (let run = 0; run < 20; run++) {
      // a pack in a tight clump, 4-6 tiles off: they all funnel toward the same few tiles
      let s = fight([foe("a", 7, 4), foe("b", 7, 6), foe("c", 8, 5), foe("d", 8, 4), foe("e", 8, 6), foe("f", 7, 5)]);
      s = { ...s, maps: [room], mode: "EXPLORE", currentEnemy: null, onMap: false, spawnTimer: 999, player: { ...s.player!, x: 2, y: 5 } };
      for (let i = 0; i < 12 && s.mode === "EXPLORE"; i++) {
        s = gameReducer(s, { type: "MOVE", dx: 0, dy: i % 2 ? 1 : -1 }); // pace up and down, let them come
        const spots = s.enemies.filter((e) => e.alive).map((e) => `${e.x},${e.y}`);
        expect(new Set(spots).size).toBe(spots.length);
      }
    }
  });
});
