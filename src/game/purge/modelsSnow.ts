/* 3D models of the robots that only live where it's cold. */

import { ball, box, moved, plus, tube, turned, type Model, type Painter, type Part, type Vector } from "./model";
import type { RobotLook } from "./modelsRobots";
import type { Color } from "./screen";

const BLACK: Color = [18, 19, 22];
const STEEL: Color = [178, 186, 194];
const IRON: Color = [98, 104, 112];
const RUBBER: Color = [34, 35, 40];
const SNOW: Color = [206, 220, 238];
const RED: Color = [255, 58, 48];
const AMBER: Color = [255, 186, 66];
const GREEN: Color = [96, 240, 130];
const CYAN: Color = [90, 226, 240];
const FLAME: Color = [110, 170, 255];
const HEADLIGHT: Color = [240, 240, 226];

/* All that can be seen of an auger as long as it's under the snow. swelling grows just before it comes up. */
export function snowHeap(swelling: number): Model {
  const size = 1 + swelling * 0.4;
  const parts = [
    ball([0, 0, 0], [0.46 * size, 0.42 * size, 0.24 * size], SNOW),
    ball([0.22, 0.1, 0], [0.24 * size, 0.22 * size, 0.15 * size], SNOW),
    ball([-0.24, -0.08, 0], [0.22 * size, 0.24 * size, 0.13 * size], SNOW),
  ];
  return { parts, shadow: 0.5 };
}

/* An ice drill, with the point up. */
export function auger({ color, lamp, age }: RobotLook): Model {
  const turns = 11;
  const blades = Array.from({ length: turns }, (_, index) => {
    const share = index / turns;
    const angle = index * 1.35 + age * 13;
    const radius = 0.21 * (1 - share * 0.72);
    const at: Vector = [Math.cos(angle) * radius * 0.5, Math.sin(angle) * radius * 0.5, 0.4 + share * 0.62];
    return ball(at, [radius, radius, 0.022], color);
  });
  const parts = [
    box([0, 0, 0.12], [0.32, 0.3, 0.24], [186, 92, 52]),
    ...[-0.08, 0.08].map((x) => box([x, 0.152, 0.22], [0.06, 0.012, 0.06], RED, { glow: lamp })),
    tube([0, 0, 0.0], [0, 0, 0.12], 0.3, IRON, { endRadius: 0.2 }),
    tube([0, 0, 0.36], [0, 0, 1.12], 0.045, STEEL, { endRadius: 0.006 }),
    ...blades,
  ];
  return { parts, shadow: 0.3 };
}

/* From the front there is mostly the blade, and at the back the salt. */
export function plow({ color, lamp, age }: RobotLook): Model {
  const stripes: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const isBlack = Math.floor(across * 7 + down * 1.6) % 2 === 0;
    return isBlack ? { color: BLACK, brightness: 1 } : { color: AMBER, brightness: 0.8 };
  };
  const glass: Painter = (face, across, down) => {
    if (down < 0.12 || down > 0.86 || across < 0.07 || across > 0.93) return null;
    if (face !== "front") return face === "top" ? null : { color: BLACK, brightness: 1.2 };
    const isEye = Math.abs(Math.abs(across - 0.5) - 0.24) < 0.08 && Math.abs(down - 0.5) < 0.14;
    return isEye ? { color: RED, brightness: lamp, glows: true } : { color: BLACK, brightness: 1.1 };
  };
  const wheels = [-0.36, 0.36].flatMap((x) => {
    return [-0.36, 0.22].map((y) => tube([x - 0.06, y, 0.15], [x + 0.06, y, 0.15], 0.15, RUBBER));
  });
  const turnLight = Math.max(0, Math.sin(age * 5));
  const parts = [
    box([0, -0.06, 0.16], [0.68, 1.06, 0.26], color),
    box([0, 0.08, 0.42], [0.6, 0.44, 0.4], color, { paint: glass }),
    box([0, -0.36, 0.42], [0.6, 0.42, 0.2], [140, 146, 152]),
    ball([0, -0.36, 0.6], [0.27, 0.18, 0.1], SNOW),
    tube([0.27, -0.12, 0.42], [0.27, -0.12, 0.98], 0.03, BLACK),
    tube([0, 0.08, 0.82], [0, 0.08, 0.92], 0.05, AMBER, { glow: 0.3 + turnLight * 0.9 }),
    ...[-0.22, 0.22].map((x) => ball([x, 0.48, 0.36], 0.055, HEADLIGHT, { glow: 1.1 })),
    ...[-0.25, 0.25].map((x) => box([x, -0.595, 0.3], [0.1, 0.02, 0.07], RED, { glow: 0.8 })),
    ...turned([box([0, 0, 0], [1.02, 0.05, 0.4], STEEL, { paint: stripes })], { pitch: -0.24 }).map((part) => {
      return moved([part], [0, 0.6, 0.03])[0];
    }),
    ...[-0.2, 0.2].map((x) => tube([x, 0.4, 0.22], [x, 0.6, 0.2], 0.03, IRON)),
    ...wheels,
  ];
  return { parts, shadow: 0.6 };
}

/* An old mobile phone with a rotor. It smiles, because it has been trained to. */
export function caller({ color, lamp, age }: RobotLook): Model {
  const front: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const isScreen = across > 0.14 && across < 0.86 && down > 0.1 && down < 0.5;
    if (isScreen) {
      const isEye = Math.abs(Math.abs(across - 0.5) - 0.16) < 0.06 && down > 0.18 && down < 0.29;
      const smile = 0.38 + (1 - ((across - 0.5) / 0.22) ** 2) * 0.06;
      const isMouth = Math.abs(across - 0.5) < 0.22 && Math.abs(down - smile) < 0.018;
      if (isEye || isMouth) return { color: BLACK, brightness: 1 };
      return { color: CYAN, brightness: Math.max(0.35, lamp * 0.8), glows: true };
    }
    const isKey = down > 0.56 && down < 0.93 && (across * 3.6) % 1 > 0.4 && (down * 10) % 1 > 0.4;
    if (!isKey) return null;
    return { color: down > 0.86 ? (across < 0.5 ? GREEN : RED) : STEEL, brightness: 0.95 };
  };
  const blade = (turn: number): Part => {
    const angle = age * 34 + turn;
    const end: Vector = [Math.cos(angle) * 0.24, Math.sin(angle) * 0.24, 0.56];
    return tube([-end[0], -end[1], 0.56], end, 0.009, STEEL);
  };
  const parts = [
    box([0, 0, 0], [0.25, 0.1, 0.48], color, { paint: front }),
    tube([0.1, 0, 0.48], [0.1, 0, 0.6], 0.012, BLACK),
    tube([0, 0, 0.48], [0, 0, 0.56], 0.018, BLACK),
    blade(0),
    blade(Math.PI / 2),
  ];
  return { parts };
}

/* Red enamel, and the gas is still on. */
export function kettle(look: RobotLook, isBoiling: boolean): Model {
  const { color, lamp, age, step, isWalking } = look;
  const shake = isBoiling ? Math.sin(age * 55) * 0.012 : 0;
  const legs = [0, 1, 2, 3].map((leg) => {
    const angle = Math.PI / 4 + (leg * Math.PI) / 2;
    const swing = isWalking ? Math.sin((step + leg) * Math.PI) * 0.05 : 0;
    const foot: Vector = [Math.cos(angle) * 0.19, Math.sin(angle) * 0.19 + swing, 0];
    return tube([Math.cos(angle) * 0.11, Math.sin(angle) * 0.11, 0.12], foot, 0.014, BLACK);
  });
  const flames = [0, 1, 2, 3, 4].map((flame) => {
    const angle = (flame / 5) * Math.PI * 2;
    const from: Vector = [Math.cos(angle) * 0.09, Math.sin(angle) * 0.09, 0.06];
    const height = 0.05 + Math.abs(Math.sin(age * 11 + flame * 2)) * 0.03;
    return tube(from, plus(from, [0, 0, height]), 0.016, FLAME, { endRadius: 0.002, glow: 1 });
  });
  const parts = [
    tube([0, 0, 0.12], [0, 0, 0.32], 0.17, color, { endRadius: 0.15 }),
    ball([0, 0, 0.32], [0.15, 0.15, 0.07], color),
    ball([0, 0, 0.4], 0.025, BLACK),
    tube([-0.13, 0.02, 0.22], [-0.25, 0.06, 0.36], 0.032, color, { endRadius: 0.018 }),
    tube([0.14, 0, 0.32], [0.24, 0, 0.3], 0.014, BLACK),
    tube([0.24, 0, 0.3], [0.22, 0, 0.17], 0.014, BLACK),
    ...[-0.055, 0.055].map((x) => ball([x, 0.15, 0.27], 0.022, AMBER, { glow: lamp })),
    box([0, 0.158, 0.17], [0.13, 0.02, 0.022], BLACK),
    ...legs,
    ...flames,
  ];
  return { parts: moved(parts, [shake, 0, 0]), shadow: 0.2 };
}

/* It hung on a wall for years. Now it wants a hug. */
export function walkingRadiator(look: RobotLook, isHugging: boolean): Model {
  const { color, lamp } = look;
  const stride = look.isWalking ? Math.sin(look.step * Math.PI) * 0.12 : 0;
  const ribs = Array.from({ length: 8 }, (_, index) => {
    return box([(index - 3.5) * 0.072, 0, 0.34], [0.05, 0.1, 0.3], color);
  });
  const pipes = [0.39, 0.6].map((z) => tube([-0.3, 0, z], [0.3, 0, z], 0.02, color));
  const legs = [-1, 1].flatMap((side) => {
    const foot = stride * side;
    const knee: Vector = [side * 0.19, foot * 0.5 + 0.05, 0.18];
    return [
      tube([side * 0.17, 0, 0.36], knee, 0.02, color),
      tube(knee, [side * 0.2, foot, 0.01], 0.017, color),
      box([side * 0.2, foot + 0.03, 0], [0.09, 0.14, 0.025], BLACK),
    ];
  });
  const arms = [-1, 1].flatMap((side) => {
    const elbow: Vector = [side * (isHugging ? 0.42 : 0.38), isHugging ? 0.16 : 0.04, 0.62];
    const hand: Vector = isHugging ? [side * 0.2, 0.42, 0.56] : [side * 0.36, 0.1, 0.84];
    const shoulder: Vector = [side * 0.29, 0, 0.56];
    return [tube(shoulder, elbow, 0.02, color), tube(elbow, hand, 0.018, color), ball(hand, 0.032, color)];
  });
  const eyes = [-0.108, 0.108].map((x) => ball([x, 0.045, 0.52], 0.024, RED, { glow: lamp }));
  return { parts: [...ribs, ...pipes, ...legs, ...arms, ...eyes], shadow: 0.3 };
}

/* As long as it's asleep nobody can tell the difference. */
export { radiator as sleepingRadiator } from "./modelsHouse";
