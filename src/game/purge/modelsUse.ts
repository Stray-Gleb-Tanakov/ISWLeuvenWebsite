/* 3D models of everything the player can use, take or break: items, lockers, terminals, phones, lifts and cameras. */

import { ball, box, moved, tube, turned, type Model, type Painter, type Part, type Vector } from "./model";
import { around, chance, line } from "./modelsOffice";
import { STAIRS } from "./propDrawings";
import type { Color } from "./screen";

const WHITE: Color = [220, 222, 216];
const BLACK: Color = [18, 19, 22];
const PLASTIC: Color = [58, 62, 70];
const STEEL: Color = [168, 174, 180];
const IRON: Color = [122, 130, 138];
const RED: Color = [214, 52, 44];
const CYAN: Color = [90, 226, 240];
const GREEN: Color = [96, 240, 130];
const FIRST_AID: Color = [36, 176, 92];
const AMBER: Color = [255, 186, 66];
const PAPER: Color = [214, 210, 194];

/* ---------- items ---------- */

/* The cross is green, because a red one belongs to the Red Cross. */
export function medkit(): Model {
  const cross: Painter = (face, across, down) => {
    if (!["front", "back", "top"].includes(face)) return null;
    const x = Math.abs(across - 0.5) * 0.34;
    const y = Math.abs(down - 0.5) * (face === "top" ? 0.16 : 0.2);
    const isCross = (x < 0.02 && y < 0.062) || (y < 0.02 && x < 0.062);
    return isCross ? { color: FIRST_AID, brightness: 0.95, glows: true } : null;
  };
  const parts = [
    box([0, 0, 0], [0.34, 0.16, 0.2], WHITE, { paint: cross }),
    box([0, 0, 0.098], [0.344, 0.164, 0.008], PLASTIC),
    ...line(
      [
        [-0.06, 0, 0.2],
        [-0.05, 0, 0.235],
        [0.05, 0, 0.235],
        [0.06, 0, 0.2],
      ],
      0.009,
      PLASTIC,
    ),
  ];
  return { parts, shadow: 0.22 };
}

export function staples(): Model {
  const label: Painter = (face, across, down) => {
    if (face === "front" && across > 0.2 && across < 0.8 && down > 0.25 && down < 0.75) {
      const isText = (across * 13) % 1 < 0.5 && down > 0.4 && down < 0.6;
      return { color: isText ? BLACK : PAPER, brightness: 0.95 };
    }
    if (face === "top") return { color: STEEL, brightness: (across * 30) % 1 < 0.4 ? 0.45 : 1 };
    return null;
  };
  const lid = turned([box([0, 0, 0], [0.3, 0.15, 0.012], [176, 44, 40])], { pitch: 1.9 });
  const parts = [box([0, 0, 0], [0.3, 0.15, 0.1], [176, 44, 40], { paint: label }), ...moved(lid, [0, -0.1, 0.165])];
  return { parts, shadow: 0.2 };
}

export function toner(): Model {
  const parts = [
    box([0, 0, 0], [0.38, 0.13, 0.09], PLASTIC),
    tube([-0.19, 0.02, 0.1], [0.19, 0.02, 0.1], 0.05, [70, 74, 82]),
    box([0, 0.067, 0.03], [0.32, 0.006, 0.025], CYAN, { glow: 0.95 }),
    tube([-0.215, 0.02, 0.1], [-0.19, 0.02, 0.1], 0.03, [40, 42, 48]),
    tube([0.19, 0.02, 0.1], [0.215, 0.02, 0.1], 0.03, [40, 42, 48]),
  ];
  return { parts, shadow: 0.24 };
}

export function router(time: number): Model {
  const lights: Painter = (face, across, down) => {
    if (face !== "front" || down < 0.35 || down > 0.65) return null;
    const lamp = Math.floor(across * 9);
    if ((across * 9) % 1 < 0.4 || lamp < 1 || lamp > 6) return null;
    const isOn = Math.sin(time * (2 + lamp * 0.6) + lamp) > -0.2;
    return { color: CYAN, brightness: isOn ? 1 : 0.2, glows: true };
  };
  const antennas = [-0.11, 0, 0.11].map((x) => tube([x, -0.07, 0.05], [x * 1.25, -0.09, 0.3], 0.01, PLASTIC));
  return { parts: [box([0, 0, 0.012], [0.32, 0.2, 0.05], [58, 92, 110], { paint: lights }), ...antennas], shadow: 0.2 };
}

export function vest(): Model {
  const color: Color = [96, 108, 76];
  const pockets: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const isLabel = across > 0.26 && across < 0.74 && down > 0.24 && down < 0.38;
    if (isLabel) return { color: PAPER, brightness: 0.8 };
    const inPocket = (across * 3) % 1;
    const isAtSide = inPocket < 0.08 || inPocket > 0.92;
    const isAtEnd = Math.abs(down - 0.56) < 0.02 || Math.abs(down - 0.92) < 0.02;
    const isSeam = down > 0.52 && (isAtSide || isAtEnd);
    return isSeam ? { color, brightness: 0.45 } : null;
  };
  const straps = [-0.13, 0.13].map((x) => box([x, 0, 0.29], [0.07, 0.16, 0.05], color));
  const parts = [
    box([0, 0.06, 0], [0.38, 0.05, 0.3], color, { paint: pockets }),
    box([0, -0.06, 0], [0.38, 0.05, 0.3], color),
    ...straps,
  ];
  return { parts, shadow: 0.24 };
}

export function battery(): Model {
  const level: Painter = (face, across, down) => {
    if (face !== "side") return null;
    if (down > 0.62 && down < 0.7) return { color: AMBER, brightness: 1, glows: true };
    const isBar = Math.abs(across - 0.5) < 0.13 && down > 0.12 && down < 0.54 && (down * 14) % 1 > 0.3;
    return isBar ? { color: GREEN, brightness: 0.95, glows: true } : null;
  };
  const parts = [
    tube([0, 0, 0], [0, 0, 0.24], 0.075, PLASTIC, { paint: level }),
    tube([0, 0, 0.24], [0, 0, 0.262], 0.03, STEEL),
  ];
  return { parts, shadow: 0.13 };
}

/* Glass with a wire in it that glows. */
export function fuse(time: number): Model {
  const wire: Painter = (face, across, down) => {
    if (face !== "side") return null;
    const zigzag = 0.5 + Math.abs(((down * 5) % 1) - 0.5) * 0.24 - 0.06;
    const isWire = Math.abs(across - zigzag) < 0.035;
    const glow = 0.62 + Math.sin(time * 2.1) * 0.12;
    return { color: isWire ? [255, 244, 210] : AMBER, brightness: isWire ? 1.1 : glow, glows: true };
  };
  const cap: Color = [186, 188, 184];
  const parts = [
    tube([0, 0, 0], [0, 0, 0.07], 0.062, cap),
    tube([0, 0, 0.07], [0, 0, 0.3], 0.048, AMBER, { paint: wire }),
    tube([0, 0, 0.3], [0, 0, 0.37], 0.062, cap),
  ];
  return { parts, shadow: 0.12 };
}

/* ---------- lockers ---------- */

const LOCKER: Color = [92, 118, 128];

const lockerDoor: Painter = (face, across, down) => {
  if (face !== "front") return null;
  const isSlot = across > 0.24 && across < 0.76 && down > 0.1 && down < 0.36 && (down * 15) % 1 < 0.42;
  if (isSlot) return { color: BLACK, brightness: 1 };
  if (across < 0.035 || across > 0.965 || down < 0.02 || down > 0.96) return { color: BLACK, brightness: 1.4 };
  const isHandle = across > 0.78 && across < 0.87 && down > 0.5 && down < 0.62;
  if (isHandle) return { color: STEEL, brightness: 1 };
  const isNumber = across > 0.4 && across < 0.6 && down > 0.42 && down < 0.47;
  return isNumber ? { color: PAPER, brightness: 0.8 } : null;
};

export function locker(isOpen: boolean): Model {
  const shelf = [
    box([0, 0, 0.66], [0.38, 0.3, 0.014], [70, 88, 96]),
    tube([-0.08, 0, 0.66], [-0.08, 0, 0.58], 0.006, STEEL),
  ];
  return { parts: [...lockerParts(isOpen), ...(isOpen ? shelf : [])], shadow: isOpen ? 0.4 : 0.36 };
}

/* Without anything in it. */
export function lockerParts(isOpen: boolean, hasHingeOnRight = false): Part[] {
  if (!isOpen) return [box([0, 0, 0], [0.42, 0.34, 0.88], LOCKER, { paint: lockerDoor })];
  const side = hasHingeOnRight ? 1 : -1;
  const door = box([side * -0.21, 0, 0], [0.42, 0.016, 0.86], LOCKER, { paint: lockerDoor });
  return [
    box([0, -0.16, 0], [0.42, 0.02, 0.88], [50, 64, 70]),
    box([-0.2, 0, 0], [0.02, 0.34, 0.88], LOCKER),
    box([0.2, 0, 0], [0.02, 0.34, 0.88], LOCKER),
    box([0, 0, 0.86], [0.42, 0.34, 0.02], LOCKER),
    box([0, 0, 0], [0.42, 0.34, 0.03], LOCKER),
    ...moved(turned([door], { yaw: side * -1.95 }), [side * 0.21, 0.17, 0.01]),
  ];
}

/* ---------- terminals and phones ---------- */

/* Lines of green text. The last one ends in a cursor. */
const textPainter = (isAlive: boolean, time: number): Painter => (face, across, down) => {
  if (face !== "front") return null;
  const x = (across - 0.1) / 0.8;
  const y = (down - 0.12) / 0.7;
  if (x < 0 || x > 1 || y < 0 || y > 1) return null;
  if (!isAlive) return { color: BLACK, brightness: 1 };
  const row = Math.floor(y * 7);
  const isInk = (y * 7) % 1 > 0.35;
  const length = 0.35 + chance(77, row) * 0.55;
  const isLetter = isInk && x < length && (x * 24) % 1 > 0.25 && chance(row + 5, Math.floor(x * 24)) > 0.2;
  const isCursor = row === 6 && x > length && x < length + 0.05 && isInk && time % 1.2 < 0.7;
  if (isLetter || isCursor) return { color: GREEN, brightness: 0.85, glows: true };
  return { color: [10, 34, 20], brightness: 0.8, glows: true };
};

const keyboard: Painter = (face, across, down) => {
  if (face !== "top" || across < 0.04 || across > 0.96) return null;
  const isGap = (across * 14) % 1 < 0.2 || (down * 4) % 1 < 0.2;
  return { color: isGap ? BLACK : [206, 208, 196], brightness: isGap ? 1 : 0.85 };
};

export function terminal(isAlive: boolean, time: number): Model {
  const color: Color = [142, 148, 132];
  const keys = turned([box([0, 0, 0], [0.44, 0.15, 0.024], color, { paint: keyboard })], { pitch: -0.14 });
  const parts = [
    box([0, 0, 0], [0.32, 0.32, 0.035], PLASTIC),
    box([0, -0.03, 0.03], [0.09, 0.09, 0.4], PLASTIC),
    box([0, 0, 0.42], [0.54, 0.46, 0.028], IRON),
    ...moved(keys, [0, 0.14, 0.462]),
    box([0, -0.05, 0.45], [0.2, 0.18, 0.03], PLASTIC),
    box([0, -0.02, 0.48], [0.44, 0.17, 0.36], color, { paint: textPainter(isAlive, time) }),
    box([0, -0.15, 0.52], [0.32, 0.12, 0.27], color),
    ball([0.17, 0.068, 0.505], 0.009, isAlive ? GREEN : RED, { glow: isAlive ? 1 : 0.25 }),
  ];
  return { parts, shadow: 0.34 };
}

export type PhoneState = "waiting" | "ringing" | "dead";

export function phone(state: PhoneState, isLightOn: boolean): Model {
  const color: Color = [158, 60, 50];
  const handset = [
    tube([-0.09, 0, 0], [0.09, 0, 0], 0.018, BLACK),
    ball([-0.1, 0, -0.018], [0.03, 0.028, 0.03], BLACK),
    ball([0.1, 0, -0.018], [0.03, 0.028, 0.03], BLACK),
  ];
  const isHanging = state === "dead";
  const where: Vector = isHanging ? [0.17, 0.06, 0.2] : [0, 0.05, 0.72];
  const cord = isHanging
    ? line(
        [
          [0.08, 0.06, 0.5],
          [0.14, 0.07, 0.42],
          [0.17, 0.06, 0.3],
        ],
        0.007,
        BLACK,
      )
    : [];
  const dial = Array.from({ length: 10 }, (_, index) => {
    const angle = 0.6 + (index / 11) * Math.PI * 2;
    return ball([Math.cos(angle) * 0.046, 0.092, 0.57 + Math.sin(angle) * 0.046], 0.009, BLACK);
  });
  const parts = [
    tube([0, 0, 0], [0, 0, 0.03], 0.14, PLASTIC),
    tube([0, 0, 0.03], [0, 0, 0.46], 0.028, IRON),
    box([0, 0, 0.45], [0.24, 0.14, 0.24], color),
    tube([0, 0.07, 0.57], [0, 0.086, 0.57], 0.066, [212, 206, 190]),
    ...dial,
    ...[-0.07, 0.07].map((x) => box([x, 0.04, 0.68], [0.022, 0.03, 0.03], STEEL)),
    ...moved(isHanging ? turned(handset, { roll: Math.PI / 2 }) : handset, where),
    ...cord,
    ball([0, -0.02, 0.715], 0.02, AMBER, { glow: isLightOn ? 1.4 : 0.12 }),
  ];
  return { parts, shadow: 0.2 };
}

/* ---------- ways out ---------- */

const LIFT: Color = [126, 132, 140];

export function lift(isOpen: boolean): Model {
  const slats: Painter = (face, across) => {
    return face === "front" && (across * 4) % 1 < 0.08 ? { color: BLACK, brightness: 1.5 } : null;
  };
  const inside: Painter = (_face, across, down) => {
    const edge = Math.min(across, 1 - across, down * 1.4) * 2;
    return { color: AMBER, brightness: 0.45 + Math.min(1, edge) * 0.5, glows: true };
  };
  const doorAt = isOpen ? 0.37 : 0.172;
  const parts = [
    box([-0.46, 0, 0], [0.1, 0.34, 1.02], LIFT),
    box([0.46, 0, 0], [0.1, 0.34, 1.02], LIFT),
    box([0, 0, 0.86], [1.02, 0.34, 0.2], LIFT),
    box([0, 0.172, 0.92], [0.12, 0.012, 0.06], isOpen ? GREEN : RED, { glow: 1.1 }),
    box([0, 0, 0], [0.84, 0.34, 0.018], IRON),
    isOpen
      ? box([0, -0.15, 0.018], [0.84, 0.02, 0.85], AMBER, { paint: inside })
      : box([0, -0.15, 0], [0.84, 0.02, 0.86], BLACK),
    box([-doorAt, 0.05, 0.018], [isOpen ? 0.12 : 0.34, 0.03, 0.845], [146, 152, 160], { paint: slats }),
    box([doorAt, 0.05, 0.018], [isOpen ? 0.12 : 0.34, 0.03, 0.845], [146, 152, 160], { paint: slats }),
    box([0.46, 0.176, 0.44], [0.05, 0.014, 0.1], PLASTIC),
    ball([0.46, 0.184, 0.5], 0.012, isOpen ? GREEN : RED, { glow: 1 }),
  ];
  return { parts, shadow: 0.55 };
}

/* The way back up, with a green sign over it. */
export function stairs(): Model {
  const sign: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const row = STAIRS[Math.min(6, Math.floor(down * 7))].slice(2, 19);
    const letter = row[Math.min(16, Math.floor(across * 17))];
    if (letter === "e") return { color: [232, 236, 244], brightness: 1, glows: true };
    return { color: [40, 170, 84], brightness: 0.7, glows: true };
  };
  const steps = Array.from({ length: 6 }, (_, step) => {
    const stone: Color = [118 - step * 9, 124 - step * 9, 130 - step * 9];
    return box([0, 0.24 - step * 0.09, 0], [0.8, 0.09, 0.07 + step * 0.14], stone);
  });
  const parts = [
    ...steps,
    box([-0.46, 0, 0], [0.12, 0.62, 1.08], LIFT),
    box([0.46, 0, 0], [0.12, 0.62, 1.08], LIFT),
    box([0, 0, 1.02], [1.04, 0.62, 0.06], LIFT),
    box([0, 0.3, 1.1], [0.84, 0.05, 0.26], [40, 170, 84], { paint: sign }),
  ];
  return { parts, shadow: 0.6 };
}

/* ---------- cameras and ventilators ---------- */

/* Its middle is at 0. lamp is how bright the light is, from 0 to 1.5. */
export function securityCamera(isBroken: boolean, lamp: number): Model {
  const color: Color = [164, 170, 178];
  const head: Part[] = [
    box([0, 0, -0.05], [0.13, 0.27, 0.1], color),
    box([0, 0.02, 0.05], [0.15, 0.31, 0.012], [120, 126, 134]),
    tube([0, 0.13, 0], [0, 0.17, 0], 0.04, BLACK),
    ball([0, 0.165, 0], [0.026, 0.014, 0.026], RED, { glow: Math.max(0.04, lamp) }),
  ];
  const arm = line(
    [
      [0, -0.06, 0.05],
      [0, -0.12, 0.16],
      [0, -0.2, 0.17],
    ],
    0.018,
    IRON,
  );
  return { parts: [...turned(head, { pitch: isBroken ? -1.15 : -0.2, roll: isBroken ? 0.4 : 0 }), ...arm] };
}

/* A ring with blades in it. Its middle is at 0, and it blows out of its front. */
export function ventilator(turnedBy: number, lamp: number): Model {
  const blades = Array.from({ length: 5 }, (_, index) => {
    const blade = turned([box([0, 0, 0.12], [0.24, 0.016, 0.62], [108, 118, 126])], { yaw: 0.42 });
    return turned(blade, { roll: turnedBy + (index / 5) * Math.PI * 2 });
  }).flat();
  const ring = Array.from({ length: 16 }, (_, index) => {
    const angle = (index / 16) * Math.PI * 2;
    const piece = box([0, 0, 0.8], [0.36, 0.3, 0.07], index % 2 ? [118, 128, 136] : [92, 102, 110]);
    return turned([piece], { roll: angle });
  }).flat();
  const bars = [0, Math.PI / 2].flatMap((roll) => turned([box([0, -0.12, -0.8], [0.035, 0.03, 1.6], IRON)], { roll }));
  const parts = [...bars, ...ring, ...blades, ball([0, 0.03, 0], [0.13, 0.08, 0.13], PLASTIC)];
  return { parts: [...parts, ball([0, 0.1, 0], [0.045, 0.03, 0.045], RED, { glow: lamp })] };
}

/* ---------- in the air ---------- */

/* Turns head over heels, around its middle. */
export function tumbling({ parts }: Model, spin: number): Model {
  return { parts: turned(parts, { pitch: spin, roll: spin * 0.6, around: [0, 0, 0.35] }) };
}

/* ---------- what is left of a robot ---------- */

export function wreck(color: Color, width: number, seed: number): Model {
  const parts: Part[] = [];
  for (let index = 0; index < 9; index++) {
    const size = width * (0.12 + chance(seed, index) * 0.22);
    const at: Vector = [around(seed, index + 10) * width * 0.36, around(seed, index + 20) * width * 0.28, 0];
    const own: Color = index % 3 === 0 ? PLASTIC : color;
    const piece = box(at, [size, size * 0.8, size * 0.5], own);
    const turn = {
      yaw: chance(seed, index + 30) * 3,
      pitch: around(seed, index + 40) * 0.5,
      roll: around(seed, index + 50) * 0.5,
    };
    parts.push(...turned([piece], { ...turn, around: [at[0], at[1], size * 0.2] }));
  }
  const wire: Color = [150, 60, 48];
  parts.push(tube([-0.05, 0, 0.05], [width * 0.3, width * 0.2, 0.16], 0.008, wire));
  parts.push(tube([0.03, 0.02, 0.05], [-width * 0.25, width * 0.25, 0.12], 0.008, STEEL));
  return { parts, shadow: width * 0.5 };
}
