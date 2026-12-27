/* What the Night Shift is wearing over its jacket (nightShiftJacket.ts) and below it: an orange vest with stripes
   that throw the light of a flashlight back, a scarf, padded trousers, and felt boots with galoshes. */

import { across, ballAround, between, crumpled, darker, minus, plus } from "./bodyParts";
import { UNDYED } from "./bodyPictureView";
import type { BodyShape } from "./bodyPictures";
import { blendShapes, egg, limb, together } from "./bodyShapes";
import type { Vector } from "./model";
import { torsoOf } from "./nightShiftJacket";
import type { Limb, NightBones, Vertebra } from "./nightShiftPoses";
import type { Color } from "./screen";

const VEST: Color = [206, 96, 34];
const FADED: Color = [188, 122, 72];
const GRIME: Color = [72, 52, 40];
const PIPING: Color = [172, 176, 70];
const REFLECTOR: Color = [UNDYED, UNDYED, UNDYED];
const SCARF: Color = [104, 40, 40];
const SCARF_LIGHT: Color = [128, 112, 98];
const TROUSERS: Color = [54, 54, 60];
const FELT: Color = [98, 92, 84];
const GALOSH: Color = [26, 25, 27];
const SNOW_EDGE: Color = [128, 126, 122];
const SKIN: Color = [152, 132, 116];
const VEIN: Color = [122, 112, 114];

const chance = (seed: number): number => Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1;

/* ---------- the vest ---------- */

/* How far in front of its back a place is. */
function frontOf({ belly, chest, top }: NightBones, place: Vector): number {
  const awayFrom = ({ at }: Vertebra) => Math.hypot(...minus(place, at));
  const [nearest] = [belly, chest, top].sort((first, second) => awayFrom(first) - awayFrom(second));
  const offset = minus(place, nearest.at);
  return offset[1] * nearest.out[1] + offset[2] * nearest.out[2];
}

/* How high a place is, seen from one of the vertebrae and going up the way that one does. */
const heightOver = ({ at, up }: Vertebra, y: number, z: number): number => {
  return (y - at[1]) * up[1] + (z - at[2]) * up[2];
};

const STRIPE = 0.0175;
/* Two around the body, measured from the belly and from the chest, and one over each shoulder. */
const BRACE_AT = 0.062;

type Patch = "stripe" | "piping" | "zip" | "grime" | "cloth";

function vestPatch(bones: NightBones, x: number, y: number, z: number): Patch {
  const { belly, chest } = bones;
  const low = Math.abs(heightOver(belly, y, z) + 0.004);
  const high = heightOver(chest, y, z) + 0.026;
  const isBrace = high > 0 && Math.abs(Math.abs(x) - BRACE_AT) < STRIPE;
  const isEdge = (away: number) => away >= STRIPE && away < STRIPE + 0.006;
  if (Math.abs(x) < 0.0045 && frontOf(bones, [x, y, z]) > 0.02) return "zip";
  if (low < STRIPE || Math.abs(high) < STRIPE || isBrace) return "stripe";
  if (isEdge(low) || isEdge(Math.abs(high))) return "piping";
  const dirt = Math.sin(x * 41 + Math.sin(z * 33) * 2) * 0.5 + Math.sin(z * 57 + y * 37) * 0.4;
  return dirt + Math.max(0, -heightOver(belly, y, z)) * 6 > 0.66 ? "grime" : "cloth";
}

export function vestOf(bones: NightBones): BodyShape {
  const { waist, belly, chest, top } = bones;
  /* It hangs over the jacket, so it's wider at the bottom. */
  const hips = plus(waist.at, waist.up, -0.03);
  const wide = limb(across(hips, -0.058), across(hips, 0.058), 0.092);
  const torso = torsoOf(bones, 0.0125);
  const shell = crumpled((x, y, z) => blendShapes(torso(x, y, z), wide(x, y, z), 0.05), 0.005, 47);
  return {
    distance: (x, y, z) => {
      const distance = shell(x, y, z);
      if (distance > 0.05) return distance;
      /* The hem, and the holes for the arms. */
      const hem = -0.05 + Math.sin(x * 44) * 0.004 - heightOver(waist, y, z);
      const armHole = Math.abs(x) - 0.112 - Math.max(0, heightOver(chest, y, z)) * 0.06;
      const neck = heightOver(top, y, z) - 0.024;
      return Math.max(distance, hem * 0.8, armHole * 0.8, neck * 0.8);
    },
    color: VEST,
    colorAt: (x, y, z) => {
      const worn = 0.5 + 0.5 * Math.sin(x * 27 + z * 21 + Math.sin(y * 36) * 1.4);
      const cloth = [0, 1, 2].map((part) => VEST[part] + (FADED[part] - VEST[part]) * worn) as unknown as Color;
      switch (vestPatch(bones, x, y, z)) {
        case "stripe":
          /* Glass beads. Some have come off. */
          return Math.sin(x * 97 + z * 61) * Math.sin(z * 113 - x * 59) > 0.8 ? darker(REFLECTOR, 0.42) : REFLECTOR;
        case "piping":
          return PIPING;
        case "zip":
          return GRIME;
        case "grime":
          return [0, 1, 2].map((part) => (cloth[part] + GRIME[part]) / 2) as unknown as Color;
        case "cloth":
          return cloth;
      }
    },
    dye: null,
    dyeAt: (x, y, z) => (vestPatch(bones, x, y, z) === "stripe" ? "lining" : null),
    shine: 0.08,
    thick: 0.04,
    around: ballAround([waist.at, belly.at, chest.at, top.at], 0.17),
  };
}

/* Knitted by somebody. */
export function scarfOf({ top }: NightBones): BodyShape {
  const middle = plus(plus(top.at, top.up, 0.03), top.out, 0.014);
  const ring: Vector[] = [];
  const CORNERS = 8;
  for (let corner = 0; corner <= CORNERS; corner++) {
    const angle = (corner / CORNERS) * Math.PI * 2;
    ring.push(plus(across(middle, Math.sin(angle) * 0.052), top.out, Math.cos(angle) * 0.05));
  }
  /* Twice around, and the end is tucked in. */
  const upper = ring.map((point) => plus(plus(point, top.up, 0.026), top.out, 0.004));
  const loops = [ring, upper].flatMap((loop) => loop.slice(1).map((point, index) => limb(loop[index], point, 0.0185)));
  const wool = together(loops, 0.008);
  return {
    distance: (x, y, z) => wool(x, y, z) - Math.sin(x * 260 + z * 240) * Math.sin(z * 270 - x * 210) * 0.0018,
    color: SCARF,
    colorAt: (x, y, z) => {
      const row = Math.floor((z + y * 0.4 + x * 0.3) * 62);
      return row % 4 === 0 ? SCARF_LIGHT : darker(SCARF, 0.84 + chance(row) * 0.24);
    },
    dye: null,
    shine: 0,
    thick: 0.04,
    around: ballAround([...ring, ...upper], 0.04),
  };
}

/* ---------- what the sleeves don't cover ---------- */

export function wristOf({ joint, end }: Limb): BodyShape {
  return {
    distance: together([limb(between(joint, end, 0.5), end, 0.0235, 0.0165), egg(end, [0.0205, 0.02, 0.0205])], 0.012),
    color: SKIN,
    colorAt: (x, y, z) => (Math.abs(Math.sin(x * 120 + z * 46 + y * 38)) < 0.13 ? VEIN : SKIN),
    dye: null,
    shine: 0.14,
    thick: 0.034,
    around: ballAround([between(joint, end, 0.5), end], 0.04),
  };
}

/* ---------- below that ---------- */

export function trousersOf({ legs }: NightBones): BodyShape {
  const parts = legs.flatMap(({ start, joint, end }) => [
    limb(start, joint, 0.066, 0.055),
    limb(joint, between(joint, end, 0.6), 0.056, 0.054),
  ]);
  return {
    distance: crumpled(together(parts, 0.012), 0.0084, 31),
    color: TROUSERS,
    colorAt: (x, y, z) => darker(TROUSERS, 0.94 + Math.sin(z * 34 + x * 47) * 0.14),
    dye: null,
    shine: 0.03,
    isDusty: true,
    thick: 0.1,
    around: ballAround(legs.flatMap(({ start, joint, end }) => [start, joint, end]), 0.08),
  };
}

export function bootsOf({ legs, toes }: NightBones): BodyShape[] {
  return legs.map(({ joint, end }, leg): BodyShape => {
    const shaft = between(joint, end, 0.42);
    const ankle = plus(end, [0, 0, 0.004]);
    const heel = plus(end, [0, -0.02, -0.006]);
    const felt = together([limb(shaft, ankle, 0.063, 0.053), limb(heel, toes[leg], 0.047, 0.0405)], 0.02);
    const sole = limb(heel, toes[leg], 0.0505, 0.044);
    const top = minus(toes[leg], heel);
    /* The rubber goes this far up. */
    const isRubber = (x: number, y: number, z: number): boolean => {
      const share = Math.max(0, Math.min(1, (y - heel[1]) / (top[1] || 1)));
      return z < heel[2] + top[2] * share + 0.012 + Math.sin(x * 60 + y * 50) * 0.002;
    };
    return {
      distance: (x, y, z) => {
        const soft = felt(x, y, z) - Math.sin(z * 74 + Math.sin(x * 40 + y * 33) * 1.3) * 0.0024;
        return isRubber(x, y, z) ? Math.min(soft, sole(x, y, z)) : soft;
      },
      color: FELT,
      colorAt: (x, y, z) => {
        if (isRubber(x, y, z)) return GALOSH;
        const lint = Math.sin(x * 310 + z * 270) * Math.sin(y * 290 - z * 330);
        /* Every winter has left a line. */
        const isLine = Math.abs(z - 0.1 - Math.sin(x * 55 + y * 40) * 0.008) < 0.0065;
        return isLine ? SNOW_EDGE : darker(FELT, 0.92 + lint * 0.13);
      },
      dye: null,
      shine: 0.04,
      isDusty: true,
      thick: 0.09,
      around: ballAround([shaft, end, toes[leg]], 0.085),
    };
  });
}
