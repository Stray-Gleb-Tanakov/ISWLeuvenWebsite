// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, act, cleanup, screen } from "@testing-library/react";
import BossIntro, { BOSS_INTRO_MS } from "./BossIntro";
import type { Enemy } from "@/game/types";

const nexus = { id: "boss-5", name: "NEXUS — Rogue AI", isBoss: true } as Enemy;

afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("boss entrance", () => {
  it("goes dark, then names the boss with a line from ISW-Chan, then gets out of the way", () => {
    vi.useFakeTimers();
    const done = vi.fn();
    render(<BossIntro enemy={nexus} onDone={done} />);
    expect(screen.getByText(/the lights go out/)).toBeTruthy();
    act(() => { vi.advanceTimersByTime(2600); });
    expect(screen.getByText("NEXUS")).toBeTruthy();
    expect(screen.getByText(/my good boy/)).toBeTruthy();
    act(() => { vi.advanceTimersByTime(BOSS_INTRO_MS); });
    expect(done).toHaveBeenCalled();
  });

  it("a key skips it, and that key never reaches the game (no accidental attack)", () => {
    const done = vi.fn();
    const game = vi.fn();
    document.addEventListener("keydown", game);
    render(<BossIntro enemy={nexus} onDone={done} />);
    // pressed somewhere in the page: the intro catches it on the way down, the game never hears it
    act(() => { document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true })); });
    expect(done).toHaveBeenCalled();
    expect(game).not.toHaveBeenCalled();
    document.removeEventListener("keydown", game);
  });
});
