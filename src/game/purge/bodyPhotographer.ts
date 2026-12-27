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
/* Nothing that has been measured is thinner than this. */
const THINNEST = 0.02;
/* Somebody can look past anything that is thinner than this. */
const THIN = 0.05;
const DUST: Color = [142, 138, 128];
/* How far away something else has to be, so that it doesn't take any light. */
const OPEN_WITHIN = [0.02, 0.055];

export class Photographer {
  readonly layers: BodyPicture["layers"];
  private nextRow = 0;
  private readonly near: BodyShape[] = [];
  private closest: BodyShape;
  private readonly sin: number;
  private readonly cos: number;

  constructor(
    private readonly shapes: BodyShape[],
    side: number,
    private readonly size: PictureSize,
  ) {
    const spots = size.columns * size.rows;
    const createLayer = (): Layer => ({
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
    const inRow = this.shapes.filter(({ around }) => Math.abs(z - around.middle[2]) < around.radius);
    if (inRow.length === 0) return;
    for (let column = 0; column < columns; column++) {
      this.takeSpot(row * columns + column, (column + 0.5) * SPOT - halfWide, z, inRow);
    }
  }

  /* Fills near with the shapes that this look could meet. Returns how far away the first one could begin. */
  private findNear(across: number, z: number, inRow: BodyShape[]): number {
    const { sin, cos, near } = this;
    near.length = 0;
    let begins = -this.size.halfWide;
    for (const shape of inRow) {
      const { middle, radius } = shape.around;
      const beside = middle[0] * cos - middle[1] * sin - across;
      const inBall = radius * radius - beside * beside - (z - middle[2]) ** 2;
      if (inBall <= 0) continue;
      near.push(shape);
      begins = Math.max(begins, middle[0] * sin + middle[1] * cos + Math.sqrt(inBall));
    }
    return begins;
  }

  private takeSpot(at: number, across: number, z: number, inRow: BodyShape[]) {
    const begins = Math.min(this.size.halfWide, this.findNear(across, z, inRow));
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
    const { sin, cos, near } = this;
    const least = this.closest.leastThick ?? THINNEST;
    let exit = depth - FEEL;
    for (let step = 0; step < MOST_STEPS && exit > -this.size.halfWide; step++) {
      const distance = this.closestTo(near, across * cos + exit * sin, -across * sin + exit * cos, z);
      if (distance > CLOSE_ENOUGH) break;
      exit -= Math.max(0.004, -distance);
    }
    this.layers[layer].thick[at] = Math.max(least, depth - exit);
    return exit;
  }

  /* Straight in, until it meets something. Returns how deep that was. */
  private lookIn(layer: 0 | 1, at: number, across: number, z: number, begins: number): number {
    const { sin, cos, near } = this;
    let depth = begins;
    for (let step = 0; step < MOST_STEPS && depth > -this.size.halfWide; step++) {
      const x = across * cos + depth * sin;
      const y = -across * sin + depth * cos;
      const distance = this.closestTo(near, x, y, z);
      if (distance < CLOSE_ENOUGH) {
        const shape = this.closest;
        this.develop(this.layers[layer], at, shape, x, y, z, depth);
        this.closest = shape;
        return depth;
      }
      /* Folds make the distance a bit too long. */
      depth -= Math.max(0.0018, distance * 0.8);
    }
    return EMPTY;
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
  private develop(layer: Layer, at: number, shape: BodyShape, x: number, y: number, z: number, depth: number) {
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
    const light = (0.16 + facing * 0.7 + Math.max(-0.12, slopeZ * 0.2)) * Math.max(0.25, open);
    const shine = facing ** 14 * shape.shine * open * 160;
    const [red, green, blue] = dusted(shape, slopeZ, x, y, z);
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

/* It lies on everything that looks up. */
function dusted({ color, colorAt, isDusty }: BodyShape, slopeZ: number, x: number, y: number, z: number): Color {
  const own = colorAt?.(x, y, z) ?? color;
  if (!isDusty) return own;
  const speck = (hashTile(Math.floor((x + y) * 260) + 4000, Math.floor((z - y) * 260) + 900) % 100) / 100;
  const share = Math.max(0, Math.min(0.6, (slopeZ - 0.3) * 0.95)) * (0.55 + speck * 0.7);
  return [0, 1, 2].map((part) => own[part] + (DUST[part] - own[part]) * share) as unknown as Color;
}

/* ---------- without everything around it ---------- */

/* Most of a picture is empty. This keeps the blocks with somebody in them, which is a third of it or less. */
export function cropped([first, second]: BodyPicture["layers"], size: PictureSize): BodyPicture {
  const { tops } = first;
  const { blocks, columns, rows, halfWide } = size;
  const filled = [...tops.keys()].filter((block) => tops[block] !== EMPTY);
  const acrossOf = filled.map((block) => block % blocks);
  const upOf = filled.map((block) => Math.floor(block / blocks));
  const left = Math.min(blocks, ...acrossOf) * BLOCK;
  const bottom = Math.min(Math.ceil(rows / BLOCK), ...upOf) * BLOCK;
  const wide = Math.max(0, Math.min(columns, (Math.max(-1, ...acrossOf) + 1) * BLOCK) - left);
  const high = Math.max(0, Math.min(rows, (Math.max(-1, ...upOf) + 1) * BLOCK) - bottom);
  const cut = (layer: Layer): Layer => {
    const front = new Float32Array(wide * high);
    const thick = new Float32Array(wide * high);
    const colors = new Uint8Array(wide * high * 3);
    const dyes = new Uint8Array(wide * high);
    for (let row = 0; row < high; row++) {
      const from = (row + bottom) * columns + left;
      const to = from + wide;
      front.set(layer.front.subarray(from, to), row * wide);
      thick.set(layer.thick.subarray(from, to), row * wide);
      dyes.set(layer.dyes.subarray(from, to), row * wide);
      colors.set(layer.colors.subarray(from * 3, to * 3), row * wide * 3);
    }
    return { front, thick, colors, dyes, tops, left, bottom, wide };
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
  let deepest = Infinity;
  front.forEach((depth, spot) => {
    if (depth !== EMPTY) deepest = Math.min(deepest, depth - Math.max(THINNEST, thick[spot]));
  });
  return deepest;
}
