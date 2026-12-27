/* The outside of the ICE: a lump that has melted and frozen again many times, with a broken top and a foot of frozen
   water. Kept as a picture of how thick it is at every spot, because working that out for every look is too slow. */

import { ICE } from "./iceConfig";
import { grainAt, iceGrain, roll } from "./iceGrain";

/* Snow lies on top of it, and hardly any sticks to its sides. */
const ON_THE_SIDES = 0.2;
const PER_TILE = 100;
/* From -1.06 to 1.06, and from the floor up. */
const HALF_WIDTH = 1.06;
const WIDTH = Math.round(HALF_WIDTH * 2 * PER_TILE);
const HEIGHT = Math.round(1.66 * PER_TILE);
/* It's only worked out again when it has melted this much. */
const MELTS_IN_STEPS = 0.012;
/* From this far inside of its outline it is as thick as it gets. Where it has just broken, the edge is sharp. */
const ROUND = 0.1;
const SHARP = 0.03;

/* A piece of it: from here to there along the wall, and how high. */
export interface IcePiece {
  from: number;
  to: number;
  high: number;
}

const WHOLE: IcePiece = { from: -0.95, to: 0.95, high: 1.42 };

export const iceBehind = (thickness: number): number => {
  return ICE.leastBehind + (ICE.mostBehind - ICE.leastBehind) * thickness;
};

export class IceShape {
  /* Half of its thickness, and less than 0 where there is no ice. */
  private readonly half = new Float32Array(WIDTH * HEIGHT);
  /* Snow that has grown on its edges, 0 to 1. */
  private readonly rime = new Float32Array(WIDTH * HEIGHT);
  private thickness = -1;
  /* Behind the back of what half says. A piece has nothing more there. */
  behind = 0;

  constructor(private readonly piece: IcePiece = WHOLE) {}

  meltTo(thickness: number) {
    if (Math.abs(thickness - this.thickness) < MELTS_IN_STEPS) return;
    this.thickness = thickness;
    const { bumps, clouds } = iceGrain();
    const isWhole = this.piece === WHOLE;
    const deep = 0.125 + thickness * 0.115;
    this.behind = isWhole ? iceBehind(thickness) : 0;
    const lower = isWhole ? (1 - thickness) * 0.22 : 0;
    const round = isWhole ? ROUND : SHARP;
    for (let column = 0; column < WIDTH; column++) {
      const x = column / PER_TILE - HALF_WIDTH;
      const top = this.piece.high - lower + brokenEdge(x, 60);
      for (let row = 0; row < HEIGHT; row++) {
        const z = row / PER_TILE;
        const foot = isWhole ? Math.max(0, 1 - z / 0.11) ** 2 : 0;
        const left = x - this.piece.from + brokenEdge(z, 70) * 0.6 + foot * 0.06;
        const right = this.piece.to - x + brokenEdge(z, 80) * 0.6 + foot * 0.06;
        const bottom = isWhole ? Infinity : z + brokenEdge(x, 90) * 0.6 - 0.04;
        const edge = Math.min(left, right, top - z, bottom);
        const spot = row * WIDTH + column;
        const cloud = grainAt(clouds, x * 0.9, z);
        if (edge <= 0) {
          this.half[spot] = Math.max(-0.2, edge);
          this.rime[spot] = top - z < 0.02 ? 1 : ON_THE_SIDES;
          continue;
        }
        const roundness = edge < round ? Math.sqrt(1 - (1 - edge / round) ** 2) : 1;
        const bump = (grainAt(bumps, x * 0.94, z) - 0.5) * 0.085;
        this.half[spot] = (deep + bump) * (0.12 + roundness * 0.88) + foot * 0.05;
        const grown = 0.045 + cloud * 0.16;
        /* Most of it lies on top. */
        const crust = Math.max(0, 1 - (top - z) / grown, (1 - edge / grown) * ON_THE_SIDES);
        this.rime[spot] = isWhole ? Math.min(1, crust * 1.5) * 0.92 + foot * 0.45 : crust * 0.3;
      }
    }
  }

  halfAt(x: number, z: number): number {
    return readAt(this.half, x, z);
  }

  rimeAt(x: number, z: number): number {
    return Math.min(1, readAt(this.rime, x, z));
  }
}

/* Big steps where it broke, and small ones on top of that. */
function brokenEdge(along: number, seed: number): number {
  const big = roll(along * 1.9 + 7, 0.5, seed);
  const steps = Math.floor(roll(along * 3.7 + 3, 0.5, seed + 1) * 4) / 4;
  const small = roll(along * 15 + 5, 0.5, seed + 2);
  return (big - 0.5) * 0.3 + (steps - 0.4) * 0.16 + (small - 0.5) * 0.045;
}

/* Between four spots. */
function readAt(picture: Float32Array, x: number, z: number): number {
  const column = (x + HALF_WIDTH) * PER_TILE;
  const row = z * PER_TILE;
  if (column < 0 || row < 0 || column >= WIDTH - 1 || row >= HEIGHT - 1) return -0.05;
  const left = column | 0;
  const low = row | 0;
  const shareX = column - left;
  const shareZ = row - low;
  const spot = low * WIDTH + left;
  const below = picture[spot] + (picture[spot + 1] - picture[spot]) * shareX;
  const above = picture[spot + WIDTH] + (picture[spot + WIDTH + 1] - picture[spot + WIDTH]) * shareX;
  return below + (above - below) * shareZ;
}

/* ---------- only a few of them ---------- */

const shapes = new Map<string, IceShape>();

/* Without a piece it's the whole thing. */
export function iceShape(thickness: number, piece?: IcePiece): IceShape {
  const id = piece ? `${piece.from} ${piece.to} ${piece.high}` : "whole";
  let shape = shapes.get(id);
  if (!shape) {
    shape = new IceShape(piece);
    shapes.set(id, shape);
  }
  shape.meltTo(thickness);
  return shape;
}
