/* 3D models of what's inside line 2. */

import { ball, box, moved, tube, turned, type Model, type Painter, type Part } from "./model";
import type { Color } from "./screen";

const VINYL: Color = [116, 58, 42];
const OLD_VINYL: Color = [92, 46, 36];
const IRON: Color = [118, 122, 124];
const YELLOW: Color = [214, 168, 58];
const BLACK: Color = [22, 22, 25];
const RED: Color = [206, 48, 40];
const CREAM: Color = [206, 192, 156];

/* A bench for one, with a steel handle on top of its back. look: some have been cut open, some have been mended. */
export function busSeat(look: number): Model {
  const seams: Painter = (face, across, down) => {
    if (face === "top" || face === "front") {
      const isSeam = (across * 5) % 1 < 0.06;
      const isTape = look % 3 === 1 && across > 0.55 && across < 0.8 && Math.abs(down - 0.4 - across * 0.2) < 0.06;
      if (isTape) return { color: IRON, brightness: 0.8 };
      if (isSeam) return { color: OLD_VINYL, brightness: 0.7 };
    }
    return null;
  };
  const parts = [
    box([0, 0.02, 0.15], [0.42, 0.34, 0.06], VINYL, { paint: seams }),
    ...turned([box([0, -0.17, 0.2], [0.42, 0.05, 0.28], VINYL, { paint: seams })], { pitch: 0.1 }),
    ...[-0.15, 0.15].map((x) => tube([x, 0, 0], [x, 0, 0.15], 0.014, IRON)),
    ...[-0.17, 0.17].map((x) => tube([x, -0.2, 0.47], [x, -0.205, 0.515], 0.008, IRON)),
    tube([-0.17, -0.205, 0.515], [0.17, -0.205, 0.515], 0.009, IRON),
  ];
  return { parts, shadow: 0.24 };
}

/* From the floor to the ceiling. One of them has the red button. */
export function busPole(height: number, hasButton: boolean, isPressed: boolean): Model {
  const parts: Part[] = [tube([0, 0, 0], [0, 0, height], 0.015, YELLOW), tube([0, 0, 0], [0, 0, 0.02], 0.04, IRON)];
  if (hasButton) {
    parts.push(box([0, 0.02, 0.5], [0.07, 0.05, 0.11], CREAM));
    parts.push(ball([0, 0.048, 0.555], [0.021, 0.014, 0.021], RED, { glow: isPressed ? 1.1 : 0.35 }));
  }
  return { parts };
}

/* A rail under the ceiling with straps. They hang straight down, whatever the bus does. lean is the slope of
   the floor to the side, and ahead the one to the front. */
export function straps(length: number, lean: number, ahead: number): Model {
  const count = Math.round(length / 0.5);
  const hanging = Array.from({ length: count }, (_, index): Part[] => {
    const y = -length / 2 + (index + 0.5) * (length / count);
    const swing = 1 + Math.sin(index * 2.7) * 0.25;
    const strap = [
      box([0, 0, -0.15], [0.02, 0.006, 0.15], BLACK),
      tube([-0.034, 0, -0.17], [0.034, 0, -0.17], 0.008, CREAM),
      tube([-0.034, 0, -0.17], [-0.02, 0, -0.225], 0.007, CREAM),
      tube([0.034, 0, -0.17], [0.02, 0, -0.225], 0.007, CREAM),
      tube([-0.022, 0, -0.225], [0.022, 0, -0.225], 0.009, CREAM),
    ];
    return moved(turned(strap, { roll: -lean * 7 * swing, pitch: ahead * 7 * swing }), [0, y, 0]);
  });
  return { parts: [tube([0, -length / 2, 0], [0, length / 2, 0], 0.012, IRON), ...hanging.flat()] };
}

/* Nobody sits there. turn: how far the wheel is turned, in radians. */
export function driversPlace(turn: number, time: number): Model {
  const rim = Array.from({ length: 16 }, (_, index) => {
    const [from, to] = [index, index + 1].map((step) => (step / 16) * Math.PI * 2 + turn);
    const at = (angle: number) => [Math.cos(angle) * 0.15, Math.sin(angle) * 0.15, 0] as const;
    return tube(at(from), at(to), 0.011, BLACK);
  });
  const spokes = [0, 2.1, 4.2].map((angle) => {
    return tube([0, 0, 0], [Math.cos(angle + turn) * 0.15, Math.sin(angle + turn) * 0.15, 0], 0.009, IRON);
  });
  const horn = ball([0, 0, 0.006], [0.03, 0.03, 0.014], BLACK);
  const wheel = moved(turned([...rim, ...spokes, horn], { pitch: -0.5 }), [0, 0.36, 0.42]);
  const isOn = Math.sin(time * 2.4) > 0;
  const parts = [
    ...busSeat(0).parts,
    ...wheel,
    tube([0, 0.44, 0], [0, 0.37, 0.41], 0.02, IRON),
    box([0, 0.62, 0], [0.86, 0.3, 0.36], [58, 54, 50]),
    ...[-0.2, -0.1, 0.1, 0.2].map((x) => ball([x, 0.5, 0.368], [0.03, 0.03, 0.006], CREAM, { glow: 0.5 })),
    ball([0.31, 0.5, 0.37], 0.009, RED, { glow: isOn ? 1.1 : 0.2 }),
  ];
  return { parts, shadow: 0.3 };
}

/* Behind the driver, so that nobody talks to them. */
export function partition(): Model {
  const parts = [
    box([0, 0, 0.02], [0.86, 0.03, 0.4], [150, 104, 56]),
    tube([0.44, 0, 0], [0.44, 0, 1.02], 0.014, YELLOW),
    tube([-0.42, 0, 0.62], [0.44, 0, 0.62], 0.012, IRON),
  ];
  return { parts };
}
