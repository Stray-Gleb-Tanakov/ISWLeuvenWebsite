import { describe, it, expect, vi, afterEach } from "vitest";
import { createInitialState, gameReducer, where } from "./engine";
import type { Enemy, GameState } from "./types";

afterEach(() => vi.restoreAllMocks());

/* in the NEXUS fight, with him at `hp` of 1000 */
function nexusFight(hp = 1000, affection = 40): GameState {
  const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg", affection });
  const e: Enemy = {
    id: "boss-5", name: "NEXUS — Rogue AI", symbol: "B", xpReward: 500, alive: true, x: 5, y: 5, floor: 5, ac: 1, isBoss: true,
    statusEffects: [], lockdownPhase: 9, // no lockdown ciphers in the way here
    stats: { maxHp: 1000, hp, maxMp: 0, mp: 0, atk: 20, def: 0, spd: 1, int: 0 },
  };
  return { ...s, mode: "COMBAT", currentEnemy: e, enemies: [e], player: { ...s.player!, stats: { ...s.player!.stats, hp: 999, maxHp: 999 } } };
}
const quiet = () => vi.spyOn(Math, "random").mockReturnValue(0.99); // no crouching, no braces, no ISW-Chan meddling

describe("the NEXUS fight, in first person", () => {
  it("you only hit him if you're facing him; turning is free", () => {
    quiet();
    let s = gameReducer(nexusFight(), { type: "ARENA_TURN", by: 1 }); // the chamber seals: he starts ahead, you turn away
    expect(s.arena).toMatchObject({ him: 0, facing: 1 });
    expect(where(s.arena!)).toBe("ahead-left");
    const hp = s.currentEnemy!.stats.hp;
    s = gameReducer(s, { type: "ATTACK" });
    expect(s.log.join(" ")).toContain("You swing at empty air");
    expect(s.currentEnemy!.stats.hp).toBe(hp);
    s = { ...s, arena: { ...s.arena!, facing: s.arena!.him } };
    s = gameReducer(s, { type: "ATTACK" });
    expect(s.currentEnemy!.stats.hp).toBeLessThan(hp);
  });

  it("he crouches before a charge: dodge it and he's dazed; take it and it hurts", () => {
    quiet();
    let s = gameReducer(nexusFight(), { type: "ARENA_TURN", by: 1 });
    s = gameReducer(s, { type: "ARENA_TURN", by: -1 });
    s = { ...s, arena: { ...s.arena!, charge: 1 } };
    const dodged = gameReducer(s, { type: "ARENA_DODGE" });
    expect(dodged.log.join(" ")).toContain("thunders past and hits the wall");
    expect(dodged.arena!.charge).toBe(0);
    const hp = s.player!.stats.hp;
    const hit = gameReducer(s, { type: "SKILL", skillIndex: 2 }); // did something else instead
    expect(hit.log.join(" ")).toContain("charge hits you");
    expect(hit.player!.stats.hp).toBeLessThan(hp);
  });

  it("'sit' calms him for a moment; hit him while he's lying down and he gets up mad", () => {
    let s = gameReducer(nexusFight(1000, 90), { type: "ARENA_TURN", by: 1 });
    s = gameReducer(s, { type: "ARENA_TURN", by: -1 });
    vi.spyOn(Math, "random").mockReturnValue(0.01); // it works
    s = gameReducer(s, { type: "ARENA_SIT" });
    expect(s.log.join(" ")).toContain("he never listens to anyone");
    expect(s.arena!.sits).toBe(1);
    vi.restoreAllMocks();
    quiet();
    s = { ...s, arena: { ...s.arena!, facing: s.arena!.him, calm: 2 } };
    const atk = s.currentEnemy!.stats.atk;
    s = gameReducer(s, { type: "ATTACK" });
    expect(s.arena!.enraged).toBe(true);
    expect(s.currentEnemy!.stats.atk).toBeGreaterThan(atk);
    expect(s.log.join(" ")).toContain("you hit him while he was being good");
  });

  it("under a quarter HP he breaks the floor: five turns of falling, then the bottom", () => {
    quiet();
    let s = gameReducer(nexusFight(240), { type: "ARENA_TURN", by: 1 });
    s = gameReducer(s, { type: "ARENA_TURN", by: -1 });
    s = gameReducer(s, { type: "SKILL", skillIndex: 2 });
    expect(s.arena!.falling).toBe(5);
    expect(s.log.join(" ")).toContain("NOT THE SHAFT");
    const hp = s.player!.stats.hp;
    for (let i = 0; i < 5; i++) s = gameReducer({ ...s, player: { ...s.player!, stats: { ...s.player!.stats, hp } } }, { type: "SKILL", skillIndex: 2 });
    expect(s.arena!.falling).toBeUndefined();
    expect(s.log.join(" ")).toContain("You hit the bottom of the shaft");
    expect(s.arena!.fell).toBe(true); // only once
  });
});
