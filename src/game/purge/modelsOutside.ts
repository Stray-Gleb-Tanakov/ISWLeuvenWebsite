/* 3D models of what stands in the snow and in the courtyard. */

import { ball, box, moved, tube, turned, type Model, type Painter, type Part, type Vector } from "./model";
import { around, chance, line } from "./modelsOffice";
import type { Color } from "./screen";
import { hashTile } from "./walls";

const SNOW: Color = [214, 224, 240];
const BLACK: Color = [20, 20, 24];
const IRON: Color = [112, 120, 130];
const STEEL: Color = [170, 178, 186];
const RED: Color = [190, 50, 42];
const AMBER: Color = [255, 186, 66];
const LAMP_RED: Color = [255, 58, 48];
const TWIG: Color = [74, 56, 44];

export function heater(): Model {
  const bars = [0.14, 0.24, 0.34].map((z) => {
    return tube([-0.21, 0.07, z], [0.21, 0.07, z], 0.018, [255, 140, 60], { glow: 1 });
  });
  const handle = line(
    [
      [-0.12, 0, 0.47],
      [-0.1, 0, 0.51],
      [0.1, 0, 0.51],
      [0.12, 0, 0.47],
    ],
    0.012,
    BLACK,
  );
  const parts = [
    box([0, 0, 0.05], [0.56, 0.12, 0.42], [150, 142, 132]),
    box([0, 0.045, 0.09], [0.48, 0.04, 0.32], BLACK),
    ...bars,
    ...[-0.2, 0.2].map((x) => box([x, 0, 0], [0.05, 0.26, 0.05], BLACK)),
    ...handle,
  ];
  return { parts, shadow: 0.34 };
}

export function lampPost(isOn: boolean): Model {
  const parts = [
    tube([0, 0, 0], [0, 0, 0.3], 0.07, IRON),
    tube([0, 0, 0.3], [0, 0, 2.2], 0.042, IRON, { endRadius: 0.03 }),
    tube([0, 0, 2.2], [0, 0.3, 2.24], 0.024, IRON),
    box([0, 0.36, 2.155], [0.17, 0.38, 0.06], IRON),
    box([0, 0.36, 2.215], [0.17, 0.38, 0.025], SNOW),
    box([0, 0.36, 2.135], [0.12, 0.3, 0.02], isOn ? AMBER : [70, 72, 76], { glow: isOn ? 1.25 : 0 }),
  ];
  return { parts, shadow: 0.18 };
}

const MAST_HEIGHT = 5;
const MAST_CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

/* It gets narrower towards the top. */
function placeOnMast(corner: number, z: number): Vector {
  const half = 0.62 - (z / MAST_HEIGHT) * 0.5;
  const [x, y] = MAST_CORNERS[corner % 4];
  return [x * half, y * half, z];
}

export function mast(isLampOn: boolean): Model {
  const parts: Part[] = [];
  for (let corner = 0; corner < 4; corner++) {
    const top = placeOnMast(corner, MAST_HEIGHT);
    parts.push(tube(placeOnMast(corner, 0), top, 0.04, IRON, { endRadius: 0.025 }));
    for (let part = 0; part < 5; part++) {
      const low = (part / 5) * MAST_HEIGHT;
      const high = ((part + 1) / 5) * MAST_HEIGHT;
      parts.push(tube(placeOnMast(corner, low), placeOnMast(corner + 1, high), 0.018, IRON));
      parts.push(tube(placeOnMast(corner, high), placeOnMast(corner + 1, high), 0.018, IRON));
    }
  }
  parts.push(tube([0, 0, MAST_HEIGHT], [0, 0, MAST_HEIGHT + 0.18], 0.02, IRON));
  parts.push(ball([0, 0, MAST_HEIGHT + 0.24], 0.08, LAMP_RED, { glow: isLampOn ? 1.4 : 0.15 }));
  return { parts, shadow: 0.8 };
}

/* With a cord to pull. */
export function generator(isRunning: boolean, time: number): Model {
  const vents: Painter = (face, across, down) => {
    const isVent = face === "front" && across > 0.08 && across < 0.52 && down > 0.18 && down < 0.8;
    return isVent && (down * 13) % 1 < 0.5 ? { color: BLACK, brightness: 1 } : null;
  };
  const shake = isRunning ? Math.sin(time * 40) * 0.004 : 0;
  const body = [
    box([0, 0, 0.14], [1.1, 0.56, 0.5], [150, 96, 44], { paint: vents }),
    box([0, 0, 0.64], [1.14, 0.6, 0.04], [112, 72, 36]),
    tube([0.36, -0.1, 0.66], [0.36, -0.1, 0.96], 0.045, IRON),
    tube([0.26, 0.28, 0.4], [0.26, 0.32, 0.4], 0.11, IRON),
    ball([0.26, 0.33, 0.4], 0.028, BLACK),
    ball([0.46, 0.285, 0.55], 0.024, isRunning ? [96, 240, 130] : LAMP_RED, { glow: isRunning ? 1.2 : 0.7 }),
    tube([-0.5, 0.05, 0.72], [-0.1, 0.05, 0.72], 0.07, [172, 58, 44]),
  ];
  const cord = line(
    [
      [0.26, 0.33, 0.4],
      [0.24, 0.42, 0.24],
      [0.3, 0.45, 0.16],
    ],
    0.008,
    SNOW,
  );
  const feet = [-0.42, 0.42].map((x) => box([x, 0, 0], [0.12, 0.62, 0.14], IRON));
  return { parts: [...moved(body, [shake, 0, shake]), ...cord, ...feet], shadow: 0.7 };
}

/* Two swings. One of them is always moving a bit. */
export function swings(time: number): Model {
  const blue: Color = [86, 128, 150];
  const frame = [-0.68, 0.68].flatMap((x) => [
    tube([x, -0.32, 0], [x, 0, 0.94], 0.026, blue),
    tube([x, 0.32, 0], [x, 0, 0.94], 0.026, blue),
  ]);
  const seat = (x: number, color: Color, swing: number) => {
    const hanging = [
      ...[-0.13, 0.13].map((side) => tube([side, 0, 0], [side, 0, -0.66], 0.007, STEEL)),
      box([0, 0, -0.69], [0.32, 0.14, 0.028], color),
    ];
    return moved(turned(hanging, { pitch: swing }), [x, 0, 0.94]);
  };
  const parts = [
    ...frame,
    tube([-0.7, 0, 0.94], [0.7, 0, 0.94], 0.028, blue),
    ...seat(-0.32, RED, 0.02),
    ...seat(0.32, [90, 190, 200], Math.sin(time * 1.5) * 0.42),
  ];
  return { parts, shadow: 0.6 };
}

const BIRCH_HEIGHT = 3.7;
const BRANCHES = 13;

/* The bark is white, with black marks. */
export function birch(seed: number): Model {
  const bark: Painter = (face, across, down) => {
    if (face !== "side") return null;
    const mark = hashTile(Math.floor(down * 46) + (seed % 40), Math.floor(across * 5));
    return mark % 6 === 0 ? { color: BLACK, brightness: 1.2 } : null;
  };
  const branch: Color = [66, 56, 52];
  const lean = around(seed, 1) * 0.12;
  const trunkAt = (z: number): Vector => [lean * (z / BIRCH_HEIGHT) ** 2, 0, z];
  const parts = [
    tube(trunkAt(0), trunkAt(1.5), 0.075, SNOW, { endRadius: 0.056, paint: bark }),
    tube(trunkAt(1.5), trunkAt(BIRCH_HEIGHT), 0.056, SNOW, { endRadius: 0.012, paint: bark }),
  ];
  for (let index = 0; index < BRANCHES; index++) {
    const z = 1.25 + (index / BRANCHES) * 2.2;
    const angle = index * 2.4 + chance(seed, index) * 1.2;
    const reach = (0.75 - (z / BIRCH_HEIGHT) * 0.45) * (0.7 + chance(seed, index + 20) * 0.5);
    const from = trunkAt(z);
    const x = Math.cos(angle) * reach;
    const y = Math.sin(angle) * reach;
    parts.push(tube(from, [from[0] + x, y, z + reach * 0.75], 0.018, branch, { endRadius: 0.006 }));
    const middle: Vector = [from[0] + x * 0.6, y * 0.6, z + reach * 0.45];
    const twig: Vector = [middle[0] + y * 0.4, middle[1] - x * 0.4, middle[2] + reach * 0.4];
    parts.push(tube(middle, twig, 0.009, branch));
  }
  return { parts, shadow: 0.26 };
}

/* It belongs to somebody who counts too fast. */
export function sled(): Model {
  const runners = [-0.09, 0.09].flatMap((y) => [
    tube([-0.24, y, 0.012], [0.22, y, 0.012], 0.01, STEEL),
    tube([0.22, y, 0.012], [0.28, y, 0.07], 0.01, STEEL),
    ...[-0.16, 0.12].map((x) => tube([x, y, 0.012], [x, y, 0.09], 0.009, STEEL)),
  ]);
  const slats = [-0.08, 0, 0.08].map((y) => box([-0.02, y, 0.09], [0.46, 0.055, 0.016], RED));
  const rope = line(
    [
      [0.28, -0.09, 0.07],
      [0.42, -0.02, 0.012],
      [0.38, 0.1, 0.012],
      [0.28, 0.09, 0.07],
    ],
    0.005,
    SNOW,
  );
  return { parts: [...runners, ...slats, ...rope], shadow: 0.24 };
}

/* Three balls, two eyes, and a lanyard. One arm points at something: pointsAt is the angle to it, to the right of the
   way it looks. */
export function snowman(pointsAt: number): Model {
  const x = Math.sin(pointsAt);
  const y = Math.cos(pointsAt);
  const hand: Vector = [x * 0.62, y * 0.62, 0.93];
  const fingers = [-0.35, 0, 0.35].map((spread) => {
    const angle = pointsAt + spread;
    return tube(hand, [hand[0] + Math.sin(angle) * 0.1, hand[1] + Math.cos(angle) * 0.1, 0.96], 0.009, TWIG);
  });
  const lanyard = line(
    [
      [-0.12, 0.1, 0.98],
      [-0.07, 0.235, 0.86],
      [0, 0.25, 0.76],
      [0.07, 0.235, 0.86],
      [0.12, 0.1, 0.98],
    ],
    0.012,
    [90, 200, 214],
  );
  const mouth = [-0.07, -0.035, 0, 0.035, 0.07].map((side) => ball([side, 0.158, 1 + side * side * 4], 0.011, BLACK));
  const parts = [
    ball([0, 0, 0.28], [0.36, 0.36, 0.32], SNOW),
    ball([0, 0, 0.72], [0.25, 0.25, 0.24], SNOW),
    ball([0, 0, 1.08], 0.18, SNOW),
    ...[-0.065, 0.065].map((eye) => ball([eye, 0.165, 1.13], 0.022, BLACK)),
    tube([0, 0.16, 1.08], [0, 0.32, 1.06], 0.026, [230, 126, 48], { endRadius: 0.004 }),
    ...mouth,
    ...lanyard,
    box([0, 0.255, 0.64], [0.1, 0.012, 0.13], [226, 228, 224]),
    tube([x * 0.2, y * 0.2, 0.8], hand, 0.016, TWIG, { endRadius: 0.011 }),
    ...fingers,
    tube([-x * 0.2, -y * 0.2, 0.8], [-x * 0.46, -y * 0.46, 0.58], 0.016, TWIG),
  ];
  return { parts, shadow: 0.46 };
}
