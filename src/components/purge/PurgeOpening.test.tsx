// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clockRows } from "@/game/purge/clockSprite";
import PurgeOpening from "./PurgeOpening";
import { hasSeenOpening, rememberOpening } from "./storage";

afterEach(cleanup);

describe("what lies over the opening", () => {
  it("shows what she types", () => {
    const { container, rerender } = render(<PurgeOpening line="hello? is any" onSkip={vi.fn()} />);
    expect(container.textContent).toContain("[ISW-Chan] hello? is any");
    rerender(<PurgeOpening line={null} onSkip={vi.fn()} />);
    expect(container.textContent).not.toContain("ISW-Chan");
  });

  it("isn't skipped by somebody who already wants to walk", () => {
    const onSkip = vi.fn();
    render(<PurgeOpening line={null} onSkip={onSkip} />);
    for (const code of ["KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft", "Tab"]) fireEvent.keyDown(window, { code });
    expect(onSkip).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { code: "Space", repeat: true });
    expect(onSkip).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { code: "Space" });
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it("only comes by itself once", () => {
    localStorage.clear();
    expect(hasSeenOpening()).toBe(false);
    rememberOpening();
    expect(hasSeenOpening()).toBe(true);
  });
});

it("the clock on the wall has straight edges, whatever time it is", () => {
  for (const time of ["13:37", "00:00", "23:59"]) {
    const rows = clockRows(time);
    expect(new Set(rows.map((row) => row.length)).size).toBe(1);
    expect(rows.join("")).toMatch(/^[@kr]+$/);
  }
  expect(clockRows("13:37")).not.toEqual(clockRows("13:38"));
});
