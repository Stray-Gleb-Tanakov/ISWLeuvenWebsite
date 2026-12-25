/* The weapon in the player's hand. Each weapon is a handful of flat shapes, measured in cells from
   the middle of the bottom edge of the screen. Up is negative. */

import type { Effects } from "./effects";
import { COLUMNS, ROWS, type Color, type Screen } from "./screen";
import type { Game, WeaponId } from "./types";

type Corner = [x: number, y: number];

/* The shapes were drawn for a screen of 200 by 84 cells. */
const SCALE_X = COLUMNS / 200;
const SCALE_Y = ROWS / 84;

const GLOVE: Color = [58, 60, 66];
const SLEEVE: Color = [42, 54, 46];
const STEEL: Color = [150, 158, 168];
const STEEL_EDGE: Color = [238, 244, 250];
const BLACK: Color = [30, 32, 38];
const RED: Color = [176, 40, 38];
const GREEN_LAMP: Color = [96, 240, 130];
const RED_LAMP: Color = [255, 60, 50];
const CYAN_LAMP: Color = [90, 226, 240];
const LAMP_OFF: Color = [34, 48, 54];
const TAPE: Color = [188, 150, 44];
const GUN_FLASH: Color = [255, 200, 110];

/* Draws shapes relative to one point, with the light that falls on the player's hands. */
class ShapePainter {
  constructor(
    private readonly screen: Screen,
    private readonly originX: number,
    private readonly originY: number,
    private readonly light: number,
  ) {}

  shape(corners: Corner[], color: Color, brightness = 1, glyph = "█") {
    this.fill(corners, color, brightness * this.light, glyph);
  }

  lamp(corners: Corner[], color: Color) {
    this.fill(corners, color, 1, "■");
  }

  /* Fills a shape row by row, between each pair of edges that the row crosses. */
  private fill(corners: Corner[], color: Color, brightness: number, glyph: string) {
    const moved = corners.map(([x, y]): Corner => [
      x * SCALE_X + this.originX,
      y * SCALE_Y + this.originY,
    ]);
    const heights = moved.map(([, y]) => y);
    const firstRow = Math.max(0, Math.floor(Math.min(...heights)));
    const lastRow = Math.min(ROWS - 1, Math.floor(Math.max(...heights)));

    for (let row = firstRow; row <= lastRow; row++) {
      const crossings = findCrossings(moved, row + 0.5);
      for (let index = 0; index + 1 < crossings.length; index += 2) {
        const start = Math.ceil(crossings[index] - 0.5);
        const end = crossings[index + 1] - 0.5;
        for (let column = start; column < end; column++) {
          this.screen.draw(column, row, glyph, color, brightness, 0.7);
        }
      }
    }
  }
}

function findCrossings(corners: Corner[], y: number): number[] {
  const crossings: number[] = [];
  corners.forEach(([startX, startY], index) => {
    const [endX, endY] = corners[(index + 1) % corners.length];
    const isCrossed = startY <= y !== endY <= y;
    if (!isCrossed) return;
    const share = (y - startY) / (endY - startY);
    crossings.push(startX + share * (endX - startX));
  });
  return crossings.sort((first, second) => first - second);
}

export function drawWeapon(screen: Screen, game: Game, effects: Effects) {
  const isStill = effects.reducedMotion;
  const sway = isStill ? 0 : Math.cos(effects.walkCycle) * 3;
  const bob = isStill ? 0 : Math.abs(Math.sin(effects.walkCycle)) * 1.6;
  const lowered = (1 - effects.weaponRaised) * 34 * SCALE_Y + effects.landing * 8;
  const originX = COLUMNS / 2 + sway;
  const originY = ROWS + bob + lowered;
  const light = Math.min(1, 0.4 + effects.torch * 0.4 + effects.muzzleFlash * 0.3);

  const weapon = effects.shownWeapon;
  const recoil = effects.recoil * (weapon === "shredder" ? 6 : 5);
  const painter = new ShapePainter(screen, originX, originY + recoil, light);
  if (weapon === "stapler") drawStapler(painter, recoil);
  if (weapon === "shredder") drawShredder(painter, game.player.ammo.toner > 0);
  if (weapon === "ping") drawPingCannon(painter, game.player.ammo.pings);
  if (weapon === "iswlibur") {
    drawIswlibur(new ShapePainter(screen, originX, originY, light), game.time, effects);
  } else if (weapon === "cutter") {
    drawCutter(new ShapePainter(screen, originX, originY, light), game, effects);
  } else if (effects.muzzleFlash > 0.35) {
    drawMuzzleFlash(screen, originX, originY, weapon, effects.muzzleFlash);
  }
}

function drawStapler(painter: ShapePainter, recoil: number) {
  /* The top half snaps up when it fires. */
  const lift = recoil * 1.4;
  const raise = (corners: Corner[]) => corners.map(([x, y]): Corner => [x, y - lift]);

  painter.shape([[16, 2], [34, 2], [30, -13], [20, -13]], SLEEVE, 0.8, "▓");
  painter.shape([[10, -4], [31, -6], [28, -18], [12, -18]], GLOVE, 1, "▓");
  painter.shape([[4, 2], [18, 2], [11, -27], [5, -27]], STEEL, 0.6);
  painter.shape(raise([[5, -4], [21, -4], [13, -33], [4, -33]]), RED);
  painter.shape(raise([[5, -4], [9, -4], [7, -33], [4, -33]]), RED, 1.4);
  painter.shape(raise([[5, -31], [12, -31], [11, -36], [5, -36]]), STEEL, 1.3);
  painter.shape([[11, -8], [30, -9], [29, -13], [12, -12]], GLOVE, 1.2, "▓");
}

function drawShredder(painter: ShapePainter, isLoaded: boolean) {
  painter.shape([[-30, 11], [40, 11], [28, -21], [-16, -21]], [66, 70, 78]);
  painter.shape([[-16, -21], [28, -21], [25, -28], [-13, -28]], [104, 110, 120]);
  painter.shape([[-10, -22.5], [22, -22.5], [21, -26], [-9, -26]], BLACK, 0.5);
  const teeth = 9;
  for (let tooth = 0; tooth < teeth; tooth++) {
    const x = -9 + tooth * 3.4;
    painter.shape([[x, -22.5], [x + 2.4, -22.5], [x + 1.2, -25.4]], STEEL_EDGE);
  }
  painter.shape([[-20, 1], [32, 1], [31, -2], [-19, -2]], TAPE, 1, "▓");
  painter.lamp([[18, -11], [24, -11], [23.4, -14], [18, -14]], isLoaded ? GREEN_LAMP : RED_LAMP);
  painter.shape([[-36, 11], [-20, 11], [-17, -5], [-29, -3]], GLOVE, 1, "▓");
}

/* A router with two antennas. Its lamps show how much ammo is left. */
function drawPingCannon(painter: ShapePainter, pings: number) {
  painter.shape([[14, 2], [34, 2], [28, -14], [18, -14]], SLEEVE, 0.8, "▓");
  painter.shape([[-9, -20], [-6, -20], [-10.6, -46], [-13, -46]], BLACK, 1.4);
  painter.shape([[15, -20], [18, -20], [22.4, -46], [20, -46]], BLACK, 1.4);
  painter.shape([[-18, 2], [26, 2], [18, -22], [-11, -22]], [44, 62, 74]);
  painter.shape([[-11, -22], [18, -22], [16, -27], [-9, -27]], [78, 104, 120]);
  painter.shape([[-1, -20], [8, -20], [7, -29], [0, -29]], BLACK, 0.7);
  const lamps = 5;
  for (let index = 0; index < lamps; index++) {
    const x = -10 + index * 5;
    const isLit = index < Math.ceil(pings / 4);
    const corners: Corner[] = [[x, -12], [x + 2.4, -12], [x + 2.2, -14.6], [x, -14.6]];
    painter.lamp(corners, isLit ? CYAN_LAMP : LAMP_OFF);
  }
  painter.shape([[10, 1], [30, -1], [27, -12], [14, -11]], GLOVE, 1, "▓");
}

function drawMuzzleFlash(
  screen: Screen,
  originX: number,
  originY: number,
  weapon: WeaponId,
  strength: number,
) {
  const centreX = originX + (weapon === "stapler" ? 8 : 5) * SCALE_X;
  const centreY = originY - (weapon === "stapler" ? 38 : 30) * SCALE_Y;
  const radius = (weapon === "shredder" ? 9 : 4) * SCALE_Y * strength;
  const color = weapon === "ping" ? CYAN_LAMP : GUN_FLASH;
  for (let y = -radius; y <= radius; y++) {
    for (let x = -radius * 1.5; x <= radius * 1.5; x++) {
      const isInside = Math.hypot(x / 1.5, y) < radius * (0.8 + Math.random() * 0.2);
      if (!isInside) continue;
      screen.draw(Math.round(centreX + x), Math.round(centreY + y), "*", color, 1, 0.6);
    }
  }
}

/* ---------- the paper cutter ---------- */

/* Cells are taller than they are wide, so a turned shape has to be stretched sideways. */
const CELL_STRETCH = 1.5;

interface BladePose {
  /* Where the hand is, which way the blade points, and how long it looks. */
  x: number;
  y: number;
  angle: number;
  length: number;
}

const RESTING_POSE: BladePose = { x: 62, y: 4, angle: -1.95, length: 50 };

function drawCutter(painter: ShapePainter, game: Game, effects: Effects) {
  if (game.blade) {
    /* The blade is in the air: just an open hand. */
    painter.shape([[34, 2], [54, 2], [46, -13], [36, -13]], GLOVE, 1, "▓");
    return;
  }
  const { swingCombo, timeSinceSwing } = effects;
  const duration = swingCombo === 3 ? 0.3 : 0.2;
  const progress = timeSinceSwing / duration;
  const isSwinging = timeSinceSwing < duration + 0.08;
  if (!isSwinging) {
    drawBlade(painter, RESTING_POSE);
    return;
  }

  for (let ghost = 4; ghost > 0; ghost--) {
    const earlier = progress - ghost * 0.1;
    if (earlier > 0 && progress < 1) drawBladeTrail(painter, swingPose(swingCombo, earlier), ghost);
  }
  drawBlade(painter, swingPose(swingCombo, Math.min(1, progress)));
}

/* Right to left, then left to right, then straight down. */
function swingPose(combo: number, progress: number): BladePose {
  const eased = 1 - (1 - progress) ** 3;
  if (combo === 1) return { x: 40 - eased * 50, y: -4, angle: -0.75 - eased * 1.75, length: 74 };
  if (combo === 2) return { x: -24 + eased * 60, y: -5, angle: -2.5 + eased * 1.8, length: 74 };
  return { x: 12, y: -8 + eased * 10, angle: -1.75 + eased * 0.6, length: 78 - eased * 40 };
}

/* Turns a point on the blade (along it, and across it) into a point on the screen. */
function pointOnBlade(pose: BladePose, along: number, across: number): Corner {
  const cos = Math.cos(pose.angle);
  const sin = Math.sin(pose.angle);
  return [
    pose.x + (cos * along - sin * across) * CELL_STRETCH,
    pose.y + sin * along + cos * across,
  ];
}

function drawBlade(painter: ShapePainter, pose: BladePose) {
  const { length } = pose;
  const part = (...points: Corner[]) =>
    points.map(([along, across]) => pointOnBlade(pose, along, across));

  painter.shape(part([9, -2.6], [length, -0.4], [length + 3, 1.4], [9, 3.2]), STEEL);
  painter.shape(part([9, 1.4], [length + 1, 0.6], [length + 3, 1.4], [9, 3.2]), STEEL_EDGE);
  painter.shape(part([-6, -2.2], [11, -2.6], [11, 2.8], [-6, 2.2]), BLACK, 1.2);
  painter.shape(part([9, -3.4], [12, -3.4], [12, 3.6], [9, 3.6]), RED);
  painter.shape(part([-4, -3.6], [5, -4], [5, 4], [-4, 3.6]), GLOVE, 1, "▓");

  const wrist = part([-5, -3.6], [-3, 4]);
  painter.shape([...wrist, [pose.x + 16, 6], [pose.x + 2, 6]], SLEEVE, 0.8, "▓");
}

function drawBladeTrail(painter: ShapePainter, pose: BladePose, age: number) {
  const corners = [
    pointOnBlade(pose, 24, -0.6),
    pointOnBlade(pose, pose.length, -0.3),
    pointOnBlade(pose, pose.length, 0.9),
    pointOnBlade(pose, 24, 1),
  ];
  painter.shape(corners, STEEL, 0.7 / age, "/");
}

/* ---------- ISWlibur ---------- */

const GOLD: Color = [246, 196, 84];
const PINK_LAMP: Color = [255, 130, 210];
const VIOLET: Color = [150, 70, 214];
const HOLDING_POSE: BladePose = { x: 58, y: 2, angle: -1.86, length: 62 };
/* Right after a beam it points at whatever was there. */
const FIRING_POSE: BladePose = { x: 34, y: 0, angle: -2.1, length: 40 };

function drawIswlibur(painter: ShapePainter, time: number, effects: Effects) {
  const share = Math.min(1, effects.recoil);
  const between = (from: number, to: number) => from + (to - from) * share;
  const pose: BladePose = {
    x: between(HOLDING_POSE.x, FIRING_POSE.x),
    y: between(HOLDING_POSE.y, FIRING_POSE.y),
    angle: between(HOLDING_POSE.angle, FIRING_POSE.angle),
    length: between(HOLDING_POSE.length, FIRING_POSE.length),
  };
  const part = (...points: Corner[]) =>
    points.map(([along, across]) => pointOnBlade(pose, along, across));
  const { length } = pose;

  painter.shape(part([10, -4.4], [length - 5, -3.2], [length + 3, 0], [10, 0]), STEEL_EDGE);
  painter.shape(part([10, 0], [length + 3, 0], [length - 5, 3.2], [10, 4.4]), STEEL, 1.05);
  /* Light runs through the middle, from the hilt to the tip. */
  const steps = 7;
  for (let step = 0; step < steps; step++) {
    const from = 12 + ((length - 18) * step) / steps;
    const to = from + (length - 18) / steps - 1.2;
    const isBright = Math.sin(time * 3 - step * 0.8) > -0.2;
    painter.lamp(part([from, -1], [to, -0.9], [to, 0.9], [from, 1]), isBright ? PINK_LAMP : VIOLET);
  }
  painter.shape(part([7, -11], [11, -11], [10, 0], [11, 11], [7, 11], [6, 0]), GOLD);
  painter.lamp(part([8, -9.6], [10, -9.6], [10, -7.6], [8, -7.6]), GREEN_LAMP);
  painter.lamp(part([8, 7.6], [10, 7.6], [10, 9.6], [8, 9.6]), GREEN_LAMP);
  painter.shape(part([-7, -2], [7, -2.2], [7, 2.2], [-7, 2]), BLACK, 1.3);
  painter.shape(part([-10, -2.8], [-7, -2.8], [-7, 2.8], [-10, 2.8]), GOLD, 0.9);
  painter.shape(part([-5, -3.6], [4, -4], [4, 4], [-5, 3.6]), GLOVE, 1, "▓");
  const wrist = part([-6, -3.6], [-4, 4]);
  painter.shape([...wrist, [pose.x + 16, 6], [pose.x + 2, 6]], SLEEVE, 0.8, "▓");
}
