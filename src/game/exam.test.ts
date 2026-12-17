import { describe, it, expect } from "vitest";
import { QUESTIONS, askQuestion } from "./exam";

describe("her exam-season quiz", () => {
  it("every question has one right answer and three different wrong ones", () => {
    for (const q of QUESTIONS) {
      expect(new Set([q.answer, ...q.wrong]).size, q.q).toBe(4);
    }
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(12);
  });

  it("the four answers come shuffled, the right one always among them", () => {
    const positions = new Set<number>();
    for (let i = 0; i < 60; i++) {
      const { q, options } = askQuestion();
      expect(options).toHaveLength(4);
      expect(options).toContain(q.answer);
      positions.add(options.indexOf(q.answer));
    }
    expect(positions.size).toBeGreaterThan(2); // not always in the same spot
  });
});
