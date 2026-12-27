/* Every way a run can end, from NEXUS on, and which of the five stories the player gets to read. */

import { expect, it } from "vitest";
import { NEXUS_FLOOR } from "./config";
import { createGame } from "./game";
import { createIntern } from "./intern";
import { DOORBELL, HOME } from "./morning";
import { SLIDESHOWS, storyOf, type Story } from "./novella";
import { MORNING } from "./specialConfig";
import { enterSpecialFloor } from "./specialFloors";
import { decideAboutNexus, hold, press, switchOffNexus } from "./testRoom";
import type { Game } from "./types";

type Intern = "alive" | "dead" | "badge" | "never met";

interface Way {
  spares: boolean;
  intern: Intern;
  /* Which stories were read in earlier runs. */
  found: Story[];
  end: "home" | "bell" | "back";
  story: Story;
}

const WAYS: Way[] = [
  { spares: true, intern: "never met", found: [], end: "home", story: "glass" },
  { spares: true, intern: "dead", found: [], end: "home", story: "glass" },
  { spares: false, intern: "never met", found: [], end: "home", story: "glass" },
  { spares: false, intern: "alive", found: [], end: "home", story: "glass" },
  { spares: false, intern: "badge", found: [], end: "home", story: "glass" },
  { spares: false, intern: "dead", found: [], end: "home", story: "alone" },
  { spares: false, intern: "dead", found: ["glass"], end: "home", story: "alone" },
  { spares: true, intern: "never met", found: [], end: "back", story: "stayed" },
  { spares: true, intern: "never met", found: ["glass"], end: "bell", story: "early" },
  { spares: true, intern: "never met", found: ["glass"], end: "back", story: "dayRoom" },
  { spares: true, intern: "never met", found: ["glass", "dayRoom"], end: "back", story: "stayed" },
];

function playUntilMorning({ spares, intern, found }: Way): Game {
  const game = createGame(5, NEXUS_FLOOR);
  game.knowsHerName = found.includes("glass");
  game.hasMetIntern = intern !== "never met";
  switchOffNexus(game);
  decideAboutNexus(game, spares);
  game.intern = intern === "alive" ? createIntern(game, game.player) : null;
  game.wayUp!.hasBadge = intern === "badge";
  enterSpecialFloor(game, "morning");
  return game;
}

const DOOR_OF_THE_BUNKER = { x: 10.6, y: 22.5 };

function endIt(game: Game, end: Way["end"]) {
  const place = { home: HOME, bell: DOORBELL, back: DOOR_OF_THE_BUNKER }[end];
  for (let seconds = 0; seconds < 120 && !game.morning!.choice; seconds += 0.5) {
    Object.assign(game.player, place);
    hold(game, {}, 0.5);
    press(game, { use: true });
  }
  hold(game, {}, MORNING.fadeAfter + 0.5);
}

it.each(WAYS)("spares him: $spares, intern: $intern, read before: $found, end: $end -> $story", (way) => {
  const game = playUntilMorning(way);
  endIt(game, way.end);
  expect(game.status).toBe("won");
  expect(storyOf(game, way.found)).toBe(way.story);
});

/* The sixth ending has none, see herRoom.test.ts. */
it("there is a way to every slideshow", () => {
  expect(new Set(WAYS.map(({ story }) => story))).toEqual(new Set(SLIDESHOWS));
});
