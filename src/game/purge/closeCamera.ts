/* Takes one picture for a film (film.ts), a row at a time: soft shapes, seen from very close, with the light of a
   flashlight that is held next to the eyes, or was. */

import { UNDYED } from "./bodyPictureView";
import type { BodyShape, Dye } from "./bodyPictures";
import { HALF_VIEW } from "./camera";
import type { Vector } from "./model";
import { CELL_HEIGHT, CELL_WIDTH, COLUMNS, ROWS, type Color } from "./screen";
import { cloudAt } from "./dirt";

/* Nothing of it is there. Everything else has at least a bit of light from below. */
export const NOTHING_THERE = 0;
/* For a small lamp: glowAt says so, and then nothing else falls on it. */
export const ONLY_ITS_OWN_LIGHT = -1;
const LEAST_GLOW = 1;

/* Where the eyes are, seen from whoever is in the picture: in front of them, and above the ground. The tilt is in
   radians, down is negative. */
export interface EyePlace {
  ahead: number;
  height: number;
  tilt: number;
}

export interface CloseUp {
  shapes: BodyShape[];
  /* What the eyes look at. */
  middle: Vector;
  dyes: Partial<Record<Exclude<Dye, null>, Color>>;
  /* From 0 to 255 for something that shines by itself, or null for what doesn't. */
  glowAt: (shape: BodyShape, dye: Dye, own: Color, place: Vector) => number | null;
  /* How deep down a throat a spot is, in tiles. 0 for everything that isn't in there. */
  depthAt: (shape: BodyShape, x: number, y: number, z: number) => number;
}

const FURTHEST = 2;
const MOST_STEPS = 90;
/* Folds make a distance a bit too long, so nobody goes all the way. */
const CAREFUL = 0.8;
/* A shape can be this much closer than its last distance says. */
const DOUBT = 1.25;
const FEEL = 0.0011;
const OPEN_WITHIN = [0.014, 0.05];
/* From the eyes to the flashlight, as long as there's room for that. It lies further down, and to the right. */
const LAMP: Vector = [0.13, 0.03, -0.1];
const ROOM_FOR_LAMP = 0.34;
/* In this distance half of the light is left. */
const HALF_LIGHT_AT = 0.36;
/* This deep down its throat there's none at all, in tiles. */
const DARK_AT = 0.17;
/* Pores and scratches, too small for the shapes. */
const PORES = { size: 300, depth: 0.0011 };

/* Blocks of the screen that go the first part of the way together. */
const BLOCK_WIDTH = 6;
const BLOCK_HEIGHT = 4;
const ROWS_PER_TILE = (COLUMNS * CELL_WIDTH) / (2 * HALF_VIEW) / CELL_HEIGHT;
/* How far the corner of a block is from its middle, one tile away. */
const BLOCK_SPREADS = Math.hypot(
  (BLOCK_WIDTH / COLUMNS) * HALF_VIEW,
  BLOCK_HEIGHT / 2 / ROWS_PER_TILE,
);

export class CloseCamera {
  readonly cells = new Uint32Array(COLUMNS * ROWS);
  private nextRow = 0;
  /* What this look could meet, and how far away that was when somebody last measured it, and where. */
  private readonly near: BodyShape[] = [];
  private readonly known: number[] = [];
  private readonly knownAt: number[] = [];
  private closest: BodyShape;
  private readonly begins = new Float32Array(Math.ceil(COLUMNS / BLOCK_WIDTH));
  private readonly sin: number;
  private readonly cos: number;
  private readonly lamp: Vector;

  constructor(
    private readonly closeUp: CloseUp,
    private readonly eyes: EyePlace,
  ) {
    this.closest = closeUp.shapes[0];
    this.sin = Math.sin(eyes.tilt);
    this.cos = Math.cos(eyes.tilt);
    const [, middleY, middleZ] = closeUp.middle;
    const toMiddle = Math.hypot(eyes.ahead - middleY, eyes.height - middleZ);
    const room = Math.max(0.12, Math.min(1, toMiddle / ROOM_FOR_LAMP));
    this.lamp = [LAMP[0] * room, eyes.ahead + LAMP[1] * room, eyes.height + LAMP[2] * room];
  }

  get isDone(): boolean {
    return this.nextRow >= ROWS;
  }

  takeNextRow() {
    const row = this.nextRow++;
    if (row % BLOCK_HEIGHT === 0) this.goAhead(row);
    for (let column = 0; column < COLUMNS; column++) {
      const look = this.lookThrough(column + 0.5, row + 0.5);
      this.cells[row * COLUMNS + column] = this.lookAt(look, this.begins[Math.floor(column / BLOCK_WIDTH)]);
    }
  }

  private lookThrough(column: number, row: number): Vector {
    const side = ((2 * column) / COLUMNS - 1) * HALF_VIEW;
    const up = (ROWS / 2 - row) / ROWS_PER_TILE;
    const length = Math.sqrt(1 + side * side + up * up);
    return [side / length, (-this.cos + up * this.sin) / length, (this.sin + up * this.cos) / length];
  }

  /* One look for a whole block, as far as there's nothing next to it either. */
  private goAhead(row: number) {
    for (let block = 0; block < this.begins.length; block++) {
      const look = this.lookThrough((block + 0.5) * BLOCK_WIDTH, row + BLOCK_HEIGHT / 2);
      let far = this.findNear(look, BLOCK_SPREADS);
      for (let step = 0; step < MOST_STEPS && far < FURTHEST; step++) {
        const free = this.closestTo(look, far) * CAREFUL - far * BLOCK_SPREADS;
        if (free < 0.002) break;
        far += free;
      }
      this.begins[block] = far;
    }
  }

  private lookAt(look: Vector, begins: number): number {
    if (begins >= FURTHEST) return NOTHING_THERE;
    let far = Math.max(begins, this.findNear(look, 0));
    if (this.near.length === 0) return NOTHING_THERE;
    for (let step = 0; step < MOST_STEPS && far < FURTHEST; step++) {
      const distance = this.closestTo(look, far);
      if (distance < 0.0005 + far * 0.0016) return this.develop(this.closest, look, far);
      far += Math.max(0.0008, distance * CAREFUL);
    }
    return NOTHING_THERE;
  }

  /* Fills near, and returns how far away the first of them begins. spreads is for a look that gets wider. */
  private findNear(look: Vector, spreads: number): number {
    const { ahead, height } = this.eyes;
    this.near.length = 0;
    let begins = FURTHEST;
    for (const shape of this.closeUp.shapes) {
      const [toX, middleY, middleZ] = shape.around.middle;
      const toY = middleY - ahead;
      const toZ = middleZ - height;
      const along = toX * look[0] + toY * look[1] + toZ * look[2];
      const squared = toX * toX + toY * toY + toZ * toZ;
      const radius = shape.around.radius + spreads * Math.max(0, along);
      const inBall = radius * radius - (squared - along * along);
      if (inBall <= 0 || along + Math.sqrt(inBall) <= 0) continue;
      this.known[this.near.length] = 0;
      this.knownAt[this.near.length] = 0;
      this.near.push(shape);
      begins = Math.min(begins, Math.max(0, along - Math.sqrt(inBall)));
    }
    return begins;
  }

  private closestTo(look: Vector, far: number): number {
    const { near, known, knownAt } = this;
    const x = look[0] * far;
    const y = this.eyes.ahead + look[1] * far;
    const z = this.eyes.height + look[2] * far;
    let closest = Infinity;
    for (let index = 0; index < near.length; index++) {
      /* Whoever was far away a moment ago can't be here already. */
      if (known[index] - (far - knownAt[index]) * DOUBT >= closest) continue;
      const shape = near[index];
      const [middleX, middleY, middleZ] = shape.around.middle;
      const toBall = Math.sqrt((x - middleX) ** 2 + (y - middleY) ** 2 + (z - middleZ) ** 2) - shape.around.radius;
      const distance = toBall > shape.around.radius * 0.3 ? toBall : shape.distance(x, y, z);
      known[index] = distance;
      knownAt[index] = far;
      if (distance >= closest) continue;
      closest = distance;
      this.closest = shape;
    }
    return closest;
  }

  /* How much of the light gets into this corner, from 0 to 1. */
  private opennessOf(place: Vector, slope: Vector, far: number): number {
    const { near, known, knownAt } = this;
    let open = 1;
    for (const away of OPEN_WITHIN) {
      let distance = away;
      for (let index = 0; index < near.length; index++) {
        const least = known[index] - (Math.abs(far - knownAt[index]) + away) * DOUBT;
        if (least >= distance) continue;
        const [x, y, z] = [place[0] + slope[0] * away, place[1] + slope[1] * away, place[2] + slope[2] * away];
        distance = Math.min(distance, near[index].distance(x, y, z));
      }
      open -= ((away - Math.max(0, distance)) * 0.44) / away;
    }
    return open;
  }

  private develop(shape: BodyShape, look: Vector, far: number): number {
    const x = look[0] * far;
    const y = this.eyes.ahead + look[1] * far;
    const z = this.eyes.height + look[2] * far;
    const dye = shape.dyeAt ? shape.dyeAt(x, y, z) : shape.dye;
    const own = this.colorOf(shape, dye, x, y, z);
    const glow = this.closeUp.glowAt(shape, dye, own, [x, y, z]);
    if (glow === ONLY_ITS_OWN_LIGHT) return packed(own, LEAST_GLOW);
    /* Closer up there's more to be seen of them. */
    const pores = PORES.depth * Math.min(1, 0.16 / (far + 0.06));
    const feel = (atX: number, atY: number, atZ: number) => {
      const { size } = PORES;
      return shape.distance(atX, atY, atZ) + cloudAt(atX * size, atY * size, atZ * size) * pores;
    };
    const here = feel(x, y, z);
    const slope: Vector = [feel(x + FEEL, y, z) - here, feel(x, y + FEEL, z) - here, feel(x, y, z + FEEL) - here];
    const steepness = Math.hypot(...slope) || 1;
    const [slopeX, slopeY, slopeZ] = slope;
    const straight: Vector = [slopeX / steepness, slopeY / steepness, slopeZ / steepness];

    const toLamp: Vector = [this.lamp[0] - x, this.lamp[1] - y, this.lamp[2] - z];
    const lampFar = Math.hypot(...toLamp) || 1;
    const towards = (direction: Vector) => {
      const along = direction[0] * toLamp[0] + direction[1] * toLamp[1] + direction[2] * toLamp[2];
      return Math.max(0, along / lampFar);
    };
    const facing = towards(straight);
    const open = this.opennessOf([x, y, z], straight, far);
    const depth = this.closeUp.depthAt(shape, x, y, z);
    const down = Math.min(1, depth / DARK_AT);
    const strength = 1 / (1 + (lampFar / HALF_LIGHT_AT) ** 2);
    const light = (0.1 + facing * 1.25) * Math.max(0.12, open) * strength * (1 - down * 0.95);

    /* Wet things and steel throw the light right back. */
    const mirrored = -2 * (look[0] * straight[0] + look[1] * straight[1] + look[2] * straight[2]);
    const back: Vector = [
      look[0] + straight[0] * mirrored,
      look[1] + straight[1] * mirrored,
      look[2] + straight[2] * mirrored,
    ];
    const isWet = depth > 0;
    const shine = towards(back) ** 22 * (isWet ? 0.7 : shape.shine) * strength * open * (1 - down) * 190;

    const color: Color = [own[0] * light + shine, own[1] * light + shine, own[2] * light + shine];
    const fromBelow = LEAST_GLOW + Math.round(down * Math.max(0.12, facing) * 254);
    return packed(color, glow ?? fromBelow);
  }

  private colorOf(shape: BodyShape, dye: Dye, x: number, y: number, z: number): Color {
    const own = shape.colorAt?.(x, y, z) ?? shape.color;
    const dyed = dye && this.closeUp.dyes[dye];
    if (!dyed) return own;
    return [(own[0] * dyed[0]) / UNDYED, (own[1] * dyed[1]) / UNDYED, (own[2] * dyed[2]) / UNDYED];
  }
}

/* How a cell of the film is stored. */
function packed([red, green, blue]: Color, glow: number): number {
  const whole = (value: number) => Math.max(0, Math.min(255, Math.round(value)));
  return ((whole(glow) << 24) | (whole(blue) << 16) | (whole(green) << 8) | whole(red)) >>> 0;
}
