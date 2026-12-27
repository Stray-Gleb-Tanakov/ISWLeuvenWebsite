/* The few people who open their door. */

import { describe, expect, it } from "vitest";
import { flatsOfStairwell, stairwellOf } from "./flats";
import { createGame } from "./game";
import { letSomebodyOpen } from "./hosts";
import { floorAt } from "./level";
import { goInside, goOutside } from "./panelki";
import { PANELKI } from "./specialConfig";
import { enterSpecialFloor } from "./specialFloors";
import { placeInKitchen } from "./stairwell";
import { hold } from "./testRoom";
import type { Flat, Game } from "./types";

const STAIRWELLS = PANELKI.houses * PANELKI.entrances;

function enterCourtyard(seed = 5): Game {
  const game = createGame(seed, 1);
  enterSpecialFloor(game, "panelki");
  return game;
}

const hostsOf = (game: Game) => game.panelki!.flats.filter(({ kind }) => kind === "kitchen");

/* As if the player had knocked there. */
function beSentAway(game: Game, times: number): Flat[] {
  const doors = game.panelki!.flats.filter(({ kind, nextStep }) => kind === "talks" && nextStep === 0);
  const knocked = doors.slice(0, times);
  for (const door of knocked) door.nextStep = 1;
  return knocked;
}

function visitEverybody(game: Game) {
  for (let stairwell = 0; stairwell < STAIRWELLS; stairwell++) letSomebodyOpen(game.panelki!, stairwell);
}

describe("in the courtyard", () => {
  it("nobody opens at first", () => {
    const game = enterCourtyard();
    beSentAway(game, 1);
    visitEverybody(game);
    expect(hostsOf(game)).toHaveLength(0);
  });

  it("somebody on the next stairs opens after two doors that stayed shut", () => {
    let withoutHost = 0;
    for (let seed = 1; seed <= 6; seed++) {
      for (let stairwell = 0; stairwell < STAIRWELLS; stairwell++) {
        const game = enterCourtyard(seed);
        const away = game.panelki!.flats.filter((flat) => flat.kind === "talks" && stairwellOf(flat) !== stairwell);
        away[0].nextStep = 1;
        away[1].nextStep = 1;
        const onStairs = flatsOfStairwell(game.panelki!, stairwell);
        const lights = onStairs.map(({ isLit }) => isLit);
        letSomebodyOpen(game.panelki!, stairwell);
        const [host] = hostsOf(game);
        if (host) expect([host.neighbour, stairwellOf(host)]).toEqual(["saw", stairwell]);
        else withoutHost++;
        /* From outside nobody can see that anything has changed. */
        expect(onStairs.map(({ isLit }) => isLit)).toEqual(lights);
      }
    }
    /* Now and then there's no room for a kitchen. Then it's the stairs after that. */
    expect(withoutHost).toBeLessThan(6);
  });

  it("the first one doesn't wait for a knock", () => {
    const game = enterCourtyard();
    const [first] = beSentAway(game, 2);
    const stairwell = (stairwellOf(first) + 5) % STAIRWELLS;
    goInside(game, stairwell);
    game.robots = [];
    const [host] = hostsOf(game);
    const place = placeInKitchen(host, -1.75, 0);
    Object.assign(game.player, { ...place, z: floorAt(game.level, place.x, place.y) });
    game.events = [];
    hold(game, {}, 7);
    expect(host.door).toBe("open");
    expect(game.events.some(({ type }) => type === "knocks")).toBe(false);
    /* The stairs stay as they are, also for the next visit. */
    goOutside(game);
    goInside(game, stairwell);
    expect(hostsOf(game)).toEqual([host]);
  });

  it("it's only a few, however long somebody keeps knocking", () => {
    const game = enterCourtyard();
    for (let round = 0; round < 12; round++) {
      beSentAway(game, 2);
      visitEverybody(game);
      for (const host of hostsOf(game)) host.door = "open";
    }
    expect(hostsOf(game).map(({ neighbour }) => neighbour).sort()).toEqual(["cat", "chairs", "daughter", "saw"]);
  });
});
