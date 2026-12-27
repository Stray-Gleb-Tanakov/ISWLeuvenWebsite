/* All the numbers of the fourth floor. Distances in tiles, times in seconds. */

/* Counted from 0. */
export const STOREY_FLOOR = 3;

export const STOREYS = {
  count: 3,
  width: 37,
  /* Rows on the map from one storey to the next. */
  pitch: 25,
  rise: 3,
  /* In the hall, and in one room on every storey. The rest is as dark as everywhere else. */
  hallLight: 0.16,
  shaftLight: 0.34,
  greenhouseLight: 0.24,
  /* How far above the upper floor the air still carries somebody. */
  blowsAbove: 0.75,
  /* When only the fuse at the top is missing, this long until she says where it is. */
  hintAfter: 9,
  hintAgainAfter: 40,
};

/* The lift that never stops: one shaft up, one down, in the south wall of the hall. */
export const SHAFTS = {
  up: 16,
  down: 20,
  y: 19,
  /* The number of the storey hangs on the wall in between. */
  sign: 18,
  light: 0.62,
  cabinHeight: 2.1,
  /* The cabins are exactly one storey apart, so one goes past every 3.75 seconds. */
  speed: 0.8,
  /* Whoever stands half in and half out ends up this far from the shaft. */
  stepsBack: 0.32,
  heardWithin: 9,
};

const CABIN_TIME = STOREYS.rise / SHAFTS.speed;

const LAST_ROWS = STOREYS.count * STOREYS.pitch;

/* Where the cabins turn around. The floor has the height that a cabin has when it leaves the last storey. */
export const ATTIC = {
  y: LAST_ROWS + 19,
  floor: (STOREYS.count - 1) * STOREYS.rise + STOREYS.rise / 2,
  /* Always a whole number of cabins, so that the next one is there. */
  time: CABIN_TIME * 2,
  rider: { x: 18, y: LAST_ROWS + 18 },
  /* From here on it looks at the player. */
  looksFrom: 0.36,
  turnsFast: 6,
  reach: 1.35,
  light: 0.16,
};
export const CELLAR = {
  y: LAST_ROWS + 5,
  floor: -STOREYS.rise / 2,
  time: CABIN_TIME,
};
