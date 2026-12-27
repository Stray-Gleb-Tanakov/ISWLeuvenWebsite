/* The colour of every kind of robot, and how bright its lamps are right now. */

import { ROBOTS } from "./config";
import type { Color } from "./screen";
import type { Robot, RobotKind } from "./types";

export const ROBOT_COLORS: Record<RobotKind, Color> = {
  dayshift: [176, 172, 156],
  lunch: [168, 162, 146],
  onhold: [112, 90, 66],
  root: [178, 176, 146],
  copy: [214, 210, 196],
  ice: [150, 190, 214],
  sweeper: [150, 158, 170],
  drone: [96, 132, 168],
  walker: [120, 126, 118],
  printer: [196, 190, 172],
  courier: [150, 112, 66],
  crawler: [74, 82, 92],
  mouse: [176, 170, 156],
  vending: [150, 40, 44],
  firewall: [186, 86, 58],
  projector: [206, 206, 198],
  dialup: [184, 172, 138],
  echo: [64, 74, 84],
  night: [104, 112, 116],
  off: [9, 10, 15],
  roof: [112, 108, 100],
  heap: [128, 116, 104],
  nexus: [122, 116, 128],
  auger: [92, 118, 140],
  plow: [222, 122, 38],
  caller: [92, 100, 116],
  kettle: [188, 50, 46],
  /* The same as the ones that aren't robots. */
  radiator: [186, 180, 166],
};

const OVERCLOCKED_COLOR: Color = [226, 96, 34];
/* Something that was lying in pieces before. */
const RUST: Color = [104, 66, 44];

export function colorOf({ kind, isBroken, isOverclocked }: Robot): Color {
  if (isBroken) return RUST;
  return isOverclocked ? OVERCLOCKED_COLOR : ROBOT_COLORS[kind];
}

/* A robot's lamps show its mood: off, dim, suspicious, hunting, or about to attack. Most of them stay dark until the
   moment before they attack. */
export function lampOf(robot: Robot): number {
  const { kind, action, awareness, suspicion, windup, stunTime } = robot;
  if (!ROBOTS[kind].glows && windup <= 0) return 0;
  if (kind === "off") return stunTime > 0 ? 1.4 : 0.75;
  if (action === "down" || action === "sit") return 0.3;
  if (awareness === "asleep") return kind === "vending" ? 0.6 : 0.05;
  if (awareness === "patrol") return 0.3 + suspicion * 0.4;
  return windup > 0 || action === "crouch" ? 1.5 : 0.9;
}
