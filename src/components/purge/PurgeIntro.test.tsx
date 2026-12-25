// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createGame, updateGame } from "@/game/purge/game";
import {
  AFTER_CUT,
  CUT_AT,
  introInput,
  introTextAt,
  setUpIntroScene,
} from "@/game/purge/introScene";
import PurgeIntro from "./PurgeIntro";

describe("the script", () => {
  it("types line by line and never gets to finish the last one", () => {
    expect(introTextAt(0)).toEqual([]);
    const all = introTextAt(CUT_AT);
    expect(all[all.length - 1].text).toBe("Roll for initia");
    expect(all.filter((line) => line.by === "player").length).toBeGreaterThan(2);
  });

  it("isn't too long", () => {
    expect(CUT_AT + AFTER_CUT.end).toBeLessThan(22);
  });
});

it("the robot behind the text gets one swing, and falls apart", () => {
  const game = createGame(1);
  setUpIntroScene(game);
  const robots = game.robots.length;
  for (let step = 0; step < 60; step++) updateGame(game, introInput(game), 1 / 60);
  expect(game.robots).toHaveLength(robots - 1);
  expect(game.kills).toBe(1);
  expect(game.items).toHaveLength(0);
  expect(game.player.health).toBe(100);
});

describe("the intro on the screen", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  const wait = (seconds: number) => act(() => vi.advanceTimersByTime(seconds * 1000));

  function show(isCalm = false) {
    const onCut = vi.fn();
    const onDone = vi.fn();
    const { container } = render(<PurgeIntro isCalm={isCalm} onCut={onCut} onDone={onDone} />);
    return { container, onCut, onDone };
  }

  it("cuts the text once, shows the title and ends by itself", () => {
    const { container, onCut, onDone } = show();
    wait(CUT_AT - 0.5);
    expect(onCut).not.toHaveBeenCalled();
    expect(container.textContent).toContain("attack robot");
    wait(0.7);
    expect(onCut).toHaveBeenCalledTimes(1);
    wait(2);
    expect(container.textContent).toContain("LEGALLYDISTINCT.exe");
    expect(onDone).not.toHaveBeenCalled();
    wait(AFTER_CUT.end);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("can be skipped with any key", () => {
    const { onDone } = show();
    wait(1);
    fireEvent.keyDown(window, { code: "KeyX" });
    expect(onDone).toHaveBeenCalled();
  });

  it("doesn't move anything when the player asked for calm", () => {
    const { container } = show(true);
    wait(CUT_AT + 0.4);
    const halves = [...container.querySelectorAll<HTMLElement>("[style*='clip-path']")];
    expect(halves).toHaveLength(2);
    for (const half of halves) expect(half.style.transform).toBe("");
  });
});
