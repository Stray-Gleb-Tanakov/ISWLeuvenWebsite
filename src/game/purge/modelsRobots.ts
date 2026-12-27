/* 3D models of the robots that work in the office. How they move right now is decided in robotModels.ts. */

import { ball, box, moved, plus, tube, turned, type Model, type Painter, type Vector } from "./model";
import type { Color } from "./screen";

const BLACK: Color = [18, 19, 22];
const RUBBER: Color = [34, 35, 40];
const STEEL: Color = [172, 178, 186];
const IRON: Color = [104, 110, 118];
const PAPER: Color = [218, 216, 204];
const RED: Color = [255, 58, 48];
const GREEN: Color = [96, 240, 130];
const AMBER: Color = [255, 186, 66];
const CYAN: Color = [90, 226, 240];

export interface RobotLook {
  color: Color;
  /* How bright its lamps are, 0 to 1.5. */
  lamp: number;
  /* Where it is in its walk, in steps, and if it's walking at all. */
  step: number;
  isWalking: boolean;
  age: number;
}

const legSwing = ({ step, isWalking }: RobotLook, offset = 0) => {
  return isWalking ? Math.sin((step + offset) * Math.PI) : 0;
};

/* ---------- small and low ---------- */

/* A robot vacuum with a kitchen knife taped to it. */
export function sweeper({ color, lamp, age }: RobotLook): Model {
  const top: Painter = (face, across, down) => {
    if (face !== "top") return null;
    const fromMiddle = Math.hypot(across - 0.5, down - 0.5);
    if (fromMiddle < 0.1) return { color: RED, brightness: 0.3 + lamp * 0.8, glows: true };
    return Math.abs(fromMiddle - 0.36) < 0.02 ? { color: BLACK, brightness: 1 } : null;
  };
  const brushes = [-1, 1].flatMap((side) =>
    [0, 1, 2].map((arm) => {
      const angle = age * 9 * side + (arm / 3) * Math.PI * 2;
      const middle: Vector = [side * 0.17, 0.15, 0.015];
      return tube(middle, plus(middle, [Math.cos(angle) * 0.07, Math.sin(angle) * 0.07, 0]), 0.005, BLACK);
    }),
  );
  const parts = [
    tube([0, 0, 0.035], [0, 0, 0.12], 0.225, color, { endRadius: 0.215, paint: top }),
    tube([0, 0, 0.02], [0, 0, 0.06], 0.235, RUBBER),
    tube([0, 0, 0.12], [0, 0, 0.145], 0.05, IRON),
    ...[-0.07, 0.07].map((x) => ball([x, 0.2, 0.09], 0.02, RED, { glow: lamp })),
    /* The knife, and far too much tape. */
    box([0, 0.1, 0.12], [0.032, 0.15, 0.024], BLACK),
    box([0, 0.29, 0.126], [0.006, 0.24, 0.042], STEEL),
    box([0, 0.09, 0.118], [0.1, 0.045, 0.03], [188, 184, 168]),
    ...brushes,
  ];
  return { parts, shadow: 0.24 };
}

/* A computer mouse. The cable is its tail. */
export function mouse({ color, lamp, age }: RobotLook): Model {
  const wag = Math.sin(age * 14) * 0.04;
  const parts = [
    ball([0, 0, 0.045], [0.055, 0.09, 0.05], color),
    box([0, 0.045, 0.082], [0.012, 0.03, 0.02], BLACK),
    ...[-0.022, 0.022].map((x) => ball([x, 0.078, 0.05], 0.009, RED, { glow: lamp })),
    tube([0, -0.08, 0.04], [wag, -0.16, 0.07], 0.007, BLACK),
    tube([wag, -0.16, 0.07], [-wag, -0.24, 0.05], 0.006, BLACK),
  ];
  return { parts, shadow: 0.08 };
}

/* A knot of network cables on six legs, with teeth. */
export function crawler(look: RobotLook): Model {
  const { color, lamp, age } = look;
  const body = Array.from({ length: 7 }, (_, index) => {
    const angle = index * 2.4;
    const wobble = Math.sin(age * 5 + index) * 0.01;
    const at: Vector = [Math.cos(angle) * 0.05, Math.sin(angle) * 0.07, 0.19 + ((index * 37) % 10) * 0.006 + wobble];
    const shade = 0.75 + (index % 3) * 0.2;
    return ball(at, [0.075, 0.085, 0.06], [color[0] * shade, color[1] * shade, color[2] * shade]);
  });
  const legs = [-1, 1].flatMap((side) =>
    [-1, 0, 1].flatMap((row) => {
      const swing = legSwing(look, row + (side > 0 ? 1 : 0)) * 0.05;
      const hip: Vector = [side * 0.06, row * 0.07, 0.18];
      const knee: Vector = [side * 0.2, row * 0.14 + swing, 0.29];
      const foot: Vector = [side * 0.3, row * 0.21 + swing * 1.6, 0];
      return [tube(hip, knee, 0.014, color), tube(knee, foot, 0.012, color, { endRadius: 0.004 })];
    }),
  );
  const teeth = [-0.03, -0.01, 0.01, 0.03].map((x) => {
    return tube([x, 0.115, 0.185], [x, 0.135, 0.15], 0.008, PAPER, { endRadius: 0 });
  });
  const eyes = [-0.03, 0.03].map((x) => ball([x, 0.12, 0.215], 0.013, RED, { glow: lamp }));
  return { parts: [...body, ...legs, ...teeth, ...eyes], shadow: 0.2 };
}

/* ---------- office machines ---------- */

export function drone({ color, lamp, age }: RobotLook): Model {
  const rotors = [-1, 1].flatMap((x) =>
    [-1, 1].flatMap((y) => {
      const hub: Vector = [x * 0.22, y * 0.2, 0.36];
      const angle = age * 31 * x * y;
      const blade: Vector = [Math.cos(angle) * 0.13, Math.sin(angle) * 0.13, 0];
      const back: Vector = [-blade[0], -blade[1], 0];
      return [
        tube([x * 0.08, y * 0.07, 0.28], hub, 0.018, IRON),
        tube(hub, plus(hub, [0, 0, 0.05]), 0.02, BLACK),
        tube(plus(hub, [...back]), plus(hub, [...blade]), 0.008, STEEL),
      ];
    }),
  );
  const parts = [
    ball([0, 0, 0.26], [0.17, 0.17, 0.11], color),
    tube([0, 0.1, 0.24], [0, 0.19, 0.23], 0.062, BLACK),
    ball([0, 0.178, 0.231], 0.045, RED, { glow: lamp }),
    /* What it shoots with. */
    tube([0, 0.03, 0.14], [0, 0.2, 0.12], 0.022, IRON),
    box([0, 0, 0.13], [0.09, 0.09, 0.05], IRON),
    ...rotors,
  ];
  return { parts };
}

/* A server rack that has grown legs. Asleep it looks like all the others. */
export function walker(look: RobotLook): Model {
  const { color, lamp } = look;
  const front: Painter = (face, across, down) => {
    if (face !== "front") return null;
    if (across < 0.07 || across > 0.93) return null;
    const isFace = down > 0.1 && down < 0.32;
    if (isFace) {
      const isEye = Math.abs(Math.abs(across - 0.5) - 0.24) < 0.08 && Math.abs(down - 0.21) < 0.05;
      return isEye ? { color: RED, brightness: lamp, glows: true } : { color: BLACK, brightness: 1 };
    }
    const slot = Math.floor(down * 9);
    const inSlot = (down * 9) % 1;
    if (inSlot < 0.18) return { color: BLACK, brightness: 1 };
    const isLamp = across > 0.72 && Math.abs(inSlot - 0.55) < 0.16 && Math.floor(across * 22 + slot) % 3 === 0;
    if (!isLamp) return { color: IRON, brightness: 0.9 };
    return { color: slot % 3 === 1 ? AMBER : GREEN, brightness: 0.8, glows: true };
  };
  const legs = [-1, 1].flatMap((side) => {
    const swing = legSwing(look, side > 0 ? 1 : 0);
    const foot = swing * 0.11;
    const lift = Math.max(0, swing) * 0.05;
    return [
      tube([side * 0.16, 0, 0.28], [side * 0.19, foot + 0.05, 0.15 + lift], 0.045, IRON),
      tube([side * 0.19, foot + 0.05, 0.15 + lift], [side * 0.19, foot, 0.03 + lift], 0.036, IRON),
      box([side * 0.19, foot + 0.02, lift], [0.13, 0.19, 0.04], RUBBER),
    ];
  });
  const sway = legSwing(look) * 0.05;
  const rack = turned([box([0, 0, 0], [0.56, 0.36, 0.7], color, { paint: front })], { roll: sway });
  return { parts: [...moved(rack, [0, 0, 0.26]), ...legs], shadow: 0.34 };
}

export function printer({ color, lamp, age }: RobotLook, isFiring: boolean): Model {
  const front: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const isSlot = across > 0.1 && across < 0.9 && down > 0.32 && down < 0.5;
    if (isSlot) return { color: BLACK, brightness: 1 };
    const isEye = Math.abs(Math.abs(across - 0.34) - 0.12) < 0.035 && Math.abs(down - 0.16) < 0.05;
    if (isEye) return { color: RED, brightness: lamp, glows: true };
    const isPanel = across > 0.66 && across < 0.88 && down > 0.08 && down < 0.22;
    return isPanel ? { color: down < 0.15 ? GREEN : BLACK, brightness: 0.8, glows: down < 0.15 } : null;
  };
  const shake = isFiring ? Math.sin(age * 60) * 0.008 : 0;
  const parts = [
    box([0, 0, 0.04], [0.66, 0.48, 0.34], color, { paint: front }),
    box([0, -0.02, 0.38], [0.6, 0.4, 0.06], [color[0] * 0.85, color[1] * 0.85, color[2] * 0.85]),
    ...moved(turned([box([0, 0, 0], [0.4, 0.014, 0.2], PAPER)], { pitch: 0.4 }), [0, -0.1, 0.43]),
    box([0, 0.27, 0.19], [0.4, 0.16, 0.012], PAPER),
    ...[-0.26, 0.26].flatMap((x) => [-0.18, 0.18].map((y) => box([x, y, 0], [0.07, 0.07, 0.04], RUBBER))),
  ];
  return { parts: moved(parts, [shake, 0, 0]), shadow: 0.36 };
}

/* A parcel that wants to go home. */
export function courier(look: RobotLook): Model {
  const { color, lamp, age } = look;
  const tape: Painter = (face, across, down) => {
    if (Math.abs(across - 0.5) < 0.07) return { color: AMBER, brightness: 0.8 };
    const isLabel = face === "front" && across > 0.62 && across < 0.92 && down > 0.5 && down < 0.8;
    return isLabel ? { color: PAPER, brightness: 1 } : null;
  };
  const bounce = Math.abs(legSwing(look)) * 0.015;
  const flag = turned([box([0.05, 0, 0], [0.1, 0.004, 0.06], AMBER)], { yaw: Math.sin(age * 9) * 0.3 });
  const wheels = [-0.19, 0.19].flatMap((x) => {
    return [-0.13, 0.13].map((y) => tube([x - 0.025, y, 0.06], [x + 0.025, y, 0.06], 0.06, RUBBER));
  });
  const parts = [
    box([0, 0, 0.07 + bounce], [0.4, 0.38, 0.13], [92, 98, 108]),
    box([0, 0, 0.2 + bounce], [0.36, 0.34, 0.28], color, { paint: tape }),
    ...[-0.1, 0.1].map((x) => ball([x, 0.19, 0.14 + bounce], 0.024, GREEN, { glow: lamp })),
    tube([-0.17, -0.16, 0.2], [-0.17, -0.16, 0.6], 0.006, IRON),
    ...moved(flag, [-0.17, -0.16, 0.54]),
    ...wheels,
  ];
  return { parts, shadow: 0.26 };
}

export function vending({ color, lamp }: RobotLook, isOpen: boolean): Model {
  const front: Painter = (face, across, down) => {
    if (face !== "front") return null;
    const isSign = down > 0.04 && down < 0.2 && across > 0.08 && across < 0.92;
    if (isSign) {
      const isEye = Math.abs(Math.abs(across - 0.5) - 0.2) < 0.06 && Math.abs(down - 0.12) < 0.035;
      if (isEye) return { color: RED, brightness: lamp, glows: true };
      return { color: CYAN, brightness: lamp * 0.6, glows: true };
    }
    const isShelf = down > 0.25 && down < 0.68 && across > 0.08 && across < 0.7;
    if (isShelf) {
      const isCan = (across * 14) % 1 > 0.25 && ((down - 0.25) * 9) % 1 > 0.35;
      if (!isCan) return { color: BLACK, brightness: 1 };
      return { color: Math.floor(across * 14) % 2 ? RED : AMBER, brightness: 0.5 };
    }
    const isFlap = down > 0.78 && down < 0.9 && across > 0.12 && across < 0.7;
    if (isFlap) return isOpen ? { color: RED, brightness: 0.5, glows: true } : { color: BLACK, brightness: 1 };
    const isButton = across > 0.78 && across < 0.9 && down > 0.3 && down < 0.6 && (down * 14) % 1 > 0.4;
    return isButton ? { color: PAPER, brightness: 0.9 } : null;
  };
  return { parts: [box([0, 0, 0], [0.72, 0.46, 1.12], color, { paint: front })], shadow: 0.46 };
}

/* A robot that carries a brick wall in front of it. */
export function firewall(look: RobotLook, hasWall: boolean): Model {
  const { color, lamp } = look;
  const bricks: Painter = (_face, across, down) => {
    const row = Math.floor(down * 7);
    const isGap = (down * 7) % 1 < 0.14 || (across * 3 + (row % 2) * 0.5) % 1 < 0.05;
    return isGap ? { color: [58, 52, 50], brightness: 1 } : null;
  };
  const legs = [-1, 1].map((side) => {
    const foot = legSwing(look, side > 0 ? 1 : 0) * 0.1;
    return tube([side * 0.1, 0, 0.32], [side * 0.12, foot, 0], 0.045, IRON);
  });
  const wall = [box([0, 0.17, 0.1], [0.84, 0.11, 0.72], color, { paint: bricks })];
  const arms = [-1, 1].map((side) => tube([side * 0.15, 0, 0.58], [side * 0.3, 0.13, 0.5], 0.035, IRON));
  const parts = [
    box([0, -0.02, 0.3], [0.32, 0.2, 0.4], [150, 154, 160]),
    box([0, 0, 0.72], [0.28, 0.2, 0.18], [168, 172, 178]),
    box([0, -0.13, 0.4], [0.14, 0.02, 0.2], RED, { glow: lamp * 0.7 }),
    ...[-0.07, 0.07].map((x) => ball([x, 0.1, 0.81], 0.026, RED, { glow: lamp })),
    ...legs,
    ...arms,
    ...(hasWall ? wall : []),
  ];
  return { parts, shadow: 0.36 };
}

export function projector({ color, lamp }: RobotLook): Model {
  const legs = [0, 1, 2].map((leg) => {
    const angle = (leg / 3) * Math.PI * 2 + 0.5;
    return tube([0, 0, 0.14], [Math.cos(angle) * 0.17, Math.sin(angle) * 0.17, 0], 0.013, IRON);
  });
  const parts = [
    box([0, 0, 0.13], [0.42, 0.32, 0.16], color),
    tube([-0.06, 0.14, 0.21], [-0.06, 0.24, 0.21], 0.058, BLACK),
    ball([-0.06, 0.225, 0.21], 0.045, CYAN, { glow: lamp }),
    box([0.12, 0.161, 0.2], [0.05, 0.006, 0.02], GREEN, { glow: 0.8 }),
    ...legs,
  ];
  return { parts, shadow: 0.24 };
}

/* ---------- on two legs ---------- */

/* Far too tall, long arms, an old safety vest. With a mug in its hand when its shift is over. */
export function nightShift(color: Color, age: number, isMoving: boolean, hasMug: boolean): Model {
  const VEST: Color = [214, 112, 34];
  const dark: Color = [color[0] * 0.6, color[1] * 0.6, color[2] * 0.6];
  const stride = isMoving ? Math.sin(age * 5.7) * 0.1 : 0;
  const stripes: Painter = (_face, _across, down) => {
    return Math.abs(down - 0.36) < 0.06 || Math.abs(down - 0.72) < 0.06 ? { color: PAPER, brightness: 1.1 } : null;
  };
  const face: Painter = (side, across, down) => {
    if (side !== "front") return null;
    const isEye = Math.abs(Math.abs(across - 0.5) - 0.2) < 0.09 && Math.abs(down - 0.42) < 0.09;
    if (isEye) return { color: AMBER, brightness: 0.55, glows: true };
    return down > 0.7 && down < 0.8 && Math.abs(across - 0.5) < 0.24 ? { color: BLACK, brightness: 1 } : null;
  };
  const legs = [-1, 1].flatMap((side) => {
    const foot = stride * side;
    return [
      tube([side * 0.05, 0, 0.46], [side * 0.055, foot * 0.4, 0.24], 0.028, dark),
      tube([side * 0.055, foot * 0.4, 0.24], [side * 0.055, foot, 0.03], 0.022, dark),
      box([side * 0.055, foot + 0.02, 0], [0.06, 0.13, 0.03], BLACK),
    ];
  });
  const arms = [-1, 1].flatMap((side) => {
    const isHolding = hasMug && side === 1;
    const elbow: Vector = [side * 0.16, isHolding ? 0.02 : -0.02, 0.55];
    const hand: Vector = isHolding ? [side * 0.1, 0.17, 0.62] : [side * 0.15, 0.02, 0.33];
    const fingers = [-1, 0, 1].map((finger) => {
      return tube(hand, plus(hand, [finger * 0.022, isHolding ? 0.03 : 0.012, isHolding ? 0 : -0.1]), 0.006, color);
    });
    return [
      tube([side * 0.12, 0, 0.77], elbow, 0.026, dark),
      tube(elbow, hand, 0.02, color),
      ...(isHolding ? [] : fingers),
    ];
  });
  const mug = [
    tube([0.1, 0.19, 0.6], [0.1, 0.19, 0.67], 0.028, PAPER, { isOpen: true }),
    tube([0.1, 0.19, 0.6], [0.1, 0.19, 0.655], 0.025, [66, 42, 28]),
  ];
  const parts = [
    ...legs,
    box([0, 0, 0.44], [0.17, 0.1, 0.06], dark),
    box([0, 0, 0.5], [0.21, 0.12, 0.29], VEST, { paint: stripes }),
    tube([0, 0, 0.79], [0, 0.015, 0.85], 0.018, dark),
    box([0, 0.02, 0.84], [0.125, 0.12, 0.15], color, { paint: face }),
    ...arms,
    ...(hasMug ? mug : []),
  ];
  return { parts, shadow: 0.2 };
}

/* The player from the last run: a hood, no face, and the arm of a paper cutter. */
export function echo(look: RobotLook, isSwinging: boolean): Model {
  const { color, lamp } = look;
  const stride = legSwing(look) * 0.13;
  const lean = look.isWalking ? 0.22 : 0.05;
  const legs = [-1, 1].flatMap((side) => {
    const foot = stride * side;
    const knee: Vector = [side * 0.05, foot * 0.5 + 0.03, 0.17];
    return [
      tube([side * 0.045, 0, 0.33], knee, 0.04, [44, 46, 54]),
      tube(knee, [side * 0.05, foot, 0.02], 0.032, [44, 46, 54]),
      box([side * 0.05, foot + 0.02, 0], [0.06, 0.13, 0.035], BLACK),
    ];
  });
  const hand: Vector = isSwinging ? [0.06, 0.26, 0.3] : [0.17, 0.12, 0.1];
  const tip: Vector = isSwinging ? [-0.12, 0.6, 0.34] : [0.2, 0.3, 0.42];
  const torso = [
    box([0, 0, 0], [0.19, 0.12, 0.25], color),
    ball([0, 0, 0.34], [0.085, 0.09, 0.1], color),
    ball([0, 0.035, 0.335], [0.062, 0.065, 0.075], BLACK),
    ...[-0.024, 0.024].map((x) => ball([x, 0.092, 0.345], 0.009, RED, { glow: lamp })),
    tube([-0.11, 0, 0.23], [-0.14, 0.03, 0.02], 0.03, color),
    tube([0.11, 0, 0.23], [0.16, 0.02, 0.12], 0.032, color),
    tube([0.16, 0.02, 0.12], hand, 0.026, color),
    tube(hand, tip, 0.017, STEEL, { endRadius: 0.004 }),
  ];
  return { parts: [...legs, ...moved(turned(torso, { pitch: -lean }), [0, 0, 0.32])], shadow: 0.2 };
}

/* The Intern: half as tall as everybody else, with a screen for a face, a tie, and a ruler. */
export function intern(look: RobotLook, isSwinging: boolean, isDucking: boolean): Model {
  const { color, age } = look;
  const TIE: Color = [196, 48, 44];
  const face: Painter = (side, across, down) => {
    if (side !== "front" || across < 0.1 || across > 0.9 || down < 0.14 || down > 0.86) return null;
    const isBlinking = age % 3.7 < 0.14;
    const isEye = !isBlinking && Math.abs(Math.abs(across - 0.5) - 0.17) < 0.06 && down > 0.34 && down < 0.56;
    const isMouth = down > 0.66 && down < 0.73 && Math.abs(across - 0.5) < 0.1;
    if (isEye || isMouth) return { color: BLACK, brightness: 1 };
    return { color: [226, 240, 246], brightness: 0.95, glows: true };
  };
  const stride = legSwing(look) * 0.05;
  const legs = [-1, 1].flatMap((side) => [
    tube([side * 0.035, 0, 0.1], [side * 0.04, stride * side, 0.02], 0.014, IRON),
    box([side * 0.04, stride * side + 0.012, 0], [0.045, 0.075, 0.022], BLACK),
  ]);
  const ruler = isSwinging
    ? tube([0.09, 0.08, 0.17], [0.02, 0.27, 0.19], 0.012, AMBER)
    : tube([0.105, 0.02, 0.12], [0.115, 0.08, 0.26], 0.012, AMBER);
  const parts = [
    ...legs,
    box([0, 0, 0.09], [0.13, 0.09, 0.12], [232, 232, 224]),
    box([0, 0.047, 0.11], [0.022, 0.006, 0.09], TIE),
    box([0, 0, 0.21], [0.2, 0.15, 0.17], color, { paint: face }),
    tube([0, 0, 0.38], [0, 0, 0.44], 0.006, IRON),
    ball([0, 0, 0.445], 0.014, CYAN, { glow: 1 }),
    tube([-0.07, 0, 0.18], [-0.1, 0.02, 0.11], 0.014, IRON),
    tube([0.07, 0, 0.18], [0.105, 0.03, 0.13], 0.014, IRON),
    ruler,
  ];
  const height = isDucking ? 0.7 : 1;
  return { parts: parts.map((part) => ({ ...part, at: [part.at[0], part.at[1], part.at[2] * height] })), shadow: 0.13 };
}
