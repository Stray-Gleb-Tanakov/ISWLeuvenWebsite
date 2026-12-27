/* The head of Dial-Up. Somebody pressed an old modem into a face, the kind that you put the phone on. So there
   are two rubber cups where the eyes were. They have never seen anything, but they hear everything. */

import { darker, type ColorAt } from "./bodyParts";
import { blendShapes, carve, egg, intoPosture, limb, slab, together, type Distance, type Posture } from "./bodyShapes";
import type { Vector } from "./model";
import type { Color } from "./screen";

const PLASTIC: Color = [198, 186, 148];
const DIRT: Color = [112, 92, 66];
/* The skin has closed over the rubber. */
const SORE: Color = [122, 72, 66];
const WIRE: Color = [168, 160, 142];

const CUP = { x: 0.0445, z: 0.044, radius: 0.0295, thick: 0.0088, front: 0.069 };
const MOUTH = { wide: 0.054, top: -0.022, bottom: -0.09 };
/* The little lamps between the cups and the mouth. */
export const LAMPS: Vector[] = [-2, -1, 0, 1, 2].map((lamp) => [lamp * 0.0155, 0.0735, -0.0055]);

const box = slab([0, 0, -0.006], [0.082, 0.07, 0.1], 0.024);
/* A skull that had to make room for it. */
const skull = together(
  [
    egg([0, -0.028, 0.026], [0.083, 0.106, 0.104]),
    slab([0, -0.004, -0.008], [0.089, 0.066, 0.104], 0.05),
    limb([0, -0.05, -0.03], [0, -0.03, -0.08], 0.056, 0.042),
  ],
  0.05,
);

/* How far the skin has come over the front. It isn't the same everywhere, and it's trying to close. */
const edgeOfSkin = (x: number, z: number): number => {
  const towardsRim = Math.max(Math.abs(x) / 0.086, Math.abs(z + 0.006) / 0.104);
  const wave = Math.sin(x * 74 + z * 31) * 0.05 + Math.sin(z * 118 + x * 40) * 0.035;
  return towardsRim + wave > 0.84 ? 0.2 : 0.052;
};

function cupsShape(x: number, y: number, z: number): number {
  const around = Math.hypot(Math.abs(x) - CUP.x, z - CUP.z);
  return Math.hypot(around - CUP.radius, (y - CUP.front) * 0.6) - CUP.thick;
}

function holesOfCups(x: number, y: number, z: number): number {
  const around = Math.hypot(Math.abs(x) - CUP.x, z - CUP.z);
  return Math.max(around - CUP.radius + 0.002, 0.036 - y);
}

const mouthHole = slab([0, 0.05, (MOUTH.top + MOUTH.bottom) / 2], [MOUTH.wide, 0.056, 0.034], 0.013);

export const hoodShape: Distance = (x, y, z) => {
  const wrinkle = Math.sin(y * 190 + Math.sin(z * 60) * 2 + Math.abs(x) * 90) * 0.0011;
  const temple = Math.max(0, 0.016 - Math.hypot(Math.abs(x) - 0.086, y + 0.01, z - 0.03) * 0.3);
  const grown = skull(x, y, z) - 0.002 - wrinkle + temple;
  const opening = Math.min(holesOfCups(x, y, z), mouthHole(x, y, z)) - 0.005;
  return Math.max(grown, (y - edgeOfSkin(x, z)) * 0.5, -opening);
};

/* The wires in front of the loudspeaker. Closed, they look like teeth, and open even more. */
function wiresOf(jaw: number, low: number, ahead: number): Distance {
  const wires: Distance[] = [];
  for (let wire = -2; wire <= 2; wire++) {
    const x = wire * 0.0205;
    const lean = Math.sin(wire * 5.1) * 0.0035;
    if (jaw < 0.2) {
      wires.push(limb([x, 0.064, MOUTH.top + 0.004], [x + lean, 0.064, MOUTH.bottom - 0.004], 0.0052));
      continue;
    }
    const length = 0.02 + Math.abs(Math.sin(wire * 2.7)) * 0.022;
    wires.push(limb([x, 0.066, MOUTH.top + 0.004], [x + lean, 0.066, MOUTH.top - length], 0.0066, 0.002));
    wires.push(limb([x, ahead + 0.04, low], [x - lean, ahead + 0.038, low + length * 1.1], 0.0066, 0.002));
  }
  return together(wires, 0.0008);
}

/* The bottom of the box hangs down when it's open, and the skin of the cheeks hangs with it. */
function jawShape(jaw: number): Distance {
  const low = MOUTH.bottom - 0.012 - jaw * 0.085;
  const ahead = 0.022 + jaw * 0.006;
  const wires = wiresOf(jaw, low, ahead);
  if (jaw < 0.2) return wires;
  const chin = slab([0, ahead, low], [0.06, 0.05, 0.013], 0.012);
  const cheeks = [-1, 1].flatMap((side) => [
    limb([side * 0.074, 0.05, -0.02], [side * 0.058, ahead + 0.03, low], 0.0075, 0.0065),
    limb([side * 0.078, 0.016, -0.05], [side * 0.058, ahead - 0.012, low], 0.0125, 0.0105),
  ]);
  const throat = [-1, 1].map((side) => {
    return limb([side * 0.026, -0.012, -0.07], [side * 0.022, ahead - 0.034, low + 0.006], 0.03, 0.024);
  });
  const skin = together([...cheeks, ...throat], 0.012);
  return (x, y, z) => Math.min(blendShapes(chin(x, y, z), skin(x, y, z), 0.012), wires(x, y, z));
}

/* A membrane at the back of its throat. */
const loudspeaker: Distance = (x, y, z) => {
  const around = Math.hypot(x, (z + 0.052) * 1.15);
  return Math.max(Math.abs(y - 0.022 - around * 0.3 - Math.sin(around * 190) * 0.0016) - 0.004, around - 0.05);
};

export function modemShape(jaw: number): Distance {
  const hanging = jawShape(jaw);
  return (x, y, z) => {
    let distance = carve(box(x, y, z), holesOfCups(x, y, z), 0.002);
    distance = carve(distance, mouthHole(x, y, z), 0.004);
    return Math.min(distance, cupsShape(x, y, z), loudspeaker(x, y, z), hanging(x, y, z));
  };
}

type Stuff = "plastic" | "sore" | "inside" | "wire" | "dirt";

function stuffAt(x: number, y: number, z: number, jaw: number): Stuff {
  if (cupsShape(x, y, z) < 0.003) return "sore";
  if (holesOfCups(x, y, z) < 0.003) return "inside";
  const isInMouth = Math.abs(x) < MOUTH.wide + 0.002 && z < MOUTH.top + 0.002 && z > MOUTH.bottom - 0.002 - jaw * 0.075;
  if (isInMouth) return y < 0.05 ? "inside" : "wire";
  const grime = Math.sin(x * 88 + Math.sin(z * 64) * 2) * Math.sin(z * 97 + x * 33);
  return grime > 0.5 || z < -0.092 ? "dirt" : "plastic";
}

const COLORS: Record<Exclude<Stuff, "inside">, Color> = {
  plastic: PLASTIC,
  sore: SORE,
  wire: WIRE,
  dirt: DIRT,
};

/* What's inside gets its colour later, because it can glow. */
export function modemLooks(
  head: Posture,
  jaw: number,
  undyed: Color,
): { colorAt: ColorAt; isInside: (spot: Vector) => boolean } {
  const into = intoPosture(head);
  const stuff = (worldX: number, worldY: number, worldZ: number) => {
    const { x, y, z } = into(worldX, worldY, worldZ);
    return stuffAt(x, y, z, jaw);
  };
  return {
    colorAt: (x, y, z) => {
      const found = stuff(x, y, z);
      if (found !== "inside") return COLORS[found];
      const spot = into(x, y, z);
      const rings = 0.72 + Math.sin(Math.hypot(spot.x, (spot.z + 0.052) * 1.15) * 190) * 0.28;
      return darker(undyed, rings);
    },
    isInside: ([x, y, z]) => stuff(x, y, z) === "inside",
  };
}
