/* The pictures for the ICE take a while. They are made bit by bit before it comes in, so that nothing ever stops. */

import { ICE } from "./iceConfig";
import { prepareIceMaps } from "./iceMaps";
import { prepareHands } from "./stuckHands";
import type { Game } from "./types";

/* Milliseconds per frame. */
const FOR_THE_PEOPLE = 3.4;
const FOR_THE_HANDS = 0.8;

export function prepareIce({ floor, special, isInTheIce, wayUp }: Game) {
  if (floor !== ICE.floor || special !== null || wayUp) return;
  prepareIceMaps(isInTheIce, FOR_THE_PEOPLE);
  prepareHands(FOR_THE_HANDS);
}
