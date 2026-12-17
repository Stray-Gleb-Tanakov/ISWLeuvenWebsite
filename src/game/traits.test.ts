import { describe, it, expect, vi, afterEach } from "vitest";
import { createInitialState, gameReducer } from "./engine";
import { flavourEnemy, nextIntent, swarmLeft } from "./traits";
import type { Enemy, GameState } from "./types";

afterEach(() => vi.restoreAllMocks());

function fighting(extra: Partial<Enemy>): GameState {
  const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg" });
  const e: Enemy = { id: "t", name: "Security Drone", symbol: "E", xpReward: 10, alive: true, x: 0, y: 0, floor: 0, ac: 1,
    statusEffects: [], stats: { maxHp: 200, hp: 200, maxMp: 0, mp: 0, atk: 10, def: 0, spd: 1, int: 0 }, intent: "attack", turns: 0, ...extra };
  return { ...s, mode: "COMBAT", currentEnemy: e, enemies: [e], player: { ...s.player!, stats: { ...s.player!.stats, hp: 999, maxHp: 999 } } };
}

describe("traits and intents", () => {
  it("about half the ordinary enemies get one; bosses never do", () => {
    const base = { id: "x", name: "Security Drone", isBoss: false, stats: { maxHp: 50, hp: 50 } } as Enemy;
    let traits = 0;
    for (let i = 0; i < 400; i++) if (flavourEnemy(base).trait) traits++;
    expect(traits).toBeGreaterThan(140);
    expect(traits).toBeLessThan(260);
    expect(flavourEnemy({ ...base, isBoss: true }).trait).toBeUndefined();
  });

  it("a medic heals on its third turn; a shielded one raises a shield that eats your next hit", () => {
    expect(nextIntent({ trait: "medic", turns: 2, stats: { hp: 50, maxHp: 100 } } as Enemy)).toBe("heal");
    vi.spyOn(Math, "random").mockReturnValue(0.99); // no braces, no surprises
    let s = fighting({ trait: "shielded", intent: "shield" });
    s = gameReducer(s, { type: "SKILL", skillIndex: 2 }); // do something that isn't an attack
    expect(s.currentEnemy!.shield).toBe(true);
    const hp = s.currentEnemy!.stats.hp;
    s = gameReducer(s, { type: "ATTACK" });
    expect(s.currentEnemy!.stats.hp).toBe(hp);
    expect(s.log.join(" ")).toContain("shield takes the whole hit");
  });

  it("armored: the first two hits only do half", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.6);
    const plain = gameReducer(fighting({}), { type: "ATTACK" });
    const armored = gameReducer(fighting({ trait: "armored", armorHits: 2 }), { type: "ATTACK" });
    const lost = (s: GameState) => 200 - s.currentEnemy!.stats.hp;
    expect(lost(armored)).toBe(Math.ceil(lost(plain) / 2));
  });

  it("volatile: it blows up in your face", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.6);
    const s = gameReducer(fighting({ trait: "volatile", stats: { maxHp: 1, hp: 1, maxMp: 0, mp: 0, atk: 10, def: 0, spd: 1, int: 0 } }), { type: "ATTACK" });
    expect(s.log.join(" ")).toContain("explodes as it goes down");
    expect(s.player!.stats.hp).toBeLessThan(999);
  });

  it("a swarm: many small ones; hits knock some out", () => {
    const swarm = flavourEnemy({ id: "s", name: "Virus Cluster", statusEffects: [], stats: { maxHp: 60, hp: 60, maxMp: 0, mp: 0, atk: 10, def: 0, spd: 1, int: 0 } } as unknown as Enemy, () => 0.01);
    expect(swarm.swarm!.count).toBeGreaterThanOrEqual(4);
    expect(swarm.name).toBe("Virus Cluster swarm");
    expect(swarmLeft(swarm)).toBe(swarm.swarm!.count);
    vi.spyOn(Math, "random").mockReturnValue(0.6);
    let s = gameReducer(fighting({ ...swarm, id: "t", intent: "attack" }), { type: "ATTACK" });
    s = gameReducer(s, { type: "ATTACK" }); // (one hit can fall just short of a whole unit)
    expect(swarmLeft(s.currentEnemy!)).toBeLessThan(swarm.swarm!.count);
    expect(s.log.join(" ")).toMatch(/go down\. \d+ left\./);
  });
});
