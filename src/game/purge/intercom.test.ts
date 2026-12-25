/* The intercom next to the front doors. */

import { describe, expect, it } from "vitest";
import { faceOf, paintHouseFront } from "./houseFront";
import { createGame } from "./game";
import { angleTo } from "./geometry";
import { BESIDE_THE_DOOR, findAnswer, intercomInReach, intercomPlace, ringFlat } from "./intercom";
import { entranceOf, findFlat, HOME, stairwellOf } from "./flats";
import { floorAt } from "./level";
import { enterSpecialFloor } from "./specialFloors";
import { hold, press, THROUGH_THE_DOOR } from "./testRoom";
import type { Flat, Game, GameEvent } from "./types";
import { PANELKI } from "./specialConfig";

const PER_ENTRANCE = PANELKI.storeys * 3;
const numberOf = ({ entrance, storey, side }: Pick<Flat, "entrance" | "storey" | "side">) =>
  entrance * PER_ENTRANCE + storey * 3 + side + 1;
const happened = (game: Game, type: GameEvent["type"]) => game.events.some((event) => event.type === type);

function standAt(stairwell: number): Game {
  const game = createGame(7, 1);
  enterSpecialFloor(game, "panelki");
  game.robots = [];
  const { houses } = game.panelki!;
  const { x, y } = houses.flatMap(({ entrances }) => entrances)[stairwell];
  Object.assign(game.player, { x, y, z: floorAt(game.level, x, y) });
  game.player.angle = angleTo(game.player, intercomPlace(game, stairwell));
  game.events = [];
  return game;
}

describe("the intercom", () => {
  it("is used by whoever looks at it, and the door by whoever looks at the door", () => {
    for (let stairwell = 0; stairwell < PANELKI.houses * PANELKI.entrances; stairwell++) {
      const game = standAt(stairwell);
      expect(intercomInReach(game)).toBe(stairwell);
      press(game, { use: true });
      expect(game.panelki!.intercom).not.toBeNull();
      /* Nobody walks away while typing. */
      const { x } = game.player;
      hold(game, { forward: 1 }, 0.3);
      expect(game.player.x).toBeCloseTo(x, 1);
    }
    const game = standAt(4);
    game.player.angle -= 0.8;
    expect(intercomInReach(game)).toBeNull();
    press(game, { use: true });
    hold(game, {}, THROUGH_THE_DOOR);
    expect(game.panelki!.stairwell).toBe(4);
  });

  it("hangs where it is painted", () => {
    const { panelki } = standAt(4);
    const [house] = panelki!.houses.filter(({ front }) => front === "south");
    const across = BESIDE_THE_DOOR - 0.5;
    const tile = { x: Math.floor(house.entrances[0].x) + 1, y: Math.floor(house.entrances[0].y) - 1 };
    const face = faceOf(panelki!, tile, { x: 0, y: -1 }, true);
    const fromRoof = PANELKI.storeys * 1.6 - 1.6 + 0.5 * 1.6;
    expect(paintHouseFront(panelki!, face, across, fromRoof, 0).glows).toBe(true);
    expect(paintHouseFront(panelki!, face, 0.95, fromRoof, 0).glows).toBe(false);
  });

  it("rings for a moment before somebody answers", () => {
    const game = standAt(0);
    press(game, { use: true });
    ringFlat(game, "9999");
    expect(happened(game, "intercomRings")).toBe(true);
    expect(happened(game, "intercomAnswers")).toBe(false);
    ringFlat(game, "12");
    hold(game, {}, 2);
    const answers = game.events.filter((event) => event.type === "intercomAnswers");
    expect(answers).toHaveLength(1);
    expect(answers[0]).toMatchObject({ line: "[intercom] ...there is no flat 9999." });
    ringFlat(game, "abc");
    ringFlat(game, "");
    expect(game.panelki!.intercom!.call).toBeNull();
  });

  it("answers for exactly the flats where the light is on, and for the ones with a robot in it", () => {
    const game = standAt(0);
    for (const flat of game.panelki!.flats) {
      if (!flat || flat.kind === "home") continue;
      const line = findAnswer(game, stairwellOf(flat), numberOf(flat));
      expect(line !== null).toBe(flat.isLit || flat.kind === "robots");
    }
    const caretaker = findFlat(game.panelki!, "caretaker");
    expect(findAnswer(game, stairwellOf(caretaker), numberOf(caretaker))).toBe("nobody's home.");
    game.panelki!.hasKey = true;
    expect(findAnswer(game, stairwellOf(caretaker), numberOf(caretaker))).toBe("bring it back.");
  });

  it("knows the player at home, unless somebody else has moved in", () => {
    const game = standAt(stairwellOf(HOME));
    expect(findAnswer(game, stairwellOf(HOME), numberOf(HOME))).toBe("you have a key.");
    game.isNewHere = true;
    findFlat(game.panelki!, "home").isLit = false;
    expect(findAnswer(game, stairwellOf(HOME), numberOf(HOME))).toBeNull();
  });

  it("sends people to the right stairs, and always picks up when there is nobody", () => {
    const game = standAt(1);
    expect(entranceOf(1)).toBe(1);
    expect(findAnswer(game, 1, 3)).toContain("28 to 54");
    const lines = [82, 500, 7000, 0, 0].map((number) => findAnswer(game, 1, number));
    expect(lines[0]).toContain("82");
    expect(new Set(lines).size).toBe(4);
    expect(findAnswer(game, 1, 1337)).toBe("you remembered.");
  });
});
