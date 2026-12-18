import { describe, it, expect } from "vitest";
import { createTerminal, terminalKind, CLICK_KINDS, type LogicData, type WiresData, type MemoryData, type BugData } from "./terminals";
import { createInitialState, gameReducer } from "./engine";

describe("clicked terminals", () => {
  it("each floor has its own kind (a cipher now and then); the Quantum Core mixes them", () => {
    expect(terminalKind(0, () => 0.9)).toBe("logic");
    expect(terminalKind(1, () => 0.9)).toBe("memory");
    expect(terminalKind(2, () => 0.9)).toBe("bug");
    expect(terminalKind(3, () => 0.9)).toBe("wires");
    expect(terminalKind(0, () => 0.1)).toBeNull(); // the cipher
    expect(CLICK_KINDS).toContain(terminalKind(4, () => 0.5));
  });

  it("the overheating rack: the clues fit exactly one rack, and it's the answer", () => {
    for (let i = 0; i < 50; i++) {
      const t = createTerminal("logic", 0, 0, 0, "t");
      const d = t.data as LogicData;
      const fits = d.racks.filter((r) => d.clues.every((c) =>
        (c.includes("fan") && c.endsWith(r.fan)) || (c.includes("LED") && c.endsWith(r.led)) || (c.includes("sounds") && c.endsWith(r.hum))));
      expect(fits.map((r) => r.label)).toEqual([t.plainText]);
    }
  });

  it("wires: plugging each wire into its manual socket is the answer; memory: the sequence; bug: a real line", () => {
    const w = createTerminal("wires", 3, 0, 0, "w");
    const d = w.data as WiresData;
    expect(d.wires.map((c) => d.sockets.indexOf(d.manual[c])).join("")).toBe(w.plainText);
    const m = createTerminal("memory", 1, 0, 0, "m");
    const md = m.data as MemoryData;
    expect(md.seq.map((s) => md.symbols.indexOf(s)).join("")).toBe(m.plainText);
    const b = createTerminal("bug", 2, 0, 0, "b");
    expect(Number(b.plainText)).toBeGreaterThanOrEqual(1);
    expect(Number(b.plainText)).toBeLessThanOrEqual((b.data as BugData).lines.length);
  });

  it("solving one pays like a cipher, and says ACCESS GRANTED (the bug: and what it was)", () => {
    let s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg" });
    const t = createTerminal("bug", 0, 0, 0, "bt");
    s = { ...s, mode: "PUZZLE", currentPuzzle: t, puzzles: [...s.puzzles, t] };
    const wrong = gameReducer(gameReducer(s, { type: "PUZZLE_SET", value: "99" }), { type: "PUZZLE_SUBMIT" });
    expect(wrong.log.at(-1)).toBe("Wrong. Try again.");
    const right = gameReducer(gameReducer(s, { type: "PUZZLE_SET", value: t.plainText }), { type: "PUZZLE_SUBMIT" });
    expect(right.mode).not.toBe("PUZZLE");
    expect(right.log.join(" ")).toContain("ACCESS GRANTED");
    expect(right.log.join(" ")).toContain("(the bug:");
    expect(right.player!.credits).toBeGreaterThan(s.player!.credits);
  });
});

describe("no ciphers (the class-screen setting)", () => {
  it("every terminal is a click puzzle, on every floor; off again, ciphers come back", async () => {
    const { terminalKind, setCiphersOff } = await import("./terminals");
    setCiphersOff(true);
    for (let f = 0; f < 6; f++) for (let i = 0; i < 200; i++) expect(terminalKind(f)).not.toBeNull();
    setCiphersOff(false);
    let ciphers = 0;
    for (let i = 0; i < 400; i++) if (terminalKind(0) === null) ciphers++;
    expect(ciphers).toBeGreaterThan(40);
  });
});
