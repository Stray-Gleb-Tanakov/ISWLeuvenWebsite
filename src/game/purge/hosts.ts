/* The few people in the courtyard who do open their door. Nobody knows beforehand who that will be: only after the
   player has been sent away a few times, somebody on the next stairs has seen it. Nobody is ever sent away by
   everybody, and whoever needs longer to find the key gets warm more often. */

import { distanceBetween } from "./geometry";
import { flatsOfStairwell, hasRoom } from "./flats";
import { HOSTS, hostScript } from "./neighbours";
import { doorFront } from "./stairwell";
import type { Flat, FlatKind, Game, Panelki } from "./types";

/* How many doors have to stay shut before the first one, the second one, and so on, opens. */
const DOORS_BEFORE = [2, 5, 8, 11];
/* The first one doesn't wait for a knock. */
const HEARS_STEPS_WITHIN = 2.1;

/* Also the ones where nobody said anything. */
const STAYS_SHUT: FlatKind[] = ["talks", "nobody", "caretaker"];
const hasStayedShut = ({ kind, nextStep }: Flat) => STAYS_SHUT.includes(kind) && nextStep > 0;
const hasLetPlayerIn = ({ kind, door }: Flat) => kind === "kitchen" && door === "open";

/* Before the player goes up some stairs for the first time: does somebody there open? */
export function letSomebodyOpen(panelki: Panelki, stairwell: number) {
  const { flats, hosts, stairwells } = panelki;
  const isBuilt = stairwells[stairwell] !== null;
  const onStairs = flatsOfStairwell(panelki, stairwell);
  if (isBuilt || hosts.length === 0 || onStairs.some(({ kind }) => kind === "kitchen")) return;

  const doorsShut = flats.filter(hasStayedShut).length;
  const due = DOORS_BEFORE.filter((doors) => doorsShut >= doors).length;
  if (flats.filter(hasLetPlayerIn).length >= due) return;

  /* The light is on there already, so from outside nothing changes. The lowest one: everybody walks past it. */
  const flat = onStairs.find((candidate) => {
    const isFree = candidate.kind === "talks" && candidate.nextStep === 0 && candidate.neighbour !== "soup";
    return isFree && !onStairs.some((other) => other.storey === candidate.storey && hasRoom(other));
  });
  if (!flat) return;
  const name = hosts.shift()!;
  Object.assign(flat, { kind: "kitchen", neighbour: name, script: hostScript(HOSTS[name]) });
}

/* Whoever has seen the player going from door to door starts to talk when they walk past. */
export function callFromTheDoor({ player, time }: Game, panelki: Panelki) {
  if (panelki.talk) return;
  const flat = flatsOfStairwell(panelki, panelki.stairwell!).find(({ neighbour }) => neighbour === "saw");
  if (!flat || flat.door === "open") return;
  if (distanceBetween(player, doorFront(flat)) < HEARS_STEPS_WITHIN) panelki.talk = { flat, nextAt: time };
}
