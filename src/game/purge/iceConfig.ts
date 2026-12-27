/* All the numbers of the ICE. Distances in tiles, times in seconds. */

import type { IcePiece } from "./iceShape";

export const ICE = {
  /* Counted from 0. */
  floor: 2,
  arrivesAfter: 24,
  retryDelay: 8,
  /* In steps from the player. */
  nearest: 14,
  furthest: 34,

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
  pause: 4.5,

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
  smashableBelow: 0.45,
  chips: 0.08,

  /* Shares of its whole thickness per second. */
  meltsNearRadiator: 0.035,
  meltsInSteam: 0.17,
  /* It grows again, but slowly. */
  growsBack: 0.004,
  meltsFromPlayer: 0.085,

  creaksEvery: 1.15,
  /* In creaks. */
  knocksEvery: 7,
  /* It doesn't slide evenly: after every creak it gives a jerk, this much faster than it is on average. In between
     it nearly stands still. */
  jerk: 2.18,
  jerksFrom: 0.12,
  jerksUntil: 0.67,
  /* The player sees their own breath. */
  coldWithin: 6.5,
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
