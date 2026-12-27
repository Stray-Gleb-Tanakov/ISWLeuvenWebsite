/* What the Rack Walker looks like: a server rack, and whoever hid in it in 2019. There was never enough room
   for both. So by now there's somebody in every gap between the servers. */

import { BodyAlbum } from "./bodyAlbum";
import { ballAround, between, darker, EYE, faceShape, plus, type ColorAt } from "./bodyParts";
import { pictureSize, type BodyShape } from "./bodyPictures";
import {
  blendShapes,
  egg,
  inPosture,
  intoPosture,
  limb,
  outOfPosture,
  slab,
  together,
  type Distance,
  type Posture,
} from "./bodyShapes";
import { longHand, type HandLook } from "./longHands";
import { RACK, RACK_POSES, rackBonesOf, rackStance, type RackBones, type RackLimb, type RackPoseId } from "./rackPoses";
import type { Vector } from "./model";
import type { Color } from "./screen";

const PAINT: Color = [92, 98, 94];
const RUST: Color = [112, 70, 46];
const INSIDE: Color = [22, 22, 25];
const FRONT: Color = [58, 60, 66];
const HANDLE: Color = [146, 148, 150];
const VENT: Color = [16, 16, 19];
const SKIN: Color = [158, 140, 128];
const PRESSED: Color = [136, 86, 82];
const VEIN: Color = [106, 98, 118];
const NAIL: Color = [66, 54, 50];
const CABLE: Color = [46, 62, 88];

/* ---------- somebody ---------- */

const skinColor: ColorAt = (x, y, z) => {
  const vein = Math.abs(Math.sin(x * 48 + Math.sin(z * 33 + y * 24) * 1.8) + Math.sin(z * 29 - x * 18 + y * 33) * 0.6);
  if (vein < 0.08) return VEIN;
  const patch = Math.sin(x * 43 + Math.sin(z * 31) * 2) * Math.sin(z * 47 + y * 39);
  return patch > 0.55 ? PRESSED : darker(SKIN, 0.9 + patch * 0.12);
};

const HOLDS = { spread: 0.7, curl: 0.4 };
const HANDS: HandLook = { skinColor, nail: NAIL, size: 1.12, long: 0.9 };

const skinShape = (distance: Distance, points: Vector[], margin: number, thick: number): BodyShape => ({
  distance,
  color: SKIN,
  colorAt: skinColor,
  dye: null,
  shine: 0.2,
  thick,
  around: ballAround(points, margin),
});

/* They have carried a hundred kilos for years. */
function legShape({ start, joint, end }: RackLimb, toe: Vector): BodyShape {
  const heel = plus(end, [0, -0.034, -0.016]);
  const pieces = [
    limb(start, between(start, joint, 0.5), 0.072, 0.07),
    limb(between(start, joint, 0.5), joint, 0.07, 0.05),
    egg(joint, [0.054, 0.056, 0.054]),
    limb(joint, between(joint, end, 0.36), 0.048, 0.056),
    limb(between(joint, end, 0.36), end, 0.056, 0.034),
    limb(end, heel, 0.036, 0.032),
    limb(heel, toe, 0.031, 0.03),
  ];
  for (let index = 0; index < 5; index++) {
    const beside = (index - 2) * 0.0155;
    pieces.push(limb(
      plus(toe, [beside, -0.004, 0]),
      plus(toe, [beside * 1.5, 0.04 - Math.abs(beside) * 0.4, -0.008]),
      0.0115,
      0.009,
    ));
  }
  return skinShape(together(pieces, 0.014), [start, joint, end, toe], 0.08, 0.07);
}

function armShape({ start, joint, end }: RackLimb): BodyShape {
  const shape = together(
    [
      egg(start, [0.05, 0.05, 0.052]),
      limb(start, joint, 0.036, 0.027),
      egg(joint, [0.031, 0.031, 0.033]),
      limb(joint, between(joint, end, 0.35), 0.028, 0.031),
      limb(between(joint, end, 0.35), end, 0.031, 0.0185),
    ],
    0.014,
  );
  return skinShape(shape, [start, joint, end], 0.06, 0.05);
}

/* ---------- the rack ---------- */

/* From below to above, as shares of the height. Between them somebody comes out. */
const SERVERS = [
  { from: 0.03, to: 0.15 },
  { from: 0.22, to: 0.32 },
  { from: 0.33, to: 0.42 },
  { from: 0.52, to: 0.6 },
  { from: 0.88, to: 0.97 },
];
/* The one that it throws, and where the face is. */
const THROWN = 2;
const FACE = { x: -0.012, z: 0.735, size: 1.62 };

const heightOf = (share: number): number => share * RACK.high * 2;

/* In the space of the rack. It has been looking to that side for years. */
const POSTURE_OF_FACE: Posture = {
  at: [FACE.x, RACK.deep - 0.05, heightOf(FACE.z)],
  roll: 0.28,
  yaw: -0.12,
  size: FACE.size,
};

/* In its own space: the middle of the lower side is 0. */
const frame: Distance = (x, y, z) => {
  const { wide, deep, high } = RACK;
  const outer = slab([0, 0, high], [wide, deep, high], 0.012)(x, y, z);
  const inner = slab([0, 0.03, high], [wide - 0.018, deep, high - 0.02], 0.006)(x, y, z);
  return Math.max(outer, -inner);
};

function serversOf(offers: number): Distance {
  const boxes = SERVERS.map(({ from, to }, index) => {
    const isThrown = index === THROWN;
    if (isThrown && offers === 1) return () => Infinity;
    const comesOut = isThrown ? offers * 0.22 : Math.sin(index * 5.3) * 0.008;
    const middle: Vector = [0, comesOut + 0.004, heightOf((from + to) / 2)];
    const size: Vector = [RACK.wide - 0.022, RACK.deep - 0.02, heightOf(to - from) / 2 - 0.003];
    const skew = Math.sin(index * 3.7) * 0.05;
    return inPosture({ at: middle, roll: skew }, slab([0, 0, 0], size, 0.004));
  });
  return (x, y, z) => {
    let closest = Infinity;
    for (const server of boxes) closest = Math.min(closest, server(x, y, z));
    return closest;
  };
}

/* What has grown out of the gaps: folds of skin, a knee, and in the biggest gap a face. */
const flesh: Distance = (() => {
  const front = RACK.deep;
  const folds = together(
    [
      limb([-0.19, front - 0.03, heightOf(0.185)], [0.12, front - 0.012, heightOf(0.18)], 0.03, 0.036),
      limb([0.05, front - 0.02, heightOf(0.185)], [0.19, front - 0.03, heightOf(0.19)], 0.034, 0.028),
      limb([-0.16, front - 0.012, heightOf(0.47)], [0.02, front - 0.004, heightOf(0.465)], 0.04, 0.044),
      limb([0.04, front - 0.01, heightOf(0.47)], [0.19, front - 0.03, heightOf(0.475)], 0.042, 0.03),
      limb([-0.19, front - 0.06, heightOf(0.64)], [0.19, front - 0.05, heightOf(0.65)], 0.05, 0.054),
      limb([-0.17, front - 0.07, heightOf(0.84)], [0.17, front - 0.06, heightOf(0.83)], 0.044, 0.05),
      egg([0.128, front - 0.03, heightOf(0.74)], [0.062, 0.052, 0.074]),
      limb([-0.19, front - 0.05, heightOf(0.7)], [-0.17, front - 0.03, heightOf(0.8)], 0.04, 0.034),
      limb([-0.03, front - 0.09, heightOf(0.66)], [-0.03, front - 0.08, heightOf(0.8)], 0.07, 0.07),
    ],
    0.026,
  );
  const face = inPosture(POSTURE_OF_FACE, faceShape);
  return (x, y, z) => blendShapes(folds(x, y, z), face(x, y, z), 0.014);
})();

/* A door like on every other rack. As long as it's shut, nobody looks twice. */
function doorOf(open: number): Distance {
  const angle = -open * 1.9;
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const half = RACK.wide - 0.002;
  const panel = slab([-half, 0, RACK.high], [half, 0.007, RACK.high - 0.004], 0.004);
  const handle = slab([-half * 1.86, 0.012, RACK.high], [0.008, 0.012, 0.05], 0.004);
  return (x, y, z) => {
    const [fromX, fromY] = [x - RACK.wide, y - RACK.deep - 0.012];
    const [side, ahead] = [fromX * cos + fromY * sin, fromY * cos - fromX * sin];
    return Math.min(panel(side, ahead, z), handle(side, ahead, z));
  };
}

/* In front of the face. Somebody tried to get out. */
const bars: Distance = (() => {
  const [low, high] = [heightOf(0.61), heightOf(0.87)];
  const [ahead, thick] = [RACK.deep + 0.022, 0.0062];
  const middle = (low + high) / 2;
  const straight = [-0.19, -0.115, 0.115, 0.19].map((x) => {
    return limb([x, ahead - 0.012, low], [x, ahead - 0.012, high], thick);
  });
  const bent = [
    limb([-0.045, ahead - 0.01, low], [-0.082, ahead + 0.016, middle], thick),
    limb([-0.082, ahead + 0.016, middle], [-0.05, ahead - 0.01, high], thick),
    limb([0.03, ahead - 0.01, low], [0.062, ahead + 0.012, middle], thick),
    limb([0.062, ahead + 0.012, middle], [0.034, ahead - 0.01, high], thick),
  ];
  return together([...straight, ...bent], 0.002);
})();

/* It has been standing in water, and it ran down from every screw. */
function panelColor(x: number, y: number, z: number): Color {
  const along = x + y * 1.7;
  const wave = Math.sin(along * 23 + 1.3) + Math.sin(along * 57) * 0.6;
  const isWet = z < 0.06 + wave * 0.022;
  const isStreak = Math.sin(along * 71 + Math.sin(along * 19) * 2) > 0.93 && z > 0.2 + wave * 0.09;
  if (isWet || isStreak) return darker(RUST, 0.86 + wave * 0.12);
  return darker(PAINT, 0.95 + Math.sin(along * 7 + z * 9) * 0.06);
}

function metalColor(servers: Distance): ColorAt {
  return (x, y, z) => {
    if (servers(x, y, z) > 0.004) {
      const isBetweenSides = Math.abs(x) < RACK.wide - 0.014 && y > -RACK.deep + 0.02;
      const isInner = isBetweenSides && z > 0.018 && z < RACK.high * 2 - 0.018;
      if (isInner) return INSIDE;
      return panelColor(x, y, z);
    }
    const isFront = y > RACK.deep - 0.03;
    if (!isFront) return darker(FRONT, 0.8);
    const isHandle = Math.abs(Math.abs(x) - 0.19) < 0.007;
    if (isHandle) return HANDLE;
    const isVent = Math.abs(x + 0.05) < 0.1 && (x * 74 + 100) % 1 < 0.5;
    return isVent ? VENT : FRONT;
  };
}

const intoFace = intoPosture(POSTURE_OF_FACE);

/* All that can be seen of somebody who holds the door shut from inside. */
function fingertips(rack: Posture): BodyShape {
  const tips = [0.4, 0.426, 0.452, 0.478].map((z, finger): Distance => {
    const edge = -RACK.wide + 0.004;
    const over: Vector = [edge - 0.008, RACK.deep + 0.018, z];
    return limb(over, [edge + 0.026 - finger * 0.002, RACK.deep + 0.028, z - 0.004], 0.0105, 0.0085);
  });
  const middle = outOfPosture(rack, [-RACK.wide, RACK.deep, 0.44]);
  return { ...skinShape(inPosture(rack, together(tips, 0.002)), [middle], 0.09, 0.02), color: NAIL };
}

function rackShapes({ rack }: RackBones, id: RackPoseId): BodyShape[] {
  const { offers, door } = rackStance(id);
  const servers = serversOf(offers);
  const into = intoPosture(rack);
  const colorAt = metalColor(servers);
  const inRack = (color: ColorAt): ColorAt => (x, y, z) => {
    const place = into(x, y, z);
    return color(place.x, place.y, place.z);
  };
  const middle = inRackSpace(rack, [0, 0, RACK.high]);
  const around = { middle, radius: 0.5 };
  const shapes: BodyShape[] = [
    {
      distance: inPosture(rack, (x, y, z) => Math.min(frame(x, y, z), servers(x, y, z))),
      color: PAINT,
      colorAt: inRack(colorAt),
      dye: null,
      shine: 0.24,
      isDusty: true,
      thick: 0.1,
      around: { middle, radius: offers > 0 ? 0.56 : 0.47 },
    },
    {
      distance: inPosture(rack, flesh),
      color: SKIN,
      colorAt: inRack((x, y, z) => {
        const place = intoFace(x, y, z);
        const isEye = Math.hypot(Math.abs(place.x) - EYE.x, place.z - EYE.z) < 0.016;
        return isEye && y > RACK.deep - 0.05 ? PRESSED : skinColor(x, y, z);
      }),
      dye: null,
      shine: 0.3,
      thick: 0.08,
      around,
    },
    {
      distance: inPosture(rack, bars),
      color: HANDLE,
      dye: null,
      shine: 0.4,
      thick: 0.013,
      around: { middle: inRackSpace(rack, [0, RACK.deep, heightOf(0.74)]), radius: 0.24 },
    },
    cablesOf(rack),
    ...(door === null ? [] : [doorShape(rack, door)]),
  ];
  /* As long as the door is shut there's only metal to be seen. */
  return door === 0 ? [...shapes.filter(({ color }) => color === PAINT || color === CABLE), fingertips(rack)] : shapes;
}

function doorShape(rack: Posture, open: number): BodyShape {
  const into = intoPosture(rack);
  return {
    distance: inPosture(rack, doorOf(open)),
    color: PAINT,
    colorAt: (worldX, worldY, worldZ) => {
      const { x, y, z } = into(worldX, worldY, worldZ);
      const isSlit = Math.abs(x) < 0.17 && (z * 24) % 1 < 0.42 && z > 0.07 && z < 0.62;
      return isSlit ? VENT : panelColor(x, y, z);
    },
    dye: null,
    shine: 0.3,
    thick: 0.014,
    leastThick: 0.03,
    around: { middle: inRackSpace(rack, [open * 0.3, RACK.deep + open * 0.2, RACK.high]), radius: 0.5 },
  };
}

/* From the rack into the space of the picture. */
const inRackSpace = (rack: Posture, place: Vector): Vector => outOfPosture(rack, place);

/* Torn out of the wall when it stood up. */
function cablesOf(rack: Posture): BodyShape {
  const pieces: Distance[] = [];
  const points: Vector[] = [];
  [-0.14, -0.06, 0.05, 0.15].forEach((x, index) => {
    const root = inRackSpace(rack, [x, -RACK.deep - 0.004, 0.3 + index * 0.07]);
    const low = plus(root, [x * 0.3, -0.05, -0.2]);
    const long = Math.max(0.012, low[2] - 0.14 - index * 0.05);
    const end: Vector = [low[0] + 0.02, low[1] - 0.03, long];
    pieces.push(limb(root, low, 0.0085), limb(low, end, 0.0085));
    points.push(root, low, end);
  });
  return {
    distance: (x, y, z) => {
      let closest = Infinity;
      for (const piece of pieces) closest = Math.min(closest, piece(x, y, z));
      return closest;
    },
    color: CABLE,
    dye: null,
    shine: 0.3,
    thick: 0.014,
    around: ballAround(points, 0.02),
  };
}

/* ---------- all of it ---------- */

function shapesOf(id: RackPoseId): BodyShape[] {
  const bones = rackBonesOf(rackStance(id));
  const { arms, legs, toes, isFolded } = bones;
  const outside = isFolded ? [] : arms;
  return [
    ...rackShapes(bones, id),
    ...(isFolded ? [] : legs.map((leg, index) => legShape(leg, toes[index]))),
    ...outside.map(armShape),
    ...outside.map((arm, index) => longHand({ ...arm, ...HOLDS, side: index === 0 ? -1 : 1 }, HANDS)),
  ];
}

/* Two lamps right in front of its eyes, and what still blinks on the servers. */
export function lampsOfRack(id: RackPoseId): { eyes: Vector[]; servers: Vector[] } {
  const stance = rackStance(id);
  const { rack } = rackBonesOf(stance);
  const eyes = [-1, 1].map((side): Vector => {
    return inRackSpace(rack, outOfPosture(POSTURE_OF_FACE, [side * EYE.x, EYE.y + 0.012, EYE.z]));
  });
  const servers = SERVERS.flatMap(({ from, to }, index): Vector[] => {
    if (index === THROWN && stance.offers > 0) return [];
    const z = heightOf((from + to) / 2);
    return [0.1, 0.13, 0.16].map((x) => inRackSpace(rack, [x, RACK.deep - 0.004, z]));
  });
  return { eyes, servers };
}

export const numberOfRackPose = (id: RackPoseId): number => RACK_POSES.indexOf(id);

export const rackAlbum = new BodyAlbum(
  RACK_POSES.length,
  (pose) => shapesOf(RACK_POSES[pose]),
  pictureSize(0.7, 1.24, true),
);
