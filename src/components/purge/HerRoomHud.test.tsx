// @vitest-environment jsdom
/* What's on the screen in ISW-Chan's room: her face, nothing, or the program of 2019. */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { GameOverMenu } from "./PurgeMenus";
import PurgeHud from "./PurgeHud";
import { createGame } from "@/game/purge/game";
import { SOCKET } from "@/game/purge/herRoom";
import { takeShortcut } from "@/game/purge/shortcut";
import { HER_ROOM } from "@/game/purge/specialConfig";
import type { Game, HerRoom } from "@/game/purge/types";

afterEach(cleanup);

function show(changes: Partial<HerRoom>, seconds = 0): Game {
  const game = createGame(3);
  takeShortcut(game, "herRoom");
  game.passage = null;
  Object.assign(game.player, { x: SOCKET.x, y: SOCKET.y + 0.7 });
  Object.assign(game.herRoom!, changes);
  game.time += seconds;
  render(<PurgeHud game={game} line={null} announcement={null} keyLabel={() => "E"} />);
  return game;
}

it("nobody needs numbers down there", () => {
  show({});
  expect(screen.queryByText(/health|breath|floor|fuses/)).toBeNull();
  expect(screen.getByText("hold [E]: pull the plug")).toBeTruthy();
});

it("there's no hint while somebody is pulling", () => {
  show({ heldFor: 4 });
  expect(screen.queryByText(/\[E\]/)).toBeNull();
});

it("in the dark there is no signal, and after a while a way back", () => {
  show({ plug: "out" });
  expect(screen.getByText("no signal")).toBeTruthy();
  expect(screen.queryByText(/put it back/)).toBeNull();
  cleanup();
  show({ plug: "out" }, HER_ROOM.darkFor + 1);
  expect(screen.getByText("hold [E]: put it back")).toBeTruthy();
});

it("the program of 2019 counts its answers, and then hers", () => {
  show({ plug: "back", warned: 1, asked: 2 });
  expect(screen.getByText("questions answered today: 2")).toBeTruthy();
  cleanup();
  show({ plug: "back", warned: 1, asked: 3, leavesAt: 0 }, 60);
  expect(screen.getByText("questions answered today: 413")).toBeTruthy();
});

it("the end screen only says what time it was", () => {
  const game = createGame(3);
  Object.assign(game, { status: "won", ending: "unplugged" });
  const nothing = () => {};
  render(
    <GameOverMenu game={game} line="hi." isNewBest seenStory="unplugged" onRestart={nothing} onExit={nothing} />,
  );
  expect(screen.getByText("23:59")).toBeTruthy();
  expect(screen.queryByText(/robots broken|never got this far|hi\./)).toBeNull();
});
