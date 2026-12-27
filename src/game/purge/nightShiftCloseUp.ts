/* The Night Shift from very close up, for the film in shakingFilm.ts: the same body as always, but with real eyes,
   pores, stubble, and skin that is too tight over the mouth. */

import { cloudAt, dirtAt, soft } from "./dirt";
import type { CloseUp } from "./closeCamera";
import type { BodyShape } from "./bodyPictures";
import { darker } from "./bodyParts";
import { intoPosture, outOfPosture } from "./bodyShapes";
import type { Vector } from "./model";
import { headPosture, shapesOfNightShift } from "./nightShiftBody";
import { EYE, isFace, MOUTH } from "./nightShiftHead";
import { nightBonesOf, type NightStance } from "./nightShiftPoses";
import type { Color } from "./screen";

const STRIPES: Color = [186, 190, 184];
const PUPIL: Color = [6, 5, 6];
const IRIS: Color = [255, 176, 58];
const BLOODSHOT: Color = [150, 74, 58];
const EYE_WHITE: Color = [186, 164, 118];
const SKIN: Color = [166, 150, 128];
const SOCKET: Color = [78, 50, 50];
const FROSTBITE: Color = [104, 74, 78];
const STUBBLE: Color = [104, 98, 94];
const TIGHT: Color = [196, 176, 150];
/* What's behind that skin. */
const BEHIND: Color = [58, 22, 24];
const NOSTRIL: Color = [44, 28, 28];
const SCAR: Color = [150, 88, 82];
const SHADOW: Color = [84, 60, 56];

/* Of the eyeball, from its middle. */
const PUPIL_WITHIN = 0.17;
const IRIS_WITHIN = 0.66;
const IRIS_GLOW = 236;
const WHITE_GLOW = 34;

const mix = (from: Color, to: Color, share: number): Color => [
  from[0] + (to[0] - from[0]) * share,
  from[1] + (to[1] - from[1]) * share,
  from[2] + (to[2] - from[2]) * share,
];
const between = (value: number, from: number, to: number): number => {
  return soft(Math.max(0, Math.min(1, (value - from) / (to - from))));
};

/* How far from the middle of the eyeball that looks at somebody, or null beside it. */
function onEye(x: number, y: number, z: number): number | null {
  const [aside, up] = [Math.abs(x) - EYE.x, z - EYE.z];
  const away = Math.hypot(aside, y - EYE.y, up);
  return away < EYE.radius + 0.0009 ? Math.hypot(aside, up) / EYE.radius : null;
}

function eyeColor(fromMiddle: number, x: number, z: number): Color {
  if (fromMiddle < PUPIL_WITHIN) return PUPIL;
  if (fromMiddle < IRIS_WITHIN) {
    const rays = 0.72 + cloudAt(Math.atan2(z - EYE.z, Math.abs(x) - EYE.x) * 9, fromMiddle * 3, 1) * 0.4;
    return darker(IRIS, rays * (1.08 - fromMiddle * 0.5));
  }
  const veins = Math.abs(Math.sin(Math.atan2(z - EYE.z, x) * 8 + cloudAt(x * 700, z * 700, 3) * 5));
  return mix(EYE_WHITE, BLOODSHOT, veins < 0.35 ? 0.9 : between(fromMiddle, 0.7, 1) * 0.7);
}

/* Around the eyes, on the tip of the nose, and everything that a building without windows does to somebody. */
function upperFace(x: number, y: number, z: number): Color {
  const [aside, up] = [Math.abs(x) - EYE.x, z - EYE.z];
  const toEye = Math.hypot(aside / 0.0165, up / (up < 0 ? 0.0185 : 0.0135));
  const color = mix(SKIN, SOCKET, 1 - between(toEye, 0.72, 1.45));
  const toTip = Math.hypot(x / 0.0095, (z + 0.021) / 0.0085, (y - 0.066) / 0.012);
  const toNostril = Math.hypot((Math.abs(x) - 0.0042) / 0.0024, (z + 0.0256) / 0.0017);
  if (toNostril < 1 && y > 0.05) return NOSTRIL;
  const wrinkle = Math.abs(Math.sin(z * 520 + Math.sin(x * 70) * 1.8)) ** 6 * between(z, 0.018, 0.026);
  return mix(mix(color, FROSTBITE, 1 - between(toTip, 0.5, 1.2)), SHADOW, wrinkle * 0.6);
}

/* It hasn't been able to shave there either, except where the skin is too tight for that. */
function lowerFace(own: Color, x: number, y: number, z: number, strain: number): Color {
  const [toMiddle, toLine] = [x / MOUTH.wide, z - MOUTH.z + strain * 0.0105];
  const tight = Math.max(0, 1 - Math.hypot(toMiddle * 0.78, toLine / (0.012 + strain * 0.012)));
  const isHair = cloudAt(x * 760, y * 760, z * 760) > 0.72 && tight === 0;
  let color = isHair ? mix(own, STUBBLE, 0.6) : own;
  color = mix(color, TIGHT, Math.min(1, tight * 1.5) * 0.8);
  /* The further its jaw goes down, the thinner the skin gets, and the more can be seen of the dark behind it. */
  color = mix(color, BEHIND, between(tight, 0.2, 0.85) * strain * 0.9);
  /* Strands from the upper lip to the lower one. */
  const strand = Math.abs(Math.sin(x * 470 + cloudAt(x * 160, z * 130, 2) * 2.4)) ** 5;
  color = mix(color, TIGHT, strand * Math.min(1, tight * 2.4) * strain * 0.85);
  const isScar = Math.abs(toLine + Math.sin(x * 230) * 0.0011) < 0.0012;
  return isScar && Math.abs(toMiddle) < 0.95 ? mix(color, SCAR, 0.85 * (1 - strain * 0.6)) : color;
}

function skinAt(x: number, y: number, z: number, strain: number): Color {
  const upper = upperFace(x, y, z);
  const color = z < -0.026 && y > 0.01 ? lowerFace(upper, x, y, z, strain) : upper;
  const veins = Math.abs(cloudAt(x * 110, y * 110, z * 110) - 0.5) < 0.014 ? 0.2 : 0;
  const dirty = between(dirtAt(x, y, z, 60), 0.52, 0.84) * 0.36;
  const soiled = mix(mix(color, BLOODSHOT, veins), SHADOW, dirty);
  return darker(soiled, 0.86 + cloudAt(x * 520, y * 520, z * 520) * 0.26);
}

export function closeUpOfNightShift(stance: NightStance): CloseUp {
  const { strain = 0 } = stance;
  const posture = headPosture(nightBonesOf(stance), stance);
  const into = intoPosture(posture);
  const inHead = ([x, y, z]: Vector): Vector => {
    const place = into(x, y, z);
    return [place.x, place.y, place.z];
  };
  const shapes = shapesOfNightShift(stance).map((shape): BodyShape => {
    if (!isFace(shape)) {
      return {
        ...shape,
        colorAt: (x, y, z) => {
          const own = shape.colorAt?.(x, y, z) ?? shape.color;
          const dirty = between(dirtAt(x, y, z, 26), 0.5, 0.85) * 0.5;
          return darker(own, (0.8 + cloudAt(x * 480, y * 480, z * 480) * 0.36) * (1 - dirty));
        },
      };
    }
    return {
      ...shape,
      colorAt: (worldX, worldY, worldZ) => {
        const [x, y, z] = inHead([worldX, worldY, worldZ]);
        const fromMiddle = onEye(x, y, z);
        if (fromMiddle !== null) return eyeColor(fromMiddle, x, z);
        return skinAt(x, y, z, strain);
      },
    };
  });
  return {
    shapes,
    middle: outOfPosture(posture, [0, 0.05, -0.01]),
    dyes: { lining: STRIPES },
    glowAt: (shape, _dye, _own, place) => {
      if (!isFace(shape)) return null;
      const fromMiddle = onEye(...inHead(place));
      if (fromMiddle === null || fromMiddle < PUPIL_WITHIN) return null;
      return fromMiddle < IRIS_WITHIN ? IRIS_GLOW : WHITE_GLOW;
    },
    depthAt: () => 0,
  };
}
