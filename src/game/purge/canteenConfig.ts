/* All the numbers of the second floor. Distances in tiles, times in seconds. */

/* Counted from 0. */
export const CANTEEN_FLOOR = 1;

/* See lunch.ts. */
export const LUNCH = {
  /* It walks like something heavy that is being dragged, one side after the other. */
  lurchesPerSecond: 0.62,
  /* It doesn't forget anybody quickly. */
  givesUpAfter: 24,
  givesUpBeyond: 9,
  wandersAt: 0.72,
  /* After it has walked into a table, it looks for a way around for this long. */
  goesAroundFor: 1.6,
  /* It has nothing left in its belly, or the player is wrapped in paper. */
  hungry: 1.18,
  smellsPaper: 1.5,

  /* First it opens its arms. Whoever is still there when they close gets eaten. */
  opensWithin: 1.45,
  openTime: 0.72,
  lungeSpeed: 1.7,
  closest: 0.62,
  grabsWithin: 1.02,
  arc: 0.75,
  pause: 1.4,

  grabDamage: 14,
  biteEvery: 0.5,
  biteDamage: 8,
  tearTime: 1.2,
  letsGoFor: 1.1,
  push: 5,
  /* With this much health or less there's no getting out any more. */
  eatsBelow: 30,
  eatTime: 1.9,
  /* In easy mode it doesn't like the taste. */
  spitsOutAfter: 1.1,

  /* From the front most of a hit lands on the machine. */
  frontArmour: 0.45,
  frontArc: 1.25,
  jamTime: 2.1,
  /* Until it has swallowed the staple. Another one in the meantime does nothing. */
  swallowTime: 3.4,
  finisherStun: 0.4,

  liesFor: 27,
  liesForSpread: 10,
  twitchesFor: 7,
  twitchesEvery: 0.8,
  riseTime: 2.6,
  healthAfter: 0.6,
  remembersWithin: 8,
  reachTime: 2.3,
  /* From its throat, which is this far in front of it, and this high when it's on its knees. */
  reach: 1.1,
  mouthAt: 0.3,
  mouthHeight: 0.41,
  /* Where the player stands to look into it: this far from its throat, right in front of it. */
  armsLength: 0.6,
  stepsThere: 1.6,
  caughtDamage: 30,

  /* Torn paper, on the floor or still walking. */
  smellsWithin: 5.5,
  mealTime: 5.5,
  bitesInto: 0.75,
  leavesMealFor: 2,

  apart: 8,
};

/* What comes out of the copiers, see copies.ts. */
export const COPY = {
  wrapsWithin: 0.6,
  /* Further away than this it walks with its edge to the front, and this close it has turned around. */
  edgeUntil: 2.4,
  turnedAt: 1.5,
  wrapDamage: 4,
  wrapHurtsEvery: 0.9,
  tearTime: 0.95,
  pinnedFor: 14,
  rustlesEvery: 0.7,
  rustleRange: 5,
};

export const COPIER = {
  toWall: 0.3,
  elbowRoom: 1.5,
  apart: 5,
  /* Until the first one starts by itself, and then between two copies. */
  first: 9,
  pause: 15,
  pauseSpread: 14,
  printTime: 6,
  /* Nobody prints anything for somebody who isn't there. */
  range: 17,
  mostCopies: 3,
  /* In front of it. */
  putsDown: 0.55,
};

/* The stack of servers. Next to it nobody can hear anything else. */
export const HUM = {
  hidesWithin: 3.4,
  share: 0.3,
  heardWithin: 13,
  every: 1.1,
};

export const CANTEEN_LIGHT = {
  dark: 0.016,
  lobby: { light: 0.3, range: 4.5 },
  canteen: { light: 0.24, range: 4 },
  servers: { light: 0.15, range: 4.2 },
  copier: { light: 0.12, range: 2.2 },
  coldWithin: 13,
};
