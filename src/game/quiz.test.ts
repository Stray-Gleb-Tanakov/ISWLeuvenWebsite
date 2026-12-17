import { describe, it, expect, vi, afterEach } from "vitest";
import { createInitialState, gameReducer } from "./engine";
import type { GameState } from "./types";

afterEach(() => vi.restoreAllMocks());

/* curious ISW-Chan, 11 steps into floor 1, about to take the 12th */
function aboutToBeQuizzed(): { s: GameState; dx: number; dy: number } {
  let s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg", affection: 40 });
  s = { ...s, enemies: [], traps: [], quiz: { q: "", options: [], answer: "", floor: 0, stepsIn: 11, asked: [] } };
  const m = s.maps[0], p = s.player!;
  const [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]].find(([x, y]) => m[p.y + y]?.[p.x + x] === ".")!;
  return { s, dx, dy };
}

describe("her pop quiz", () => {
  it("12 steps into a floor, if she's curious, she stops you", () => {
    const { s, dx, dy } = aboutToBeQuizzed();
    vi.spyOn(Math, "random").mockReturnValue(0.1);
    const q = gameReducer(s, { type: "MOVE", dx, dy });
    expect(q.mode).toBe("QUIZ");
    expect(q.quiz!.options).toContain(q.quiz!.answer);
    expect(q.log.join(" ")).toContain("pop quiz");
  });

  it("right: this floor's doors open; wrong: she locks you in with something", () => {
    const { s, dx, dy } = aboutToBeQuizzed();
    vi.spyOn(Math, "random").mockReturnValue(0.1);
    const q = gameReducer(s, { type: "MOVE", dx, dy });
    vi.restoreAllMocks();
    const right = gameReducer(q, { type: "QUIZ_ANSWER", index: q.quiz!.options.indexOf(q.quiz!.answer) });
    expect(right.mode).toBe("EXPLORE");
    expect(right.doors.filter((d) => d.floor === 0).every((d) => !d.locked)).toBe(true);
    expect(right.player!.credits).toBe(q.player!.credits + 25);
    const wrongIdx = q.quiz!.options.findIndex((o) => o !== q.quiz!.answer);
    const wrong = gameReducer(q, { type: "QUIZ_ANSWER", index: wrongIdx });
    expect(wrong.log.join(" ")).toContain("study harder");
    expect(["COMBAT", "QTE"]).toContain(wrong.mode);
  });

  it("only once a floor, and not when she's cold or adores you", () => {
    const { s, dx, dy } = aboutToBeQuizzed();
    vi.spyOn(Math, "random").mockReturnValue(0.1);
    expect(gameReducer({ ...s, iswAffection: 5 }, { type: "MOVE", dx, dy }).mode).toBe("EXPLORE");
    expect(gameReducer({ ...s, iswAffection: 95 }, { type: "MOVE", dx, dy }).mode).toBe("EXPLORE");
    expect(gameReducer({ ...s, quiz: { ...s.quiz!, asked: [0] } }, { type: "MOVE", dx, dy }).mode).toBe("EXPLORE");
  });
});
