/* Pictures of what is inside the ICE, one from each of its four sides: for every spot how deep somebody lies
   there, and what colour they are. Making them takes about a second, which is far too long for one frame, so it
   happens a few rows at a time while the player is still looking for the first fuse. iceWallView.ts looks at
   them through the ice. */

import type { FrozenShape, Stuff } from "./bodyParts";
import { everybodyInside, placeOnEye } from "./frozenPeople";
import type { Color } from "./screen";

/* The space of the ice, in tiles: x goes from -HALF to HALF, and z from the floor to HIGH. */
export const HALF = 1;
const HIGH = 1.6;
/* Nobody is there. */
export const NOBODY = -9;

export type IceSide = "front" | "back" | "left" | "right";

/* ---------- the four sides ---------- */

/* How somebody stands who looks at this side. across goes to the right, and depth comes towards them. */
interface Viewpoint {
  /* Where a spot is in the ice. */
  xOf: (across: number, depth: number) => number;
  yOf: (across: number, depth: number) => number;
  from: number;
  to: number;
  /* It starts looking here, and gives up there. */
  nearest: number;
  furthest: number;
  /* How big a spot is. Only the front is ever seen from very close. */
  spot: number;
  /* From here on hands and faces are pressed against the ice. */
  pressedFrom: number;
}

const COARSE = 0.006;

const VIEWPOINTS: Record<IceSide, Viewpoint> = {
  front: {
    xOf: (across) => across,
    yOf: (_, depth) => depth,
    from: -HALF,
    to: HALF,
    nearest: 0.27,
    furthest: -0.62,
    spot: 0.0036,
    pressedFrom: 0.192,
  },
  back: {
    xOf: (across) => -across,
    yOf: (_, depth) => -depth,
    from: -HALF,
    to: HALF,
    nearest: 1.03,
    furthest: 0.3,
    spot: COARSE,
    pressedFrom: 0.95,
  },
  right: {
    xOf: (_, depth) => depth,
    yOf: (across) => -across,
    from: -0.3,
    to: 1.05,
    nearest: 0.95,
    furthest: 0.1,
    spot: COARSE,
    pressedFrom: Infinity,
  },
  left: {
    xOf: (_, depth) => -depth,
    yOf: (across) => across,
    from: -1.05,
    to: 0.3,
    nearest: 0.95,
    furthest: 0.1,
    spot: COARSE,
    pressedFrom: Infinity,
  },
};

export interface IcePicture {
  /* How far towards the viewer the closest thing is, or NOBODY. */
  front: Float32Array;
  /* How far they go on behind that. */
  thick: Float32Array;
  /* For the spots with nobody: how far away the closest somebody is, in tiles. */
  away: Float32Array;
  /* Red, green and blue, with its own shadows already in it. */
  colors: Uint8Array;
  /* The eyes of the one in front: spot -> across and up on the eyeball. */
  eyes: Map<number, { across: number; up: number }>;
  from: number;
  spot: number;
  width: number;
  height: number;
}

export type IceMaps = Record<IceSide, IcePicture>;

/* The number of the spot in a picture, or -1. */
export function spotIn({ from, spot, width, height }: IcePicture, across: number, z: number): number {
  if (across < from || z < 0) return -1;
  const column = ((across - from) / spot) | 0;
  const row = (z / spot) | 0;
  return column >= width || row >= height ? -1 : row * width + column;
}

/* ---------- one spot ---------- */

const CLOSE_ENOUGH = 0.0009;
const MOST_STEPS = 60;
const PALE: Color = [190, 186, 180];
const SHINE: Record<Stuff, number> = { skin: 0.16, hair: 0.3, cloth: 0.05, trousers: 0.04, shoe: 0.3, thing: 0.1 };
const FEEL = 0.0016;

interface Found {
  depth: number;
  shape: FrozenShape;
}

/* The blood has gone to the lowest parts, in patches. */
function skinColor(color: Color, pressed: number, x: number, z: number): Color {
  const patches = Math.sin(x * 74 + Math.sin(z * 51) * 2.2) * Math.sin(z * 88 - x * 31);
  const dark = Math.max(0, patches) * 0.2 * (1 - pressed);
  return [
    (color[0] + (PALE[0] - color[0]) * pressed) * (1 - dark),
    (color[1] + (PALE[1] - color[1]) * pressed) * (1 - dark * 1.5),
    (color[2] + (PALE[2] - color[2]) * pressed) * (1 - dark * 0.9),
  ];
}

/* ---------- one picture, row by row ---------- */

class PictureMaker {
  readonly picture: IcePicture;
  private nextRow = 0;

  constructor(
    private readonly viewpoint: Viewpoint,
    private readonly shapes: FrozenShape[],
  ) {
    const { from, to, spot } = viewpoint;
    const width = Math.round((to - from) / spot);
    const height = Math.round(HIGH / spot);
    this.picture = {
      front: new Float32Array(width * height).fill(NOBODY),
      thick: new Float32Array(width * height),
      away: new Float32Array(width * height).fill(HALF),
      colors: new Uint8Array(width * height * 3),
      eyes: new Map(),
      from,
      spot,
      width,
      height,
    };
  }

  get isDone(): boolean {
    return this.nextRow >= this.picture.height;
  }

  makeNextRow() {
    const { from, spot, width } = this.picture;
    const row = this.nextRow++;
    const z = (row + 0.5) * spot;
    const inRow = this.shapes.filter(({ around }) => Math.abs(z - around.middle[2]) < around.radius);
    for (let column = 0; column < width; column++) {
      const across = from + (column + 0.5) * spot;
      const found = this.lookInto(inRow, across, z);
      if (found) this.fill(row * width + column, found, across, z);
    }
    if (!this.isDone) return;
    addShadows(this.picture);
    measureGaps(this.picture);
  }

  private distanceTo(shape: FrozenShape, across: number, depth: number, z: number): number {
    return shape.distance(this.viewpoint.xOf(across, depth), this.viewpoint.yOf(across, depth), z);
  }

  /* Straight in. */
  private lookInto(inRow: FrozenShape[], across: number, z: number): Found | null {
    const { xOf, yOf, nearest, furthest } = this.viewpoint;
    const isAlongX = xOf(across, 0) !== xOf(across, 1);
    const near = inRow.filter(({ around: { middle, radius } }) => {
      const beside = isAlongX ? yOf(across, 0) - middle[1] : xOf(across, 0) - middle[0];
      return beside ** 2 + (z - middle[2]) ** 2 < radius * radius;
    });
    if (near.length === 0) return null;
    let depth = nearest;
    for (let step = 0; step < MOST_STEPS && depth > furthest; step++) {
      let closest = Infinity;
      let shape = near[0];
      for (const candidate of near) {
        const distance = this.distanceTo(candidate, across, depth, z);
        if (distance >= closest) continue;
        closest = distance;
        shape = candidate;
      }
      if (closest < CLOSE_ENOUGH) return { depth, shape };
      /* Folds and soft corners make the distance a bit too long. */
      depth -= Math.max(0.0012, closest * 0.72);
    }
    return null;
  }

  private fill(at: number, { depth, shape }: Found, across: number, z: number) {
    const { xOf, yOf, pressedFrom } = this.viewpoint;
    const { front, thick, colors, eyes } = this.picture;
    front[at] = depth;
    thick[at] = shape.thick;
    const x = xOf(across, depth);
    const y = yOf(across, depth);
    const pressed = Math.max(0, Math.min(1, (depth - pressedFrom) / 0.012)) * 0.7;
    const ownColor = shape.colorAt?.(x, y, z) ?? shape.color;
    const color = shape.stuff === "skin" ? skinColor(ownColor, pressed, x, z) : ownColor;
    const light = this.lightOn(shape, across, depth, z);
    for (let part = 0; part < 3; part++) colors[at * 3 + part] = Math.max(0, Math.min(255, color[part] * light));
    const onEye = shape.stuff === "skin" ? placeOnEye(x, y, z) : null;
    if (onEye) eyes.set(at, onEye);
  }

  /* From the viewer, a bit from above. */
  private lightOn(shape: FrozenShape, across: number, depth: number, z: number): number {
    const here = this.distanceTo(shape, across, depth, z);
    const slopeAcross = this.distanceTo(shape, across + FEEL, depth, z) - here;
    const slopeDepth = this.distanceTo(shape, across, depth + FEEL, z) - here;
    const slopeZ = this.distanceTo(shape, across, depth, z + FEEL) - here;
    const length = Math.hypot(slopeAcross, slopeDepth, slopeZ) || 1;
    const facing = Math.max(0, slopeDepth / length);
    return 0.16 + facing * 0.72 + (slopeZ / length) * 0.2 + facing ** 18 * SHINE[shape.stuff];
  }
}

/* What lies behind something else gets less light. In spots. */
const FAR_AROUND = 9;
const AROUND: [number, number][] = [[5, 0], [-5, 0], [0, 5], [0, -5], [9, 9], [-9, 9], [9, -9], [-9, -9]];

function addShadows({ front, colors, width, height }: IcePicture) {
  for (let row = FAR_AROUND; row < height - FAR_AROUND; row++) {
    for (let column = FAR_AROUND; column < width - FAR_AROUND; column++) {
      const at = row * width + column;
      const depth = front[at];
      if (depth === NOBODY) continue;
      let covered = 0;
      for (const [right, up] of AROUND) {
        covered += Math.max(0, Math.min(0.06, front[at + right + up * width] - depth));
      }
      const light = 1 - Math.min(0.62, covered * 2.6);
      for (let part = 0; part < 3; part++) colors[at * 3 + part] *= light;
    }
  }
}

/* Once from the lower left, and once back again: every spot asks the four that have been measured already. */
function measureGaps({ front, away, width, height, spot }: IcePicture) {
  const last = width * height - 1;
  for (const way of [1, -1]) {
    for (let count = 0; count <= last; count++) {
      const at = way > 0 ? count : last - count;
      if (front[at] !== NOBODY) {
        away[at] = 0;
        continue;
      }
      const beside = away[at - way] ?? HALF;
      const under = away[at - way * width] ?? HALF;
      const corner = Math.min(away[at - way * (width + 1)] ?? HALF, away[at - way * (width - 1)] ?? HALF);
      away[at] = Math.min(away[at], beside + spot, under + spot, corner + spot * 1.4);
    }
  }
}

/* ---------- all four ---------- */

export class IceMapMaker {
  readonly maps: IceMaps;
  private readonly makers: PictureMaker[];

  constructor(hasPlayerInside: boolean) {
    const shapes = everybodyInside(hasPlayerInside);
    const make = (side: IceSide) => new PictureMaker(VIEWPOINTS[side], shapes);
    const [front, right, left, back] = [make("front"), make("right"), make("left"), make("back")];
    this.makers = [front, right, left, back];
    this.maps = { front: front.picture, right: right.picture, left: left.picture, back: back.picture };
  }

  get isDone(): boolean {
    return this.makers.every((maker) => maker.isDone);
  }

  finishFront() {
    const [front] = this.makers;
    while (!front.isDone) front.makeNextRow();
  }

  /* Works until this many milliseconds are over. */
  work(milliseconds: number) {
    const until = performance.now() + milliseconds;
    for (const maker of this.makers) {
      while (!maker.isDone && performance.now() < until) maker.makeNextRow();
    }
  }
}

/* ---------- only made once ---------- */

const makers = new Map<boolean, IceMapMaker>();

function makerOf(hasPlayerInside: boolean): IceMapMaker {
  let maker = makers.get(hasPlayerInside);
  if (!maker) {
    maker = new IceMapMaker(hasPlayerInside);
    makers.set(hasPlayerInside, maker);
  }
  return maker;
}

/* The ones that another thread has made. */
const finished = new Map<boolean, IceMaps>();

export const hasIceMaps = (hasPlayerInside: boolean): boolean => finished.has(hasPlayerInside);

export function keepIceMaps(hasPlayerInside: boolean, maps: IceMaps) {
  finished.set(hasPlayerInside, maps);
  makers.delete(hasPlayerInside);
}

/* All of it at once, for that thread. */
export function takeIceMaps(hasPlayerInside: boolean): IceMaps {
  const maker = new IceMapMaker(hasPlayerInside);
  maker.work(Infinity);
  return maker.maps;
}

/* Works on it until this moment, and returns true once it's done. */
export function makeIceMaps(hasPlayerInside: boolean, until: number): boolean {
  if (hasIceMaps(hasPlayerInside)) return true;
  const maker = makerOf(hasPlayerInside);
  maker.work(until - performance.now());
  if (!maker.isDone) return false;
  keepIceMaps(hasPlayerInside, maker.maps);
  return true;
}

/* If they aren't there yet, the front is finished now, however long that takes. On the other sides somebody may still
   be missing. */
export function iceMapsOf(hasPlayerInside: boolean): IceMaps {
  const known = finished.get(hasPlayerInside);
  if (known) return known;
  const maker = makerOf(hasPlayerInside);
  maker.finishFront();
  return maker.maps;
}
