/* The signs on the map. */

import { describe, expect, it } from "vitest";
import { createGame } from "./game";
import { mapMarkers } from "./mapMarkers";
import { goInside } from "./panelki";
import { enterSpecialFloor } from "./specialFloors";
import type { Game } from "./types";
import { throwLever } from "./wings";

function seeEverything({ level, seenTiles }: Game) {
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) seenTiles.add(y * 1000 + x);
  }
}

const meaningsOf = (game: Game) => new Set(mapMarkers(game).map(({ meaning }) => meaning));

describe("the signs on the map", () => {
  it("only show what the player has seen", () => {
    const game = createGame(3);
    game.seenTiles.clear();
    expect(mapMarkers(game)).toEqual([]);
    seeEverything(game);
    const meanings = meaningsOf(game);
    for (const meaning of ["lever", "punch clock", "fuse, no power", "locker", "lift, no power"]) {
      expect(meanings).toContain(meaning);
    }
    expect(meanings).not.toContain("robot");

    const canteen = createGame(3, 1);
    seeEverything(canteen);
    for (const meaning of ["work clothes", "copier", "servers"]) expect(meaningsOf(canteen)).toContain(meaning);
  });

  it("show a fuse box as soon as there is power in its wing", () => {
    const game = createGame(3);
    game.seenTiles.clear();
    throwLever(game);
    expect(mapMarkers(game)).toEqual([expect.objectContaining({ sign: "■", meaning: "fuse" })]);
  });

  it("are all on the screen, also on the big maps", () => {
    const game = createGame(3);
    const courtyard = createGame(3, 1);
    enterSpecialFloor(courtyard, "panelki");
    for (const place of [game, courtyard]) {
      seeEverything(place);
      for (const { left, top } of mapMarkers(place)) {
        expect(Math.min(left, top)).toBeGreaterThan(0);
        expect(top).toBeLessThan(1);
        /* The list of signs is there. */
        expect(left).toBeLessThan(0.84);
      }
    }
    expect(mapMarkers(courtyard).filter(({ meaning }) => meaning === "house")).toHaveLength(6);
  });

  it("aren't there on the stairs, where a drawing of the house is", () => {
    const game = createGame(3, 1);
    enterSpecialFloor(game, "panelki");
    goInside(game, 2);
    seeEverything(game);
    expect(mapMarkers(game)).toEqual([]);
  });
});
