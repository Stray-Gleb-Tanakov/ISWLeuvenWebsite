/* The Lunch Break from very close up, for the film in swallowFilm.ts: the same body as always, but with real blades,
   gums, spit, dirt, and a throat that goes all the way down. */

import { plus } from "./bodyParts";
import type { BodyShape } from "./bodyPictures";
import { carve, egg, inPosture, intoPosture, limb, together, type Distance, type Posture } from "./bodyShapes";
import { shapesOfLunch } from "./lunchBody";
import { onJaw, READY_LAMP, ROLLERS } from "./lunchHead";
import { cookBonesOf, headOfLunch, lunchStance } from "./lunchPoses";
import type { Vector } from "./model";
import type { Color } from "./screen";

const STEEL: Color = [126, 130, 134];
const EDGE: Color = [214, 220, 224];
const DRIED: Color = [66, 24, 17];
const GREASE: Color = [26, 21, 18];
const GUMS: Color = [122, 44, 40];
const PALE_GUMS: Color = [150, 88, 78];
const SPIT: Color = [112, 100, 82];
const FLESH: Color = [146, 34, 27];
const DEEP_FLESH: Color = [78, 14, 13];

const mix = (from: Color, to: Color, share: number): Color => [
  from[0] + (to[0] - from[0]) * share,
  from[1] + (to[1] - from[1]) * share,
  from[2] + (to[2] - from[2]) * share,
];

/* ---------- dirt ---------- */

function chanceAt(x: number, y: number, z: number): number {
  let hash = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  hash = Math.imul(hash ^ (hash >>> 13), 1103515245);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

const soft = (share: number): number => share * share * (3 - 2 * share);

/* Clouds without any pattern, from 0 to 1. One cloud is one long. */
export function cloudAt(x: number, y: number, z: number): number {
  const left = Math.floor(x);
  const front = Math.floor(y);
  const low = Math.floor(z);
  const across = soft(x - left);
  const deep = soft(y - front);
  const below = levelAt(left, front, low, across, deep);
  return below + (levelAt(left, front, low + 1, across, deep) - below) * soft(z - low);
}

/* In between four corners. */
function levelAt(left: number, front: number, height: number, across: number, deep: number): number {
  const nearLeft = chanceAt(left, front, height);
  const near = nearLeft + (chanceAt(left + 1, front, height) - nearLeft) * across;
  const farLeft = chanceAt(left, front + 1, height);
  const far = farLeft + (chanceAt(left + 1, front + 1, height) - farLeft) * across;
  return near + (far - near) * deep;
}

/* Big patches with small ones in them. */
export const dirtAt = (x: number, y: number, z: number, size: number): number => {
  return cloudAt(x * size, y * size, z * size) * 0.62 + cloudAt(x * size * 3.7, y * size * 3.7, z * size * 3.7) * 0.38;
};

/* From 0 to 1 between two values. */
const between = (value: number, from: number, to: number): number => {
  return soft(Math.max(0, Math.min(1, (value - from) / (to - from))));
};

/* ---------- places on its head ---------- */

const HEAD = (): Posture => headOfLunch("feeding").posture;

/* From the space of its head into the world. Its head is straight then, so only the nod matters. */
function fromHead({ at, pitch = 0, size = 1 }: Posture, [x, y, z]: Vector): Vector {
  const [sin, cos] = [Math.sin(pitch), Math.cos(pitch)];
  return [at[0] + x * size, at[1] + (y * cos - z * sin) * size, at[2] + (y * sin + z * cos) * size];
}

/* ---------- the blades ---------- */

/* Discs with hooks, next to each other on an axle. Those of the other axle go into the gaps. */
const DISC = { apart: 0.0112, thick: 0.27, radius: 0.0165, hook: 0.0105, hooks: 4 };
const AXLE = 0.0105;
const TURN = Math.PI * 2;

const wrap = (value: number): number => value - Math.floor(value);

/* How far a spot is around the disc from the last hook: 0 right behind it, 1 at the tip of the next one. */
function hookAt(x: number, ahead: number, up: number, turns: number, shift: number): number {
  const disc = Math.floor(x / DISC.apart + shift);
  return wrap((Math.atan2(up, ahead) / TURN + turns) * DISC.hooks + disc * 0.37);
}

function bladesShape(turns: number, shift: number): Distance {
  return (x, ahead, up) => {
    const radius = Math.sqrt(ahead * ahead + up * up);
    const toEnd = Math.abs(x) - ROLLERS.long / 2;
    /* Far away it's just a roller. */
    const roller = Math.max(radius - DISC.radius - DISC.hook, toEnd);
    if (roller > 0.004) return roller;
    const hook = hookAt(x, ahead, up, turns, shift);
    const beside = Math.abs(wrap(x / DISC.apart + shift) - 0.5);
    const inDisc = (beside - DISC.thick) * DISC.apart;
    const tip = Math.max(0, (hook - 0.35) / 0.65);
    const disc = Math.max(radius - DISC.radius - DISC.hook * tip * tip, inDisc);
    /* The straight back of the hook before this one. */
    const toHook = Math.max((radius * hook * TURN) / DISC.hooks, radius - DISC.radius - DISC.hook, inDisc);
    const found = Math.max(Math.min(disc, toHook, radius - AXLE), toEnd);
    /* The next disc is turned another way, and nobody knows yet where its hooks are. */
    return Math.min(found * 0.7, (0.5 - beside) * DISC.apart + 0.0009);
  };
}

function bladesColor(turns: number, shift: number) {
  return (x: number, ahead: number, up: number): Color => {
    const radius = Math.hypot(ahead, up);
    if (radius < AXLE + 0.0016) return GREASE;
    /* The dirt goes round with the disc. */
    const angle = Math.atan2(up, ahead) + turns * TURN;
    const disc = Math.floor(x / DISC.apart + shift);
    const [onDiscX, onDiscY] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
    const ground = cloudAt(radius * 2600, disc * 7, angle * 1.6);
    const steel = mix(STEEL, EDGE, between(radius, 0.0185, 0.0255) * 0.75 + ground * 0.14);
    const dried = between(dirtAt(onDiscX + disc, onDiscY, disc * 3, 120), 0.4, 0.62);
    const wiped = between(radius, 0.021, 0.026);
    return mix(steel, DRIED, dried * (1 - wiped * 0.75) * 0.92);
  };
}

function bladesOf(open: number, turns: number): BodyShape[] {
  const posture = HEAD();
  const into = intoPosture(posture);
  const rollers = [
    { middle: [0, ROLLERS.ahead, ROLLERS.upper] as Vector, turned: turns, shift: 0 },
    { middle: onJaw([0, ROLLERS.ahead, ROLLERS.lower], open), turned: -turns, shift: 0.5 },
  ];
  return rollers.map(({ middle, turned, shift }): BodyShape => {
    const shape = bladesShape(turned, shift);
    const colorOf = bladesColor(turned, shift);
    return {
      distance: inPosture(posture, (x, y, z) => shape(x, y - middle[1], z - middle[2])),
      color: STEEL,
      colorAt: (x, y, z) => {
        const place = into(x, y, z);
        return colorOf(place.x, place.y - middle[1], place.z - middle[2]);
      },
      dye: null,
      shine: 0.8,
      thick: 0.04,
      around: { middle: fromHead(posture, middle), radius: 0.118 },
    };
  });
}

/* ---------- gums and spit ---------- */

/* Where a tooth on the edge of the machine begins. They stand in a bow. */
const rootAt = (x: number, isUpper: boolean, open: number): Vector => {
  const ahead = 0.112 - Math.abs(x) * 0.22;
  return isUpper ? [x, ahead, -0.014] : onJaw([x, ahead, -0.074], open);
};

/* It has grown over the metal, or the metal through it. */
function gumsOf(open: number): BodyShape[] {
  const posture = HEAD();
  const into = intoPosture(posture);
  return [true, false].map((isUpper): BodyShape => {
    const places = [-0.108, -0.055, 0, 0.055, 0.108].map((x) => rootAt(x, isUpper, open));
    const flesh = together(places.slice(1).map((place, index) => limb(places[index], place, 0.0118)), 0.008);
    const lumpy: Distance = (x, y, z) => {
      const distance = flesh(x, y, z);
      return distance > 0.02 ? distance - 0.005 : distance - dirtAt(x, y, z, 70) * 0.0085 + 0.002;
    };
    return {
      distance: inPosture(posture, lumpy),
      color: GUMS,
      colorAt: (x, y, z) => {
        const place = into(x, y, z);
        const sore = dirtAt(place.x, place.y, place.z, 90);
        return mix(mix(DRIED, GUMS, between(sore, 0.22, 0.48)), PALE_GUMS, between(sore, 0.55, 0.8) * 0.7);
      },
      dye: null,
      shine: 0.85,
      thick: 0.03,
      around: { middle: fromHead(posture, places[2]), radius: 0.15 },
    };
  });
}

/* From a tooth above to one below, and how far it hangs down in between. */
const STRINGS = [
  { from: -0.089, to: -0.082, sags: 0.004, thick: 0.0003 },
  { from: -0.071, to: -0.048, sags: 0.012, thick: 0.0004 },
  { from: -0.066, to: -0.07, sags: 0.003, thick: 0.0003 },
  { from: -0.018, to: -0.03, sags: 0.004, thick: 0.0006 },
  { from: 0.036, to: 0.052, sags: 0.018, thick: 0.0003 },
  { from: 0.054, to: 0.05, sags: 0.002, thick: 0.0005 },
  { from: 0.079, to: 0.066, sags: 0.008, thick: 0.0004 },
];

function spitOf(open: number): BodyShape {
  const posture = HEAD();
  const strings = STRINGS.flatMap(({ from, to, sags, thick }) => {
    const above = plus(rootAt(from, true, open), [0, 0.004, -0.026]);
    const below = onJaw([to, 0.116 - Math.abs(to) * 0.22, -0.05], open);
    const middle: Vector = [(from + to) / 2, (above[1] + below[1]) / 2 + sags * 0.4, (above[2] + below[2]) / 2 - sags];
    return [limb(above, middle, 0.0011, thick), limb(middle, below, thick, 0.0013)];
  });
  return {
    distance: inPosture(posture, (x, y, z) => {
      let closest = Infinity;
      for (const string of strings) closest = Math.min(closest, string(x, y, z));
      return closest;
    }),
    color: SPIT,
    dye: null,
    shine: 1,
    thick: 0.004,
    around: { middle: fromHead(posture, [0, 0.08, -0.09]), radius: 0.17 },
  };
}

function lampOf(): BodyShape {
  const { at, radius, color } = READY_LAMP;
  const middle = fromHead(HEAD(), at);
  return {
    distance: egg(middle, [radius, radius, radius]),
    color,
    dye: null,
    shine: 0,
    thick: radius,
    around: { middle, radius: radius * 1.2 },
  };
}

/* ---------- the throat ---------- */

/* From the blades down to the belly, with folds all around. */
function throatOf(open: number) {
  const { neck, back, belly } = cookBonesOf(lunchStance("feeding"));
  const start = fromHead(HEAD(), [0, 0.03, -0.045 - open * 0.03]);
  const bend = plus(neck, [0, 0.03, 0.01]);
  const tube = together(
    [limb(start, bend, 0.062, 0.043), limb(bend, back, 0.043, 0.05), limb(back, belly, 0.05)],
    0.02,
  );
  const depthOf = (x: number, y: number, z: number) => Math.hypot(x - start[0], y - start[1], z - start[2]);
  const foldsAt = (x: number, y: number, z: number) => {
    return Math.sin(depthOf(x, y, z) * 230 + cloudAt(x * 38, y * 38, z * 38) * 7);
  };
  const hole: Distance = (x, y, z) => {
    const distance = tube(x, y, z);
    if (Math.abs(distance) > 0.03) return distance;
    return distance + foldsAt(x, y, z) * 0.0034 + (dirtAt(x, y, z, 80) - 0.5) * 0.008;
  };
  return { hole, depthOf, foldsAt };
}

/* ---------- all of it ---------- */

export interface CloseUp {
  shapes: BodyShape[];
  /* Shines by itself. */
  lamp: BodyShape;
  /* How deep down its throat a spot is, in tiles. 0 for everything that isn't in there. */
  depthAt: (shape: BodyShape, x: number, y: number, z: number) => number;
}

const ON_THE_WALL = 0.007;

/* open is how far its jaw is open, turns is for the blades. */
export function closeUpOfLunch(open: number, turns: number): CloseUp {
  const { hole, depthOf, foldsAt } = throatOf(open);
  const body = shapesOfLunch({ ...lunchStance("feeding"), open }).map((shape): BodyShape => ({
    ...shape,
    distance: (x, y, z) => {
      const distance = shape.distance(x, y, z);
      return distance > 0.012 ? distance : carve(distance, hole(x, y, z), 0.008);
    },
    colorAt: (x, y, z) => {
      if (hole(x, y, z) < ON_THE_WALL) return mix(DEEP_FLESH, FLESH, foldsAt(x, y, z) * 0.5 + 0.5);
      const own = shape.colorAt?.(x, y, z) ?? shape.color;
      /* Seven years of lunch. */
      const dirty = between(dirtAt(x, y, z, 34), 0.42, 0.74);
      const fine = 0.72 + cloudAt(x * 420, y * 420, z * 420) * 0.4;
      const soiled = mix(own, DRIED, dirty * 0.66);
      return [soiled[0] * fine, soiled[1] * fine, soiled[2] * fine];
    },
    dyeAt: (x, y, z) => {
      if (hole(x, y, z) < ON_THE_WALL) return null;
      return shape.dyeAt ? shape.dyeAt(x, y, z) : shape.dye;
    },
  }));
  const hasThroat = new Set(body);
  const lamp = lampOf();
  return {
    lamp,
    shapes: [...body, ...bladesOf(open, turns), ...gumsOf(open), lamp, spitOf(open)],
    depthAt: (shape, x, y, z) => {
      return hasThroat.has(shape) && hole(x, y, z) < ON_THE_WALL ? depthOf(x, y, z) : 0;
    },
  };
}
