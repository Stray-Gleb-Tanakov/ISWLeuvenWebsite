// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import PurgeHud from "./PurgeHud";
import { SUIT } from "@/game/purge/config";
import { createGame } from "@/game/purge/game";
import type { Game } from "@/game/purge/types";

const show = (time: number | null) => {
  const game = createGame(3);
  if (time !== null) game.dressing = { time, locker: { x: 0, y: 0 } };
  render(<PurgeHud game={game} line="hold still." announcement={null} keyLabel={(code) => code} />);
};

afterEach(cleanup);

describe("while the player puts on the suit", () => {
  it("there are no numbers, and she isn't in her box when the buckles are done up", () => {
    show(SUIT.buckles[0]);
    expect(screen.queryByText(/health/)).toBeNull();
    expect(screen.queryByText(/fuses/)).toBeNull();
    expect(screen.getByText("no signal")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("[ISW-Chan] hold still.");
  });

  it("everything is there before and after that", () => {
    show(null);
    expect(screen.getByText(/health/)).toBeTruthy();
    expect(screen.getByText(/breath/)).toBeTruthy();
    expect(screen.queryByText("no signal")).toBeNull();
  });
});

describe("the rope", () => {
  const showRope = (hasSuit: boolean, isTorn = false, isHanging = false) => {
    const game = createGame(3);
    game.player.hasSuit = hasSuit;
    game.rope.isTorn = isTorn;
    const place = { x: 1, y: 1, z: 0 };
    if (isHanging) game.rope.hanging = { edge: place, from: place, climbed: 0, pull: 0 };
    render(<PurgeHud game={game} line={null} announcement={null} keyLabel={(code) => code} />);
  };

  it("is nowhere on the screen before the suit", () => {
    showRope(false);
    expect(screen.queryByText(/rope/)).toBeNull();
  });

  it("is there with the suit, and crossed out once it's torn", () => {
    showRope(true);
    expect(screen.getByText(/rope/).className).not.toContain("line-through");
    cleanup();
    showRope(true, true);
    expect(screen.getByText(/rope/).className).toContain("line-through");
  });

  it("says what to do when somebody hangs on it", () => {
    showRope(true, false, true);
    expect(screen.getByText(/pull yourself up/)).toBeTruthy();
  });
});

describe("while the map is open", () => {
  const showMap = (game: Game) => {
    render(
      <PurgeHud game={game} line={null} announcement={null} keyLabel={(code) => code} showsMap />,
    );
  };

  it("there is a list of what the signs mean", () => {
    const game = createGame(3);
    const { x, y } = game.props.find(({ kind }) => kind === "lever")!;
    game.seenTiles.add(Math.floor(y) * 1000 + Math.floor(x));
    showMap(game);
    expect(screen.getByText(/you$/)).toBeTruthy();
    expect(screen.getByText("L lever")).toBeTruthy();
    expect(screen.queryByText(/health/)).toBeNull();
  });

  it("a terminal stays open, because the same key steps away from it", () => {
    const game = createGame(3);
    game.openTerminal = game.terminals[0];
    showMap(game);
    expect(screen.queryByText(/you$/)).toBeNull();
    expect(document.querySelector("[data-typing]")).toBeTruthy();
  });
});
