/* Who lives where in the courtyard. Four doors on every floor, from left to right in the same order as the windows
   outside. A light in the window means that somebody answers. */

import { shuffle } from "./geometry";
import {
  CARETAKER_SCRIPT,
  HOME_SCRIPT,
  HOSTS,
  hostScript,
  NOBODY_SCRIPT,
  ORDINALS,
  ROBOTS_SCRIPT,
  SOUP,
  TALKERS,
  talkerScript,
  WRONG_DOOR,
} from "./neighbours";
import type { Flat, FlatKind, Game, Panelki } from "./types";
import { PANELKI } from "./specialConfig";

export const DOORS_PER_STOREY = 4;
export const DOORS_PER_STAIRWELL = PANELKI.storeys * DOORS_PER_STOREY;
const STAIRWELLS = PANELKI.houses * PANELKI.entrances;
export type Address = Pick<Flat, "house" | "entrance" | "storey" | "side">;
/* The player lives here, in every run. */
export const HOME: Address = { house: 2, entrance: 1, storey: 2, side: 3 };
/* And whoever comes after them lives here. */
export const NEXT_HOME: Address = { house: 4, entrance: 0, storey: 2, side: 0 };
const SOUP_STOREY = 1;
/* The key is always at least this high up. */
const CARETAKER_FROM = 3;
/* Behind these the player can walk in, so there is only one per floor: the rooms need the space. */
const HAS_ROOM: FlatKind[] = ["caretaker", "kitchen", "robots"];

export const hasRoom = (flat: Flat) => HAS_ROOM.includes(flat.kind);

/* The stairwells are counted through all the houses. */
export function stairwellOf({ house, entrance }: Pick<Flat, "house" | "entrance">): number {
  return house * PANELKI.entrances + entrance;
}
export const houseOf = (stairwell: number) => Math.floor(stairwell / PANELKI.entrances);
export const entranceOf = (stairwell: number) => stairwell % PANELKI.entrances;

export function flatAt(
  { flats }: Pick<Panelki, "flats">,
  stairwell: number,
  storey: number,
  side: number,
): Flat {
  return flats[stairwell * DOORS_PER_STAIRWELL + storey * DOORS_PER_STOREY + side];
}

/* The number on the door. They are counted through all the entrances of a house. */
export function numberOf({ entrance, storey, side }: Omit<Address, "house">): number {
  return entrance * DOORS_PER_STAIRWELL + storey * DOORS_PER_STOREY + side + 1;
}

export function flatsOfStairwell({ flats }: Pick<Panelki, "flats">, stairwell: number): Flat[] {
  const start = stairwell * DOORS_PER_STAIRWELL;
  return flats.slice(start, start + DOORS_PER_STAIRWELL);
}

export function findFlat({ flats }: Pick<Panelki, "flats">, kind: FlatKind): Flat {
  return flats.find((flat) => flat.kind === kind)!;
}

/* Nobody has moved in yet. */
function createEmptyFlats(): Flat[] {
  return Array.from({ length: STAIRWELLS * DOORS_PER_STAIRWELL }, (_, index): Flat => {
    const stairwell = Math.floor(index / DOORS_PER_STAIRWELL);
    const door = index % DOORS_PER_STAIRWELL;
    const storey = Math.floor(door / DOORS_PER_STOREY);
    const side = door % DOORS_PER_STOREY;
    return {
      house: houseOf(stairwell),
      entrance: entranceOf(stairwell),
      storey,
      side,
      kind: "nobody",
      neighbour: null,
      isLit: false,
      script: NOBODY_SCRIPT,
      nextStep: 0,
      door: "shut",
      openedAt: 0,
    };
  });
}

const countTo = (length: number) => Array.from({ length }, (_, index) => index);

/* isNewHere: the last player died at home, so in that window the light is off. */
export function createFlats(random: () => number, { isNewHere }: Pick<Game, "isNewHere">) {
  const panelki = { flats: createEmptyFlats() };
  const homeHouse = HOME.house;
  const elsewhere = countTo(PANELKI.houses).filter((house) => house !== homeHouse);
  const [caretakerHouse, ...otherHouses] = shuffle(elsewhere, random);
  const pickEntrance = () => Math.floor(random() * PANELKI.entrances);
  const homeStairwell = stairwellOf(HOME);
  const caretakerStairwell = stairwellOf({ house: caretakerHouse, entrance: pickEntrance() });

  /* A door on these stairs, between these two floors. */
  const pick = (stairwell: number, needsRoom: boolean, lowest: number, highest: number): Flat => {
    const flats = flatsOfStairwell(panelki, stairwell);
    const isFree = (flat: Flat) => {
      if (flat.kind !== "nobody" || flat.storey < lowest || flat.storey > highest) return false;
      const neighbours = flats.filter((other) => other.storey === flat.storey);
      return !needsRoom || !neighbours.some(hasRoom);
    };
    const choices = flats.filter(isFree);
    return choices[Math.floor(random() * choices.length)];
  };
  const moveIn = (flat: Flat, kind: FlatKind, script: string[], neighbour: string | null = null) => {
    const isLit = kind !== "robots" && !(kind === "home" && isNewHere);
    Object.assign(flat, { kind, script, neighbour, isLit });
  };
  const top = PANELKI.storeys - 1;

  const homeScript = isNewHere ? NOBODY_SCRIPT : HOME_SCRIPT;
  moveIn(flatAt(panelki, homeStairwell, HOME.storey, HOME.side), "home", homeScript);
  moveIn(pick(homeStairwell, true, SOUP_STOREY, SOUP_STOREY), "kitchen", hostScript(SOUP), "soup");
  moveIn(pick(caretakerStairwell, true, CARETAKER_FROM, top), "caretaker", CARETAKER_SCRIPT);

  /* One warm kitchen per house, and a few flats that aren't warm at all. */
  const hosts = shuffle(Object.keys(HOSTS), random);
  for (const house of [homeHouse, caretakerHouse, ...otherHouses]) {
    if (house !== homeHouse) {
      const host = hosts.pop()!;
      const stairwell = stairwellOf({ house, entrance: pickEntrance() });
      moveIn(pick(stairwell, true, 0, top), "kitchen", hostScript(HOSTS[host]), host);
    }
    const entrances = shuffle(countTo(PANELKI.entrances), random);
    for (const entrance of entrances.slice(0, PANELKI.robotFlatsPerHouse)) {
      moveIn(pick(stairwellOf({ house, entrance }), true, 1, top), "robots", ROBOTS_SCRIPT);
    }
  }

  /* There are more of them than stairwells, so there is somebody everywhere. */
  const stairwells = shuffle(countTo(STAIRWELLS), random);
  shuffle(Object.keys(TALKERS), random).forEach((name, index) => {
    const flat = pick(stairwells[index % STAIRWELLS], false, 0, top);
    moveIn(flat, "talks", talkerScript(TALKERS[name]), name);
  });
  if (!isNewHere) {
    const home = `house ${homeHouse + 1}, ${ORDINALS[entranceOf(homeStairwell)]} entrance`;
    const lines = WRONG_DOOR.map((line) => line.replace("{home}", home));
    const wrongStairwell = stairwells.find((stairwell) => houseOf(stairwell) !== homeHouse)!;
    moveIn(pick(wrongStairwell, false, 0, top), "talks", talkerScript(lines), "wrongDoor");
  }
  return panelki.flats;
}

/* The morning after. Everybody is asleep, except for whoever makes soup, and one light on the third floor. */
export function createSleepingFlats(home: Address, isLightOn: boolean): Flat[] {
  const flats = createEmptyFlats();
  const stairwell = stairwellOf(home);
  const own = flatAt({ flats }, stairwell, home.storey, home.side);
  Object.assign(own, { kind: "home", isLit: isLightOn });
  Object.assign(flatAt({ flats }, stairwell, SOUP_STOREY, 0), { kind: "kitchen", isLit: true });
  return flats;
}
