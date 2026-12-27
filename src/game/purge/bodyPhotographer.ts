/* Takes one picture of a body from one side, a few rows at a time. See bodyPictures.ts. */

import {
  BLOCK,
  DYES,
  EMPTY,
  SIDES,
  SPOT,
  type BodyPicture,
  type BodyShape,
  type Extent,
  type Layer,
  type PictureSize,
} from "./bodyPictures";
import type { Color } from "./screen";
import { hashTile } from "./walls";

const CLOSE_ENOUGH = 0.002;
const MOST_STEPS = 150;
const FEEL = 0.0016;
/* Folds make a distance a bit too long, so a shape can be this much closer than its last distance says. */
const DOUBT = 1.3;
const CAREFUL = 0.8;
/* So many spots in both directions go the first part of the way together, and this is how far the outermost of them are
   from the middle, in tiles. */
const GROUP = 4;
const GROUP_REACH = (GROUP / 2) * SPOT * Math.SQRT2;
/* Nothing that has been measured is thinner than this. */
const THINNEST = 0.02;
/* Somebody can look past anything that is thinner than this. */
const THIN = 0.05;
const DUST: Color = [142, 138, 128];
/* How far away something else has to be, so that it doesn't take any light. */
const OPEN_WITHIN = [0.02, 0.055];

/* While the picture is being taken every spot has its place, also the empty ones. */
type FullLayer = Omit<Layer, "numbers">;

export class Photographer {
  readonly layers: readonly [FullLayer, FullLayer];
  private nextRow = 0;
  /* What this look could meet, how far away that was when it was last measured, and at which depth. */
  private readonly near: BodyShape[] = [];
  private readonly known: number[] = [];
  private readonly knownAt: number[] = [];
  private closest: BodyShape;
  /* How far every group of spots can go without meeting anybody. */
  private readonly free: Float32Array;
  private readonly sin: number;
  private readonly cos: number;

  constructor(
    private readonly shapes: BodyShape[],
    side: number,
    private readonly size: PictureSize,
  ) {
    const spots = size.columns * size.rows;
    const createLayer = (): FullLayer => ({
      front: new Float32Array(spots).fill(EMPTY),
      thick: new Float32Array(spots),
      colors: new Uint8Array(spots * 3),
      dyes: new Uint8Array(spots),
      tops: new Float32Array(size.blocks * Math.ceil(size.rows / BLOCK)).fill(EMPTY),
      left: 0,
      bottom: 0,
      wide: size.columns,
    });
    this.layers = [createLayer(), createLayer()];
    this.closest = shapes[0];
    this.free = new Float32Array(Math.ceil(size.columns / GROUP));
    const angle = (side / SIDES) * Math.PI * 2;
    this.sin = Math.sin(angle);
    this.cos = Math.cos(angle);
  }

  get isDone(): boolean {
    return this.nextRow >= this.size.rows;
  }

  takeNextRow() {
    const { columns, halfWide } = this.size;
    const row = this.nextRow++;
    const z = (row + 0.5) * SPOT;
    if (row % GROUP === 0) this.goAhead((row + GROUP / 2) * SPOT);
    const inRow = this.shapes.filter(({ around }) => Math.abs(z - around.middle[2]) < around.radius);
    if (inRow.length === 0) return;
    for (let column = 0; column < columns; column++) {
      this.takeSpot(row * columns + column, (column + 0.5) * SPOT - halfWide, z, inRow);
    }
  }

  /* One look for each group, as far as there's nothing next to it either. */
  private goAhead(z: number) {
    const { free, shapes, sin, cos } = this;
    const { halfWide } = this.size;
    for (let group = 0; group < free.length; group++) {
      const across = (group + 0.5) * GROUP * SPOT - halfWide;
      let depth = Math.min(halfWide, this.findNear(across, z, shapes, GROUP_REACH));
      for (let step = 0; step < MOST_STEPS && depth > -halfWide; step++) {
        const distance = this.closestOnTheWay(across * cos + depth * sin, -across * sin + depth * cos, z, depth);
        const isFree = distance * CAREFUL - GROUP_REACH;
        if (isFree < SPOT / 4) break;
        depth -= isFree;
      }
      free[group] = depth;
    }
  }

  /* Fills near with the shapes that this look could meet, or one that reaches this far to all sides. Returns how far away
     the first one could begin. */
  private findNear(across: number, z: number, inRow: BodyShape[], reach = 0): number {
    const { sin, cos, near } = this;
    near.length = 0;
    let begins = -this.size.halfWide;
    for (const shape of inRow) {
      const { middle } = shape.around;
      const radius = shape.around.radius + reach;
      const beside = middle[0] * cos - middle[1] * sin - across;
      const inBall = radius * radius - beside * beside - (z - middle[2]) ** 2;
      if (inBall <= 0) continue;
      this.known[near.length] = -Infinity;
      near.push(shape);
      begins = Math.max(begins, middle[0] * sin + middle[1] * cos + Math.sqrt(inBall));
    }
    return begins;
  }

  private takeSpot(at: number, across: number, z: number, inRow: BodyShape[]) {
    const isFree = this.free[Math.floor((at % this.size.columns) / GROUP)];
    if (isFree <= -this.size.halfWide) return;
    const begins = Math.min(isFree, this.findNear(across, z, inRow));
    if (this.near.length === 0) return;
    const depth = this.lookIn(0, at, across, z, begins);
    if (depth === EMPTY) return;
    if (this.size.showsBehind) {
      const exit = this.measure(0, at, across, z, depth);
      const next = this.lookIn(1, at, across, z, exit);
      if (next !== EMPTY) this.measure(1, at, across, z, next);
      return;
    }
    if (this.closest.thick > THIN) return;
    const solid = inRow.filter(({ thick }) => thick > THIN);
    this.findNear(across, z, solid);
    if (this.near.length > 0) this.lookIn(1, at, across, z, depth - this.closest.thick);
  }

  /* On through whatever was found there, and out at the back. Returns where that is, and remembers how thick it
     was. */
  private measure(layer: 0 | 1, at: number, across: number, z: number, depth: number): number {
    const { sin, cos } = this;
    const least = this.closest.leastThick ?? THINNEST;
    let exit = depth - FEEL;
    for (let step = 0; step < MOST_STEPS && exit > -this.size.halfWide; step++) {
      const distance = this.closestOnTheWay(across * cos + exit * sin, -across * sin + exit * cos, z, exit);
      if (distance > CLOSE_ENOUGH) break;
      exit -= Math.max(0.004, -distance);
    }
    this.layers[layer].thick[at] = Math.max(least, depth - exit);
    return exit;
  }

  /* Straight in, until it meets something. Returns how deep that was. */
  private lookIn(layer: 0 | 1, at: number, across: number, z: number, begins: number): number {
    const { sin, cos } = this;
    let depth = begins;
    for (let step = 0; step < MOST_STEPS && depth > -this.size.halfWide; step++) {
      const x = across * cos + depth * sin;
      const y = -across * sin + depth * cos;
      const distance = this.closestOnTheWay(x, y, z, depth);
      if (distance < CLOSE_ENOUGH) {
        const shape = this.closest;
        this.develop(this.layers[layer], at, shape, x, y, z, depth);
        this.closest = shape;
        return depth;
      }
      depth -= Math.max(0.0018, distance * CAREFUL);
    }
    return EMPTY;
  }

  /* The same as closestTo, for a look that goes straight on. Whoever was far away a moment ago can't be here already, so
     nearly always only one or two of them have to be measured. */
  private closestOnTheWay(x: number, y: number, z: number, depth: number): number {
    const { near, known, knownAt } = this;
    let closest = Infinity;
    for (let index = 0; index < near.length; index++) {
      if (known[index] - (knownAt[index] - depth) * DOUBT >= closest) continue;
      const shape = near[index];
      const distance = distanceTo(shape, x, y, z);
      known[index] = distance;
      knownAt[index] = depth;
      if (distance >= closest) continue;
      closest = distance;
      this.closest = shape;
    }
    return closest;
  }

  /* How far away the closest shape is. Remembers which one that was. */
  private closestTo(shapes: BodyShape[], x: number, y: number, z: number): number {
    let closest = Infinity;
    for (const shape of shapes) {
      const [middleX, middleY, middleZ] = shape.around.middle;
      const toBall = Math.sqrt((x - middleX) ** 2 + (y - middleY) ** 2 + (z - middleZ) ** 2) - shape.around.radius;
      if (toBall >= closest) continue;
      /* From outside of its ball nobody has to know it exactly. */
      const distance = toBall > shape.around.radius * 0.3 ? toBall : shape.distance(x, y, z);
      if (distance >= closest) continue;
      closest = distance;
      this.closest = shape;
    }
    return closest;
  }

  /* The light comes from whoever looks at it, and a bit from above. */
  private develop(layer: FullLayer, at: number, shape: BodyShape, x: number, y: number, z: number, depth: number) {
    const { sin, cos, near } = this;
    const here = shape.distance(x, y, z);
    let slopeX = shape.distance(x + FEEL, y, z) - here;
    let slopeY = shape.distance(x, y + FEEL, z) - here;
    let slopeZ = shape.distance(x, y, z + FEEL) - here;
    const length = Math.sqrt(slopeX * slopeX + slopeY * slopeY + slopeZ * slopeZ) || 1;
    slopeX /= length;
    slopeY /= length;
    slopeZ /= length;
    const facing = Math.max(0, slopeX * sin + slopeY * cos);
    let open = 1;
    for (const away of OPEN_WITHIN) {
      const distance = this.closestTo(near, x + slopeX * away, y + slopeY * away, z + slopeZ * away);
      open -= (Math.max(0, away - distance) * 0.36) / away;
    }
    const lit = (0.16 + facing * 0.7 + Math.max(-0.12, slopeZ * 0.2)) * Math.max(0.25, open);
    const light = shape.edge ? 1 : lit;
    const shine = facing ** 14 * shape.shine * open * 160;
    const own = dusted(shape, slopeZ, x, y, z);
    const [red, green, blue] = shape.edge ? onlyEdges(own, shape, facing) : own;
    layer.front[at] = depth;
    const { columns, blocks } = this.size;
    const block = Math.floor(at / columns / BLOCK) * blocks + Math.floor((at % columns) / BLOCK);
    layer.tops[block] = Math.max(layer.tops[block], depth);
    layer.thick[at] = shape.thick;
    layer.dyes[at] = DYES.indexOf(shape.dyeAt ? shape.dyeAt(x, y, z) : shape.dye);
    layer.colors[at * 3] = Math.min(255, red * light + shine);
    layer.colors[at * 3 + 1] = Math.min(255, green * light + shine);
    layer.colors[at * 3 + 2] = Math.min(255, blue * light + shine);
  }
}

/* From outside of its ball nobody has to know it exactly. */
function distanceTo({ around, distance }: BodyShape, x: number, y: number, z: number): number {
  const [middleX, middleY, middleZ] = around.middle;
  const toBall = Math.sqrt((x - middleX) ** 2 + (y - middleY) ** 2 + (z - middleZ) ** 2) - around.radius;
  return toBall > around.radius * 0.3 ? toBall : distance(x, y, z);
}

/* Something wet in the dark: it can only be seen where it curves away. Where its own colour is darker, there's
   less to be seen of that too. */
function onlyEdges(own: Color, { color, edge = 0 }: BodyShape, facing: number): Color {
  const rim = (1 - facing) ** 3.2 * edge * (own[0] / color[0]);
  return [own[0] * 0.4 + rim * 0.78, own[1] * 0.4 + rim * 0.88, own[2] * 0.4 + rim];
}

/* It lies on everything that looks up. */
function dusted({ color, colorAt, isDusty }: BodyShape, slopeZ: number, x: number, y: number, z: number): Color {
  const own = colorAt?.(x, y, z) ?? color;
  if (!isDusty) return own;
  const speck = (hashTile(Math.floor((x + y) * 260) + 4000, Math.floor((z - y) * 260) + 900) % 100) / 100;
  const share = Math.max(0, Math.min(0.6, (slopeZ - 0.3) * 0.95)) * (0.55 + speck * 0.7);
  return [0, 1, 2].map((part) => own[part] + (DUST[part] - own[part]) * share) as unknown as Color;
}

/* ---------- without everything around it ---------- */

/* Most of a picture is empty. This keeps the blocks with somebody in them, and in those only the spots where somebody
   is. */
export function cropped([first, second]: Photographer["layers"], size: PictureSize): BodyPicture {
  const { tops } = first;
  const { blocks, columns, rows, halfWide } = size;
  const filled = [...tops.keys()].filter((block) => tops[block] !== EMPTY);
  const acrossOf = filled.map((block) => block % blocks);
  const upOf = filled.map((block) => Math.floor(block / blocks));
  const left = Math.min(blocks, ...acrossOf) * BLOCK;
  const bottom = Math.min(Math.ceil(rows / BLOCK), ...upOf) * BLOCK;
  const wide = Math.max(0, Math.min(columns, (Math.max(-1, ...acrossOf) + 1) * BLOCK) - left);
  const high = Math.max(0, Math.min(rows, (Math.max(-1, ...upOf) + 1) * BLOCK) - bottom);
  const cut = (layer: FullLayer): Layer => {
    const numbers = new Uint16Array(wide * high);
    const places: number[] = [];
    for (let spot = 0; spot < numbers.length; spot++) {
      const place = (Math.floor(spot / wide) + bottom) * columns + left + (spot % wide);
      if (layer.front[place] === EMPTY) continue;
      places.push(place);
      numbers[spot] = places.length;
    }
    return {
      numbers,
      front: Float32Array.from(places, (place) => layer.front[place]),
      thick: Float32Array.from(places, (place) => layer.thick[place]),
      colors: Uint8Array.from({ length: places.length * 3 }, (_, part) => {
        return layer.colors[places[Math.floor(part / 3)] * 3 + (part % 3)];
      }),
      dyes: Uint8Array.from(places, (place) => layer.dyes[place]),
      tops,
      left,
      bottom,
      wide,
    };
  };
  const layers = [cut(first), cut(second)] as const;
  const extent: Extent = {
    left: left * SPOT - halfWide,
    right: (left + wide) * SPOT - halfWide,
    bottom: bottom * SPOT,
    top: (bottom + high) * SPOT,
    far: Math.min(deepestOf(layers[0]), deepestOf(layers[1])),
    near: Math.max(-halfWide, ...tops),
  };
  return { layers, extent };
}

function deepestOf({ front, thick }: Layer): number {
  return front.reduce((deepest, depth, number) => {
    return Math.min(deepest, depth - Math.max(THINNEST, thick[number]));
  }, Infinity);
}
