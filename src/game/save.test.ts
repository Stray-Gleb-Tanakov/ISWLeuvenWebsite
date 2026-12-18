// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { createInitialState, gameReducer } from "./engine";
import { autosave, loadRun, resume, clearRun, INTERRUPT_HP } from "./save";

beforeEach(() => clearRun());
const run = () => gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg" });

describe("save and continue", () => {
  it("exploring saves (with the run's leaderboard key); continuing puts you back where you were", () => {
    const s = { ...run(), player: { ...run().player!, floor: 2, credits: 77 } };
    autosave(s, "tok.123.sig");
    const saved = loadRun()!;
    expect(saved.token).toBe("tok.123.sig");
    const back = gameReducer(createInitialState(), { type: "LOAD_RUN", state: resume(saved) });
    expect(back.mode).toBe("EXPLORE");
    expect(back.player!.floor).toBe(2);
    expect(back.player!.credits).toBe(77);
    expect(back.maps).toEqual(s.maps);
    expect(back.log.join(" ")).toContain("Run restored");
  });

  it("walking out mid-fight costs a quarter of your HP; dying or winning throws the save away", () => {
    const s = run();
    autosave(s, null);
    autosave({ ...s, mode: "COMBAT" }, null);
    const saved = loadRun()!;
    expect(saved.interrupted).toBe(true);
    const back = resume(saved);
    expect(back.player!.stats.hp).toBe(s.player!.stats.hp - Math.ceil(s.player!.stats.maxHp * INTERRUPT_HP));
    expect(back.mode).toBe("EXPLORE");
    autosave({ ...s, mode: "GAME_OVER" }, null);
    expect(loadRun()).toBeNull();
  });

  it("only from the class screen, never mid-run; the talk run isn't saved", () => {
    const s = run();
    autosave(s, null);
    const midRun = gameReducer(s, { type: "LOAD_RUN", state: resume(loadRun()!) });
    expect(midRun).toBe(s);
    clearRun();
    const talk = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Social Engineer" });
    autosave(talk, null);
    expect(loadRun()).toBeNull();
  });
});
