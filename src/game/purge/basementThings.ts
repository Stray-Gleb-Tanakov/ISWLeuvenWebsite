/* What people keep in their basement. Every house has one thing of its own, in the biggest cage under the
   middle entrance. The player's house has a cage with the player's name on it. */

import { BIGGEST_CAGE, cageMiddle, CAGES_PER_SECTION, footOfStairs } from "./basement";
import { HOME } from "./flats";
import { createRandom, distanceBetween, shuffle } from "./geometry";
import type { BasementThing, Game, ItemKind, Point, Prop } from "./types";
import { changeCold } from "./weather";
import { PANELKI } from "./specialConfig";

const EVERYWHERE_ELSE: BasementThing[] = ["laundry", "train", "cinema", "piano", "cats"];
const MIDDLE_ENTRANCE = 1;
const SEEN_FROM = 3.6;
const USE_REACH = 1.9;
const HEARD_FROM = 9;
/* Seconds between two sounds of the same thing. */
const SOUND_PAUSE: Record<BasementThing, number> = {
  laundry: 2.6,
  train: 0.42,
  cinema: 0.3,
  piano: Infinity,
  cats: 2.4,
  suitcase: Infinity,
};
/* Leftovers in the other cages. */
const LEFTOVERS: Prop["kind"][] = ["shelf", "boxes", "bicycle", "sled", "chair"];
const EMPTY_CAGES = 0.25;
const SUPPLIES: ItemKind[] = ["heal", "staples", "heal", "toner"];

export function thingIn(house: number, seed: number): BasementThing {
  if (house === HOME.house) return "suitcase";
  const things = shuffle([...EVERYWHERE_ELSE], createRandom(seed * 7 + 3));
  return things[house < HOME.house ? house : house - 1];
}

export const placeOfThing = (): Point => cageMiddle(MIDDLE_ENTRANCE, BIGGEST_CAGE);

export function furnishBasement(house: number, seed: number, random: () => number): Prop[] {
  const props: Prop[] = [{ kind: thingIn(house, seed), ...placeOfThing() }];
  for (let entrance = 0; entrance < PANELKI.entrances; entrance++) {
    for (let cage = 0; cage < CAGES_PER_SECTION; cage++) {
      const isTaken = entrance === MIDDLE_ENTRANCE && cage === BIGGEST_CAGE;
      if (isTaken || random() < EMPTY_CAGES) continue;
      const { x, y } = cageMiddle(entrance, cage);
      const kind = LEFTOVERS[Math.floor(random() * LEFTOVERS.length)];
      /* More to the left. On the right there may be something to take, see suppliesIn. */
      props.push({ kind, x: x - 0.2 + (random() - 0.5) * 0.6, y: y + (random() - 0.5) * 0.4 });
    }
  }
  return props;
}

/* One thing worth walking down for in every section. */
export function suppliesIn(random: () => number): { kind: ItemKind; place: Point }[] {
  return Array.from({ length: PANELKI.entrances }, (_, entrance) => {
    const { x, y } = cageMiddle(entrance, Math.floor(random() * BIGGEST_CAGE));
    return { kind: SUPPLIES[Math.floor(random() * SUPPLIES.length)], place: { x: x + 0.75, y: y - 0.3 } };
  });
}

/* ---------- looking at it ---------- */

export function thingNearby(game: Game): BasementThing | null {
  const { panelki, player } = game;
  if (!panelki || panelki.basement === null) return null;
  return distanceBetween(placeOfThing(), player) < USE_REACH ? thingIn(panelki.basement, game.levelSeed) : null;
}

export function updateBasement(game: Game, seconds: number) {
  const { panelki, player, time } = game;
  const house = panelki!.basement!;
  const id = thingIn(house, game.levelSeed);
  const place = placeOfThing();
  const distance = distanceBetween(place, player);
  const pause = SOUND_PAUSE[id];
  const isTime = Math.floor(time / pause) !== Math.floor((time - seconds) / pause);
  if (isTime && distance < HEARD_FROM) game.events.push({ type: "basementSound", id, ...place });
  if (distance > SEEN_FROM || panelki!.thingsSeen.includes(id)) return;
  panelki!.thingsSeen.push(id);
  game.events.push({ type: "basementThingSeen", id, isNewHere: game.isNewHere });
}

export function useThing(game: Game, id: BasementThing) {
  /* Eleven cats are worth more than one radiator. */
  if (id === "cats") changeCold(game, -100);
  game.events.push({ type: "basementThingUsed", id, isNewHere: game.isNewHere, ...placeOfThing() });
}

/* Whoever comes down here with the key isn't alone. They start on the other side. */
export function hidingPlaces(from: number): Point[] {
  const sections = Array.from({ length: PANELKI.entrances }, (_, entrance) => entrance);
  return sections
    .filter((entrance) => entrance !== from)
    .flatMap((entrance) => [footOfStairs(entrance), cageMiddle(entrance, 0), cageMiddle(entrance, 2)]);
}
