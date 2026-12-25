import { describe, expect, it } from "vitest";
import { estimateRows, fitRows, MAX_ROWS, MIN_ROWS } from "./use-view-rows";

describe("the height of the 3D view", () => {
  it("shrinks until everything fits", () => {
    expect(fitRows(29, 90, 0)).toBe(21);
    expect(fitRows(29, 1, 0)).toBe(28);
  });

  it("grows into free space, but not for a row or two", () => {
    expect(fitRows(20, 0, 60)).toBe(25);
    expect(fitRows(20, 0, 24)).toBe(20);
  });

  it("stays between the smallest and largest size", () => {
    expect(fitRows(20, 5000, 0)).toBe(MIN_ROWS);
    expect(fitRows(20, 0, 5000)).toBe(MAX_ROWS);
    expect(estimateRows(300)).toBe(MIN_ROWS);
    expect(estimateRows(3000)).toBe(MAX_ROWS);
  });
});
