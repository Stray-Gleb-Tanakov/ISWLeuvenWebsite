// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GameOverMenu } from "./PurgeMenus";
import { keepDiary } from "@/game/purge/diary";
import { createGame } from "@/game/purge/game";
import type { Story } from "@/game/purge/novella";

const nothing = () => undefined;

function showEnd(seenStory: Story | null, killer = "the Day Shift") {
  const game = createGame(3);
  game.status = "dead";
  game.killer = killer;
  keepDiary(game);
  const props = { game, seenStory, line: null, isNewBest: false, onRestart: nothing, onExit: nothing };
  render(<GameOverMenu {...props} />);
}

afterEach(cleanup);

describe("the end screen", () => {
  it("shows the diary instead of the score, and copies it", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    showEnd(null);
    expect(screen.queryByText(/run diary, seed 3/)).toBeNull();
    fireEvent.click(screen.getByText("Run diary"));
    expect(screen.getByText(/run diary, seed 3/).textContent).toContain("ended: the Day Shift, floor 1 at");
    expect(screen.queryByText(/robots broken/)).toBeNull();
    fireEvent.click(screen.getByText("copy"));
    expect(await screen.findByText("copied")).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("floor 1 0:00"));
  });

  it("says so when the browser doesn't allow it", async () => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    showEnd(null);
    fireEvent.click(screen.getByText("Run diary"));
    fireEvent.click(screen.getByText("copy"));
    expect(await screen.findByText(/won't let me copy/)).toBeTruthy();
  });

  it("lets whoever it was have the last word", () => {
    showEnd(null, "the Lunch Break. you were delicious");
    expect(screen.getByText("the Lunch Break got you on floor 1. you were delicious.")).toBeTruthy();
  });

  it("leaves the quiet endings alone", () => {
    showEnd("glass");
    expect(screen.queryByText("Run diary")).toBeNull();
  });
});
