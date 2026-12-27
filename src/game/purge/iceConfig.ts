/* All the numbers of the ICE. Distances in tiles, times in seconds. */

import type { IcePiece } from "./iceShape";

export const ICE = {
  /* Counted from 0. */
  floor: 2,
  arrivesAfter: 12,
  retryDelay: 4,
  /* In steps from the player. */
  nearest: 10,
  furthest: 24,
  /* It's slower than anybody who walks. But when somebody has been this many steps away for this long, it comes out
     of another corridor. */
  losesBeyond: 15,
  findsAgainAfter: 14,
  /* Broken ice freezes again. This many can come while the player is on the floor, and one more on the way up. */
  growsAgainAfter: 60,
  visits: 3,

  /* As wide as a corridor. */
  halfWidth: 0.92,
  /* The people are close to its front. This is how much ice there is behind them, when it's as thick as it gets and
     when it's nearly gone. */
  toFront: 0.24,
  mostBehind: 0.76,
  leastBehind: 0.12,
  /* Nobody can walk into it. */
  elbowRoom: 0.2,
  /* It comes to a stop in front of the player, and then they are stuck to it. */
  touches: 0.62,
  sticksWithin: 0.82,
  pause: 12,
  /* Whoever tears themselves off stands in the dark this long. When the flashlight comes back, it's gone. That
     way it can never lock anybody in. */
  darkFor: 1.5,
  leavesAfter: 0.8,
  /* In easy mode it takes a good look at somebody first. */
  easyPause: 16,

  /* With both hands on the ice. */
  tearTime: 1.3,
  /* Skin. */
  tearDamage: 13,
  push: 3.4,
  freezeTime: 4.2,
  /* They aren't dead. */
  wakesAfter: 0.8,
  wakesIn: 0.7,
  /* In easy mode it's only cold. */
  letsGoAfter: 1.4,

  /* Almost nothing gets through as long as it's thicker than this share. */
  smashableBelow: 0.35,
  chips: 0.015,

  /* Shares of its whole thickness per second. */
  meltsNearRadiator: 0.035,
  meltsInSteam: 0.17,
  /* Without a heater close by it freezes again, thin or not. So there isn't much time to smash it. */
  growsBack: 0.022,
  meltsFromPlayer: 0.012,

  creaksEvery: 1.15,
  /* In creaks. */
  knocksEvery: 7,
  /* It doesn't slide evenly: after every creak it gives a jerk, this much faster than it is on average. In between
     it nearly stands still. */
  jerk: 2.18,
  jerksFrom: 0.12,
  jerksUntil: 0.67,
  /* As long as nobody looks at it, it's exactly as fast as somebody who walks. Looking means: this far beside the
     middle of the view, in radians. */
  unseenSpeed: 1.5,
  seenBeside: 0.95,
  /* The player sees their own breath, and from there on the flashlight gets weaker and empties faster. */
  coldWithin: 6.5,
  coldest: 1.4,
  lightLeft: 0.34,
  drain: 3.5,
  /* The people in it open their eyes, this far. */
  watchesWithin: 2.6,
  watchful: 0.7,
  /* How fast lamps go out around it, per second. */
  darkens: 0.9,
  darkensWithin: 2.6,
  /* After this many useless swings she says something. */
  hintAfterHits: 3,
  heardWithin: 15,
};

/* What it breaks into: a piece for everybody who is in it. The numbers of a piece are places in iceMaps.ts, and the
   others say how far beside and behind the middle it ends up, and how it's turned. */
interface FallenPiece {
  piece: IcePiece;
  beside: number;
  behind: number;
  turn: number;
}

export const ICE_PIECES: FallenPiece[] = [
  { piece: { from: -0.31, to: 0.33, high: 0.86 }, beside: -0.44, behind: 0, turn: -0.32 },
  { piece: { from: 0.37, to: 0.86, high: 1.08 }, beside: 0.44, behind: 0.05, turn: 0.32 },
  { piece: { from: -0.88, to: -0.34, high: 0.94 }, beside: 0.05, behind: 0.72, turn: 1.2 },
];
export const PIECE_THICKNESS = 0.36;

/* The radiators on the same floor. Every one of them has a valve. */
export const VALVE = {
  radiators: 6,
  apart: 9,
  elbowRoom: 1.1,
  toWall: 0.4,
  warmWithin: 1.7,
  steamFor: 5.5,
  steamReaches: 2.3,
  refillsIn: 26,
  puffsEvery: 0.16,
  light: 0.13,
  lightReaches: 2.4,
};
