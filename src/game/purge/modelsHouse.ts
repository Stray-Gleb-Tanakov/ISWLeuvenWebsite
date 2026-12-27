/* 3D models of the kitchens, the basements, and the vault in the archive. */

import { ball, box, moved, resized, tube, turned, type Model, type Painter, type Part, type Vector } from "./model";
import { around, chance, chairParts, line } from "./modelsOffice";
import type { Color } from "./screen";

const WHITE: Color = [222, 222, 212];
const BLACK: Color = [20, 20, 24];
const IRON: Color = [120, 126, 132];
const STEEL: Color = [178, 184, 188];
const WOOD: Color = [138, 98, 66];
const DARK_WOOD: Color = [102, 66, 46];
const RED: Color = [186, 56, 48];
const AMBER: Color = [255, 186, 66];
const GOLD: Color = [226, 172, 74];
const GREEN: Color = [96, 240, 130];
const CARDBOARD: Color = [170, 132, 88];

/* ---------- kitchens ---------- */

/* On the stove, which is a box of its own. See wallFurniture.ts. */
const STOVE_TOP = 0.33;

/* A pot of soup, with the gas on. Nothing at all when nobody has cooked here for a long time. */
export function pot(isCold: boolean, time: number): Model {
  if (isCold) return { parts: [] };
  const enamel: Color = [196, 72, 58];
  const flames = Array.from({ length: 8 }, (_, index) => {
    const angle = (index / 8) * Math.PI * 2;
    const height = 0.016 + Math.sin(time * 9 + index * 2) * 0.004;
    const at: Vector = [Math.cos(angle) * 0.055, Math.sin(angle) * 0.055, STOVE_TOP + 0.012];
    return ball(at, [0.009, 0.009, height], [90, 170, 255], { glow: 1 });
  });
  const lid = Math.sin(time * 5) * 0.03;
  const parts = [
    ...flames,
    tube([0, 0, STOVE_TOP + 0.025], [0, 0, STOVE_TOP + 0.13], 0.088, enamel),
    ...turned([tube([0, 0, 0.132], [0, 0, 0.142], 0.092, WHITE), ball([0, 0, 0.156], 0.014, BLACK)], { roll: lid }).map(
      (part) => ({ ...part, at: [part.at[0], part.at[1], part.at[2] + STOVE_TOP] as Vector }),
    ),
    ...[-1, 1].map((side) => box([side * 0.105, 0, STOVE_TOP + 0.09], [0.035, 0.03, 0.012], BLACK)),
  ];
  return { parts };
}

const TABLE_TOP = 0.27;

/* A tablecloth, a cup and a bowl. The middle is free, because the key can lie there. */
export function kitchenTable(): Model {
  const cloth: Painter = (face, across, down) => {
    const size = face === "top" ? 9 : 2;
    const isWhite = (Math.floor(across * 9) + Math.floor(down * size)) % 2 === 0;
    return face === "bottom" ? null : { color: isWhite ? WHITE : [186, 74, 62], brightness: 0.95 };
  };
  const legs = [-0.27, 0.27].flatMap((x) => [-0.2, 0.2].map((y) => tube([x, y, 0], [x, y, 0.25], 0.016, WOOD)));
  const parts = [
    ...legs,
    box([0, 0, 0.22], [0.64, 0.5, 0.05], WHITE, { paint: cloth }),
    tube([-0.24, -0.15, TABLE_TOP], [-0.24, -0.15, 0.34], 0.03, WHITE, { isOpen: true }),
    tube([0.22, 0.14, TABLE_TOP], [0.22, 0.14, 0.312], 0.04, WHITE, { endRadius: 0.072, isOpen: true }),
    tube([0.29, -0.12, 0.274], [0.24, 0.03, 0.274], 0.005, STEEL),
  ];
  return { parts, shadow: 0.4 };
}

/* It lies on the kitchen table. */
export function key(): Model {
  const ring = Array.from({ length: 10 }, (_, index): Vector => {
    const angle = (index / 9) * Math.PI * 2;
    return [-0.08 + Math.cos(angle) * 0.042, Math.sin(angle) * 0.042, 0];
  });
  const parts = [
    ...line(ring, 0.008, GOLD),
    tube([-0.038, 0, 0], [0.1, 0, 0], 0.01, GOLD),
    box([0.085, -0.02, -0.007], [0.014, 0.034, 0.014], GOLD),
    box([0.055, -0.016, -0.007], [0.014, 0.026, 0.014], GOLD),
  ];
  return { parts: moved(turned(parts, { yaw: 0.5 }), [0, 0, TABLE_TOP + 0.014]) };
}

export function radiator(): Model {
  const iron: Color = [186, 180, 166];
  const ribs = Array.from({ length: 8 }, (_, index) => {
    const x = (index - 3.5) * 0.07;
    return box([x, 0, 0.03], [0.045, 0.1, 0.26], iron);
  });
  const pipes = [0.07, 0.25].map((z) => tube([-0.3, 0, z], [0.3, 0, z], 0.02, iron));
  return { parts: [...ribs, ...pipes], shadow: 0.3 };
}

/* ---------- somebody's things, in a basement ---------- */

/* A sheet, a shirt and two socks. There is no wind down here. */
export function laundry(time: number): Model {
  const sway = (offset: number) => Math.sin(time * 0.9 + offset) * 0.16;
  const line0 = 0.86;
  const hang = (parts: Part[], x: number, offset: number) => {
    return moved(turned(parts, { pitch: sway(offset) }), [x, 0, line0]);
  };
  const drum: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const x = across - 0.5;
    const y = down - 0.56;
    const fromMiddle = Math.hypot(x, y * 0.9);
    if (fromMiddle < 0.21) {
      const isShirt = Math.sin(Math.atan2(y, x) * 2 + time * 3) > 0.55;
      return { color: isShirt ? [120, 160, 190] : BLACK, brightness: 1 };
    }
    if (fromMiddle < 0.27) return { color: STEEL, brightness: 0.9 };
    const isKnob = down < 0.16 && down > 0.07 && ((across > 0.12 && across < 0.2) || (across > 0.26 && across < 0.34));
    return isKnob ? { color: BLACK, brightness: 1 } : null;
  };
  const shirt: Color = [112, 146, 176];
  const parts = [
    tube([-0.68, 0, line0], [0.68, 0, line0], 0.006, STEEL),
    ...hang([box([0, 0, -0.44], [0.46, 0.012, 0.44], WHITE)], -0.38, 0),
    ...hang(
      [
        box([0, 0, -0.33], [0.22, 0.03, 0.31], shirt),
        ...turned([box([-0.15, 0, -0.17], [0.1, 0.028, 0.16], shirt)], { roll: 0.35 }),
        ...turned([box([0.15, 0, -0.17], [0.1, 0.028, 0.16], shirt)], { roll: -0.35 }),
      ],
      0.14,
      1.1,
    ),
    ...hang([box([0, 0, -0.15], [0.05, 0.02, 0.15], WHITE), box([0.02, 0, -0.17], [0.09, 0.02, 0.04], WHITE)], 0.42, 2),
    ...hang(
      [box([0, 0, -0.15], [0.05, 0.02, 0.15], WHITE), box([0.02, 0, -0.17], [0.09, 0.02, 0.04], WHITE)],
      0.55,
      2.6,
    ),
    box([0.1, -0.12, 0], [0.4, 0.36, 0.4], WHITE, { paint: drum }),
    ball([0.26, 0.065, 0.365], 0.012, GREEN, { glow: 1 }),
  ];
  return { parts, shadow: 0.5 };
}

const TRACK = { x: 0.44, y: 0.2, top: 0.32 };

/* It goes round and round. Somebody has built a bus stop next to it. */
export function modelRailway(time: number): Model {
  const board: Painter = (face, across, down) => {
    if (face !== "top") return null;
    const x = (across - 0.5) * 1.1;
    const y = (down - 0.5) * 0.6;
    const onTrack = Math.hypot(x / TRACK.x, y / TRACK.y);
    if (Math.abs(onTrack - 1) < 0.045) return { color: STEEL, brightness: 0.8 };
    if (Math.abs(onTrack - 1) < 0.13) return { color: DARK_WOOD, brightness: 0.8 };
    return { color: [84, 122, 74], brightness: 0.85 };
  };
  const wagons = [0, 1, 2, 3].flatMap((index) => {
    const angle = time * 0.8 - index * 0.36;
    const at: Vector = [Math.cos(angle) * TRACK.x, Math.sin(angle) * TRACK.y, TRACK.top + 0.008];
    const heading = Math.atan2(Math.cos(angle) * TRACK.y, -Math.sin(angle) * TRACK.x);
    const color = index === 0 ? RED : ([70, 92, 120] as Color);
    const wagon = [box([0, 0, 0], [0.11, 0.045, 0.045], color)];
    if (index === 0) {
      wagon.push(box([-0.03, 0, 0.045], [0.045, 0.045, 0.026], color));
      wagon.push(tube([0.03, 0, 0.045], [0.03, 0, 0.075], 0.009, BLACK));
      wagon.push(ball([0.057, 0, 0.024], 0.008, AMBER, { glow: 1.2 }));
    }
    return moved(turned(wagon, { yaw: heading }), at);
  });
  const stop = [
    ...[-0.07, 0.07].map((x) => box([x, -0.02, 0], [0.008, 0.06, 0.09], IRON)),
    box([0, -0.02, 0.09], [0.17, 0.09, 0.01], RED),
    box([0, 0, 0.022], [0.1, 0.02, 0.008], WOOD),
  ];
  const legs = [-0.5, 0.5].flatMap((x) => [-0.24, 0.24].map((y) => tube([x, y, 0], [x, y, 0.28], 0.02, WOOD)));
  const table = box([0, 0, 0.28], [1.1, 0.6, 0.04], WOOD, { paint: board });
  const parts = [...legs, table, ...moved(stop, [0.08, 0.02, TRACK.top]), ...wagons];
  return { parts, shadow: 0.6 };
}

/* A bedsheet with a picture on it: somebody with a flashlight, seen from behind. Five chairs, and nobody. */
export function cinema(time: number): Model {
  const flicker = 0.78 + (Math.sin(time * 5) + Math.sin(time * 7.3)) * 0.06;
  const film: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const isHead = Math.hypot((across - 0.5) / 0.07, (down - 0.34) / 0.15) < 1;
    const isBody = down > 0.5 && Math.abs(across - 0.5) < 0.13 + (down - 0.5) * 0.14;
    if (isHead || isBody) return { color: BLACK, brightness: 0.9 };
    const isBeam = across > 0.62 && Math.abs(down - 0.6) < (across - 0.62) * 0.7;
    return { color: [226, 232, 244], brightness: isBeam ? flicker + 0.2 : flicker, glows: true };
  };
  const chairs = [-0.5, -0.25, 0, 0.25, 0.5].flatMap((x) => {
    return moved(turned(resized(chairParts(), 0.56), { yaw: Math.PI }), [x, 0.4, 0]);
  });
  const parts = [
    ...[-0.62, 0.62].map((x) => tube([x, -0.1, 0], [x, -0.1, 0.92], 0.014, WOOD)),
    box([0, -0.1, 0.36], [1.2, 0.012, 0.54], WHITE, { paint: film }),
    ...chairs,
  ];
  return { parts, shadow: 0.6 };
}

/* Older than the house. Somebody keeps it in tune. */
export function piano(): Model {
  const wood: Color = [104, 62, 46];
  const keys: Painter = (face, across, down) => {
    if (face !== "top" && face !== "front") return null;
    const key = across * 22;
    const isBlack = face === "top" && down < 0.6 && [0, 1, 3, 4, 5].includes(Math.floor(key) % 7) && key % 1 > 0.62;
    if (isBlack) return { color: BLACK, brightness: 1 };
    return { color: WHITE, brightness: key % 1 < 0.08 ? 0.3 : 0.95 };
  };
  const notes: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const isStave = (down * 11) % 1 < 0.2;
    const isNote = chance(Math.floor(across * 14), Math.floor(down * 11)) > 0.72;
    return isStave || isNote ? { color: BLACK, brightness: 1 } : null;
  };
  const sheets = [-0.11, 0.11].map((x) => box([x, 0.02, 0.41], [0.19, 0.01, 0.15], WHITE, { paint: notes }));
  const stool = [
    tube([0, 0.42, 0], [0, 0.42, 0.18], 0.022, wood),
    tube([0, 0.42, 0.18], [0, 0.42, 0.205], 0.1, BLACK),
    tube([0, 0.42, 0], [0, 0.42, 0.015], 0.09, wood),
  ];
  const parts = [
    box([0, -0.1, 0], [0.96, 0.2, 0.6], wood),
    box([0, -0.1, 0.6], [1, 0.24, 0.02], DARK_WOOD),
    box([0, 0.09, 0.26], [0.96, 0.2, 0.03], wood),
    box([0, 0.1, 0.29], [0.84, 0.13, 0.018], WHITE, { paint: keys }),
    ...[-0.44, 0.44].map((x) => box([x, 0.13, 0], [0.05, 0.05, 0.27], wood)),
    ...sheets,
    ...[-0.05, 0.05].map((x) => box([x, 0.03, 0.02], [0.03, 0.08, 0.01], GOLD)),
    ...stool,
  ];
  return { parts, shadow: 0.6 };
}

interface CatPlace {
  x: number;
  y: number;
  z: number;
  color: Color;
  yaw: number;
}

const CATS: CatPlace[] = [
  { x: -0.48, y: 0, z: 0.36, color: [120, 118, 116], yaw: 0.2 },
  { x: -0.14, y: 0, z: 0.36, color: [44, 42, 46], yaw: -0.3 },
  { x: 0.2, y: 0, z: 0.36, color: [206, 200, 190], yaw: 0.1 },
  { x: 0.5, y: 0, z: 0.36, color: [178, 112, 62], yaw: -0.4 },
  { x: -0.34, y: 0.12, z: 0, color: [198, 130, 74], yaw: 0.5 },
  { x: 0.02, y: 0.2, z: 0, color: [96, 92, 90], yaw: -0.2 },
  { x: 0.36, y: 0.1, z: 0, color: [36, 36, 40], yaw: 0.3 },
];

function cat({ x, y, z, color, yaw }: CatPlace, areEyesShut: boolean): Part[] {
  const eyes = [-0.02, 0.02].map((side) => {
    const size: Vector = [0.009, 0.005, areEyesShut ? 0.0015 : 0.009];
    return ball([side, 0.092, 0.118], size, GREEN, { glow: areEyesShut ? 0.1 : 1.1 });
  });
  const ears = [-0.028, 0.028].map((side) => {
    return tube([side, 0.055, 0.138], [side * 1.2, 0.055, 0.178], 0.018, color, { endRadius: 0.002 });
  });
  const parts = [
    ball([0, -0.02, 0.055], [0.062, 0.095, 0.055], color),
    ball([0, 0.055, 0.112], [0.045, 0.042, 0.04], color),
    ...ears,
    ...eyes,
    ...line(
      [
        [0.03, -0.1, 0.03],
        [0.09, -0.06, 0.02],
        [0.1, 0.02, 0.018],
      ],
      0.014,
      color,
    ),
  ];
  return moved(turned(parts, { yaw }), [x, y, z]);
}

/* All on the warm pipe and under it. Sometimes they blink, one after the other. */
export function cats(time: number): Model {
  const all = CATS.flatMap((place, index) => cat(place, (time + index * 0.9) % 4.6 < 0.35));
  const pipe = [
    tube([-0.7, 0, 0.29], [0.7, 0, 0.29], 0.07, STEEL),
    ...[-0.6, 0.6].map((x) => box([x, 0, 0], [0.05, 0.05, 0.23], IRON)),
  ];
  return { parts: [...pipe, ...all], shadow: 0.6 };
}

/* A sled, a box with two cups on it, and a suitcase. It's packed. */
export function suitcase(): Model {
  const leather: Color = [142, 92, 58];
  const straps: Painter = (face, across) => {
    const isStrap = Math.abs(Math.abs(across - 0.5) - 0.27) < 0.035;
    return isStrap && face !== "left" && face !== "right" ? { color: DARK_WOOD, brightness: 0.8 } : null;
  };
  const cup = (x: number, y: number) => tube([x, y, 0.2], [x, y, 0.27], 0.028, WHITE, { isOpen: true });
  const case0 = [
    box([0, 0, 0], [0.42, 0.13, 0.3], leather, { paint: straps }),
    ...line(
      [
        [-0.06, 0, 0.3],
        [-0.05, 0, 0.33],
        [0.05, 0, 0.33],
        [0.06, 0, 0.3],
      ],
      0.009,
      DARK_WOOD,
    ),
    ...[-0.13, 0.13].map((x) => box([x, 0.066, 0.2], [0.03, 0.01, 0.03], GOLD)),
  ];
  const sled = [
    ...[-0.06, 0, 0.06].map((x) => box([x, 0, 0.09], [0.04, 0.4, 0.014], RED)),
    ...[-0.07, 0.07].map((x) => tube([x, -0.2, 0.012], [x, 0.22, 0.012], 0.01, STEEL)),
  ];
  const parts = [
    ...moved(turned(case0, { yaw: -0.18 }), [0.02, 0.06, 0]),
    box([0.38, 0, 0], [0.24, 0.24, 0.2], CARDBOARD),
    cup(0.33, 0.02),
    cup(0.43, 0.04),
    /* Leaning against the wall. */
    ...moved(turned(sled, { pitch: 1.25 }), [-0.38, -0.08, 0.2]),
  ];
  return { parts, shadow: 0.55 };
}

/* Pickles, plums, and something from 1994. */
export function shelf(seed: number): Model {
  const jars = [0.03, 0.23, 0.43].flatMap((z, row) => {
    return [-0.2, -0.07, 0.06, 0.19].flatMap((x, column): Part[] => {
      if (chance(seed, row * 4 + column) < 0.22) return [];
      const colors: Color[] = [
        [104, 138, 66],
        [118, 46, 62],
        [186, 122, 48],
        [150, 56, 40],
      ];
      const color = colors[Math.floor(chance(seed, row * 4 + column + 20) * colors.length)];
      const y = around(seed, row * 4 + column + 40) * 0.03;
      return [tube([x, y, z], [x, y, z + 0.1], 0.042, color), tube([x, y, z + 0.1], [x, y, z + 0.115], 0.038, GOLD)];
    });
  });
  const parts = [
    ...[-0.29, 0.29].map((x) => box([x, 0, 0], [0.02, 0.2, 0.62], WOOD)),
    ...[0.01, 0.21, 0.41, 0.6].map((z) => box([0, 0, z], [0.58, 0.2, 0.018], WOOD)),
    ...jars,
  ];
  return { parts, shadow: 0.36 };
}

export function boxes(seed: number): Model {
  const tape: Painter = (face, across) => {
    const isTape = Math.abs(across - 0.5) < 0.07 && face !== "left" && face !== "right";
    return isTape ? { color: [206, 176, 122], brightness: 0.95 } : null;
  };
  const crate = (at: Vector, size: Vector, yaw: number) => {
    return turned([box(at, size, CARDBOARD, { paint: tape })], { yaw, around: at });
  };
  const parts = [
    ...crate([-0.17, 0, 0], [0.3, 0.28, 0.21], 0.1),
    ...crate([0.18, 0.02, 0], [0.3, 0.26, 0.21], -0.15),
    ...crate([0, 0, 0.21], [0.3, 0.26, 0.19], around(seed, 1) * 0.5),
  ];
  return { parts, shadow: 0.42 };
}

export function bicycle(): Model {
  const frame: Color = [168, 74, 66];
  const wheel = (x: number) => {
    const rim = Array.from({ length: 13 }, (_, index): Vector => {
      const angle = (index / 12) * Math.PI * 2;
      return [x + Math.cos(angle) * 0.14, 0, 0.15 + Math.sin(angle) * 0.14];
    });
    const spokes = [0, 1, 2, 3].map((index) => {
      const angle = (index / 4) * Math.PI;
      const end: Vector = [Math.cos(angle) * 0.13, 0, Math.sin(angle) * 0.13];
      return tube([x - end[0], 0, 0.15 - end[2]], [x + end[0], 0, 0.15 + end[2]], 0.0035, STEEL);
    });
    return [...line(rim, 0.013, BLACK), ...spokes];
  };
  const bars = [
    ...line(
      [
        [-0.22, 0, 0.15],
        [-0.02, 0, 0.13],
        [0.16, 0, 0.33],
        [-0.08, 0, 0.33],
        [-0.22, 0, 0.15],
      ],
      0.011,
      frame,
    ),
    tube([-0.02, 0, 0.13], [-0.09, 0, 0.37], 0.011, frame),
    tube([0.22, 0, 0.15], [0.15, 0, 0.39], 0.011, frame),
    tube([0.15, -0.09, 0.4], [0.15, 0.09, 0.4], 0.01, STEEL),
    ball([-0.1, 0, 0.385], [0.055, 0.03, 0.016], BLACK),
  ];
  return { parts: turned([...wheel(-0.22), ...wheel(0.22), ...bars], { pitch: 0.12 }), shadow: 0.34 };
}

/* ---------- the vault ---------- */

/* Four digits. There are ten thousand numbers. */
export function keypad(isOpen: boolean): Model {
  const face0: Painter = (face, across, down) => {
    if (face !== "front") return null;
    if (down > 0.08 && down < 0.26 && across > 0.12 && across < 0.88) {
      const isDigit = (across * 6) % 1 < 0.45 && down > 0.12 && down < 0.22;
      return { color: isDigit ? (isOpen ? GREEN : [255, 58, 48]) : BLACK, brightness: 1, glows: isDigit };
    }
    const x = (across * 3) % 1;
    const y = ((down - 0.32) * 6) % 1;
    const isKey = down > 0.32 && x > 0.22 && x < 0.78 && y > 0.22 && y < 0.8;
    return isKey ? { color: WHITE, brightness: 0.85 } : null;
  };
  return { parts: [box([0, 0, 0.32], [0.3, 0.06, 0.44], [104, 112, 122], { paint: face0 })] };
}

/* A server rack that somebody drove a sword through. */
export function swordInRack(hasSword: boolean): Model {
  const units: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const inUnit = (down * 4) % 1;
    if (inUnit < 0.1) return { color: BLACK, brightness: 1 };
    const isLamp = across > 0.05 && across < 0.09 && inUnit > 0.4 && inUnit < 0.7;
    if (isLamp) return { color: GREEN, brightness: 1, glows: true };
    return across > 0.16 && across < 0.8 && (across * 18) % 1 < 0.35 ? { color: BLACK, brightness: 1.4 } : null;
  };
  const steel: Color = [255, 150, 206];
  const sword = [
    box([0, 0, 0.62], [0.09, 0.024, 0.46], steel, { glow: 0.75 }),
    box([0, 0, 1.04], [0.4, 0.05, 0.05], GOLD),
    ...[-0.2, 0.2].map((x) => ball([x, 0, 1.065], 0.034, steel, { glow: 1 })),
    tube([0, 0, 1.09], [0, 0, 1.32], 0.024, DARK_WOOD),
    ball([0, 0, 1.36], 0.042, GOLD),
  ];
  const parts = [box([0, 0, 0], [0.96, 0.42, 0.66], [92, 98, 110], { paint: units }), ...(hasSword ? sword : [])];
  return { parts, shadow: 0.6 };
}
