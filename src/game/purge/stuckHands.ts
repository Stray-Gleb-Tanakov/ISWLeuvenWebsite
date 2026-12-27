/* The player's own hands, flat on the ICE, for as long as they are stuck to it. The skin turns white from the fingers
   down. Nobody can move in that moment, so it's one picture that is made once, like those in iceMaps.ts. */

import { between, crumpled, darker, handShape, minus, normalize, WARM_SKIN, type ColorAt } from "./bodyParts";
import { blendShapes, inPosture, intoPosture, limb, withinBall, type Distance } from "./bodyShapes";
import { CANVAS } from "./frozenPeople";
import { roll } from "./iceGrain";
import type { Vector } from "./model";
import { COLUMNS, ROWS, type Color, type Screen } from "./screen";
import { hashTile } from "./walls";

/* As seen by somebody who looks straight ahead: x to the right, y ahead, z up. The eyes are at 0. */
interface OwnArm {
  hand: Vector;
  lean: number;
  thumbSide: 1 | -1;
  elbow: Vector;
}

const ARMS: OwnArm[] = [
  { hand: [-0.215, 0.42, -0.17], lean: 0.2, thumbSide: 1, elbow: [-0.3, 0.13, -0.42] },
  { hand: [0.235, 0.42, -0.085], lean: -0.14, thumbSide: -1, elbow: [0.32, 0.13, -0.38] },
];
const HAND_SIZE = 0.95;

/* The same view as in camera.ts, without anything that moves. */
const HALF_VIEW = 0.95;
const ROWS_PER_TILE = 98.7;

const RIME: Color = [206, 216, 222];
const BLUE: Color = [134, 128, 150];
const NOTHING = -1;
const FURTHEST = 0.62;
const FEEL = 0.0015;

interface OwnShape {
  colorAt: ColorAt;
  distance: Distance;
  /* Null for sleeves. */
  arm: OwnArm | null;
}

const LEATHER: Color = [74, 54, 40];
const METAL: Color = [168, 166, 158];
const THREAD: Color = [104, 96, 82];
const DIRT: Color = [96, 84, 68];

/* Red knuckles, and nails. */
function handColor({ hand, lean, thumbSide }: OwnArm): ColorAt {
  const into = intoPosture({ at: hand, roll: lean, size: HAND_SIZE });
  return (worldX, worldY, worldZ) => {
    const { x, z } = into(worldX, worldY, worldZ);
    const finger = Math.round((x * thumbSide * -1) / 0.0125 + 1.5);
    const tip = 0.0445 + ([0.034, 0.041, 0.038, 0.029][finger] ?? 0) * 1.02;
    const isNail = z > tip - 0.0075 && z < tip + 0.001 && z > 0.06;
    if (isNail) return [196, 172, 160];
    const toMiddle = Math.abs(x + thumbSide * (finger - 1.5) * 0.0118);
    const isKnuckle = Math.hypot(toMiddle, z - 0.043) < 0.0042 || Math.hypot(toMiddle, z - tip + 0.019) < 0.003;
    return isKnuckle && Math.abs(x) < 0.024 ? [176, 142, 134] : WARM_SKIN;
  };
}

/* Where things are on a sleeve, in tiles back from the wrist. */
const HEM = 0.011;
const STITCHES = 0.016;
const STRAP = { from: 0.046, to: 0.068 };

/* Work clothes from the second floor: canvas, stitched at the hem, with a strap around it that can be pulled
   tight. */
function sleeveColor({ hand, elbow, thumbSide }: OwnArm): ColorAt {
  const back = normalize(minus(elbow, hand));
  return (x, y, z) => {
    const offset = minus([x, y, z], hand);
    const along = offset[0] * back[0] + offset[1] * back[1] + offset[2] * back[2];
    const beside = offset[0] - back[0] * along;
    const above = offset[2] - back[2] * along;
    const weave = (hashTile(Math.floor(x * 520) + 700, Math.floor((z + y) * 520) + 300) % 100) / 100;
    if (along < HEM) return darker(CANVAS, 0.7 + weave * 0.1);
    const isStitch = Math.abs(along - STITCHES) < 0.0016 && Math.sin(beside * 1500) > -0.2;
    if (isStitch) return THREAD;
    if (along > STRAP.from && along < STRAP.to) {
      const inStrap = (along - STRAP.from) / (STRAP.to - STRAP.from);
      const toBuckle = Math.abs(beside + thumbSide * 0.006);
      const isFrame = toBuckle < 0.013 && (toBuckle > 0.0095 || inStrap < 0.14 || inStrap > 0.86);
      const isPin = toBuckle < 0.0095 && Math.abs(inStrap - 0.5) < 0.09;
      if (isFrame || isPin) return METAL;
      return darker(LEATHER, inStrap < 0.12 || inStrap > 0.88 ? 0.6 : 0.95 + weave * 0.15);
    }
    /* The long seam on the outside. */
    const isSeam = Math.abs(above - 0.012) < 0.0012 && thumbSide * beside < 0;
    if (isSeam) return THREAD;
    const stain = Math.sin(x * 61 + Math.sin(z * 47) * 2) * Math.sin(z * 73 + y * 29);
    const share = Math.max(0, stain - 0.35) * 0.8;
    const worn = 0.88 + weave * 0.18;
    return [0, 1, 2].map((part) => CANVAS[part] * worn * (1 - share) + DIRT[part] * share) as unknown as Color;
  };
}

/* Wider where the strap isn't, so that the cloth bulges on both sides of it. */
function sleeveShape({ hand, elbow }: OwnArm, seed: number): Distance {
  const back = normalize(minus(elbow, hand));
  const start: Vector = [hand[0], hand[1] - 0.012, hand[2] - 0.008];
  const cloth = crumpled(limb(start, elbow, 0.0305, 0.045), 0.009, seed);
  return (x, y, z) => {
    const along = (x - hand[0]) * back[0] + (y - hand[1]) * back[1] + (z - hand[2]) * back[2];
    const fromStrap = Math.abs(along - (STRAP.from + STRAP.to) / 2) / 0.02;
    const pinch = fromStrap < 1.6 ? (1 - fromStrap / 1.6) * 0.006 : 0;
    /* It ends at the wrist. */
    return Math.max(cloth(x, y, z) + pinch, -along - 0.004);
  };
}

const shapes: OwnShape[] = ARMS.flatMap((arm, index): OwnShape[] => {
  const { hand, lean, thumbSide, elbow } = arm;
  const skin = inPosture({ at: hand, roll: lean, size: HAND_SIZE }, handShape(thumbSide, 0.05));
  const wrist = limb([hand[0], hand[1] - 0.004, hand[2] + 0.004], between(hand, elbow, 0.12), 0.0165, 0.02);
  const bareHand: Distance = (x, y, z) => blendShapes(skin(x, y, z), wrist(x, y, z), 0.012);
  const middle = between(hand, elbow, 0.5);
  return [
    { colorAt: handColor(arm), distance: withinBall(hand, 0.13, bareHand), arm },
    { colorAt: sleeveColor(arm), distance: withinBall(middle, 0.29, sleeveShape(arm, 2 + index * 5)), arm: null },
  ];
});

/* ---------- the picture ---------- */

export interface Hands {
  colors: Uint8Array;
  /* How frozen the player has to be before it's white there, or NOTHING where there is no hand. */
  whiteFrom: Float32Array;
}

class HandsMaker implements Hands {
  readonly colors = new Uint8Array(COLUMNS * ROWS * 3);
  readonly whiteFrom = new Float32Array(COLUMNS * ROWS).fill(NOTHING);
  private nextRow = 0;

  get isDone(): boolean {
    return this.nextRow >= ROWS;
  }

  workUntil(until: number) {
    while (!this.isDone && performance.now() < until) this.makeRow(this.nextRow++);
  }

  private makeRow(row: number) {
    const slope = (ROWS / 2 - row - 0.5) / ROWS_PER_TILE;
    for (let column = 0; column < COLUMNS; column++) {
      const side = ((2 * (column + 0.5)) / COLUMNS - 1) * HALF_VIEW;
      let depth = 0.12;
      while (depth < FURTHEST) {
        const [x, z] = [side * depth, slope * depth];
        const [first, ...others] = shapes;
        let closest = first;
        let distance = first.distance(x, depth, z);
        for (const shape of others) {
          const other = shape.distance(x, depth, z);
          if (other >= distance) continue;
          distance = other;
          closest = shape;
        }
        if (distance < 0.0008) {
          this.fill(row * COLUMNS + column, closest, [x, depth, z], distance);
          break;
        }
        depth += Math.max(0.0012, distance * 0.62);
      }
    }
  }

  private fill(cell: number, { colorAt, distance, arm }: OwnShape, [x, y, z]: Vector, here: number) {
    const color = colorAt(x, y, z);
    const slopeX = distance(x + FEEL, y, z) - here;
    const slopeY = distance(x, y + FEEL, z) - here;
    const slopeZ = distance(x, y, z + FEEL) - here;
    const length = Math.hypot(slopeX, slopeY, slopeZ) || 1;
    const light = 0.2 + Math.max(0, -slopeY / length) * 0.62 + (slopeZ / length) * 0.24;
    for (let part = 0; part < 3; part++) this.colors[cell * 3 + part] = Math.max(0, color[part] * light);
    const patch = roll(x * 90, z * 90, 12) * 0.4;
    const fromTips = arm ? 0.1 + (0.1 - (z - arm.hand[2])) * 5.5 : 0.8;
    this.whiteFrom[cell] = fromTips + patch;
  }
}

let picture: Hands | null = null;
let maker: HandsMaker | null = null;

export const hasHands = (): boolean => picture !== null;

export function keepHands(hands: Hands) {
  picture = hands;
}

/* All of it at once, for the other thread. */
export function takeHands(): Hands {
  const { colors, whiteFrom } = makeAll();
  return { colors, whiteFrom };
}

function makeAll(): HandsMaker {
  const all = new HandsMaker();
  all.workUntil(Infinity);
  return all;
}

/* Works on it until this moment, and returns true once it's done. */
export function makeHands(until: number): boolean {
  if (picture) return true;
  maker ??= new HandsMaker();
  maker.workUntil(until);
  if (maker.isDone) picture = maker;
  return maker.isDone;
}

interface StuckState {
  /* How much of the player is ice already, and how hard they are pulling. Both from 0 to 1. */
  frozen: number;
  pull: number;
  time: number;
  brightness: number;
}

export function drawStuckHands(screen: Screen, { frozen, pull, time, brightness }: StuckState) {
  makeHands(Infinity);
  const { colors, whiteFrom } = picture!;
  /* They only come off a bit, and then the ice wants them back. */
  const shakeX = Math.round(Math.sin(time * 41) * pull * 1.6);
  const shakeY = Math.round(pull * 2.6 + Math.sin(time * 53) * pull);
  for (let row = 0; row < ROWS; row++) {
    const fromRow = row - shakeY;
    if (fromRow < 0 || fromRow >= ROWS) continue;
    for (let column = 0; column < COLUMNS; column++) {
      const fromColumn = column - shakeX;
      const from = fromRow * COLUMNS + fromColumn;
      if (fromColumn < 0 || fromColumn >= COLUMNS || whiteFrom[from] === NOTHING) continue;
      const cold = Math.max(0, Math.min(1, (frozen * 1.25 - whiteFrom[from]) * 4));
      const blue = Math.min(0.45, frozen * 0.7);
      const light = colors[from * 3 + 1] / WARM_SKIN[1];
      const toned = (part: number) => {
        const skin = colors[from * 3 + part];
        const bluish = skin + (BLUE[part] * light - skin) * blue;
        return (bluish + (RIME[part] * (0.25 + light * 0.75) - bluish) * cold * 0.85) * brightness;
      };
      screen.fill(row * COLUMNS + column, toned(0), toned(1), toned(2));
    }
  }
}
