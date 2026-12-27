/* The fifth floor: the club's helpdesk. Distances in tiles, times in seconds. */

import type { Color } from "./screen";

export const HELPDESK_FLOOR = 4;

export const HELPDESK = {
  /* What the display says when the player gets there, and the number they pull. */
  firstNumber: 37,
  yourNumber: 412,
  /* After the last fuse. */
  untilYourTurn: 3.5,
  /* So that nobody can say they didn't see it. */
  lightWhenCalled: 0.62,
  /* After the last time somebody was annoyed. */
  staysAngryFor: 15,
  /* Nobody presses it twice. */
  buttonPause: 7,
  hearsMusicWithin: 9,
  barTime: 2.4,
  readsWithin: 1.2,
  /* The counter. */
  deskHeight: 0.42,
  deskCeiling: 1.3,
  ceiling: 1.6,
};

/* On the way back up, see pickUp.ts. */
export const PICK_UP = {
  /* Seconds after the player has arrived. */
  byHerselfAfter: 4,
  reach: 1.7,
  /* After the bell. */
  waitsFor: 2.6,
  lineTime: 4.4,
  betweenClicks: 0.55,
  light: 0.72,
};

/* The people in the chairs. */
export const ON_HOLD = {
  /* From the phone on the wall. That's all the cord there is. */
  cord: 4.1,
  /* Of what the player does, this much is enough to make one of them listen, and this much for all of them. */
  listensFrom: 1,
  annoyedFrom: 5,
  listensFor: 3.4,
  /* Without a ticket they don't like it when somebody comes too close. */
  personalSpace: 1.15,
  /* Between looking up and getting up. */
  staresFor: 0.4,
  staresForSpread: 1.2,
  mostStanding: 7,
  riseTime: 0.9,
  /* From the middle of the chair to where somebody stands who gets up from it. */
  toFeet: 0.46,
  elbowRoom: 0.5,
  swingsWithin: 1.05,
  reach: 1.2,
  windup: 0.55,
  damage: 32,
  push: 2.6,
  pause: 1.25,
  /* They walk in jerks. */
  stepsPerSecond: 1.55,
  whenCut: 1.45,
  /* How long the one that was called waits at the window. */
  waitsAtDesk: 26,
  strainsEvery: 1.1,
  falls: 4.2,
  click: 3.2,
  size: 0.84,
  sittingSize: 0.75,
};

export const JACKETS: Color[] = [
  [112, 90, 66],
  [76, 90, 100],
  [100, 66, 62],
  [90, 94, 70],
  [122, 114, 98],
  [66, 62, 78],
];
export const TROUSERS: Color[] = [
  [54, 54, 64],
  [58, 52, 46],
  [44, 46, 50],
];
export const HAIR_COLORS: Color[] = [
  [62, 50, 40],
  [32, 28, 27],
  [122, 114, 104],
  [90, 66, 44],
];
