/* Where a weapon is at every moment, and which hands are on it. A pose is a place in the view (x to the right,
   y ahead, z up, in metres) and three turns. Everything that moves here has weight: it starts slowly, and it
   goes too far before it stops. */

import { progressOf } from "./handling";
import { STRIKES } from "./handlingConfig";
import type { Grip } from "./gloves";
import type { Vector } from "./model";
import type { Hands, WeaponId } from "./types";

export interface Pose {
  at: Vector;
  /* To the left, up, and leaning over to the right. */
  yaw: number;
  pitch: number;
  roll: number;
}

const mix = (from: number, to: number, share: number): number => from + (to - from) * share;

export function mixPoses(from: Pose, to: Pose, share: number): Pose {
  const at: Vector = [0, 1, 2].map((axis) => mix(from.at[axis], to.at[axis], share)) as unknown as Vector;
  return {
    at,
    yaw: mix(from.yaw, to.yaw, share),
    pitch: mix(from.pitch, to.pitch, share),
    roll: mix(from.roll, to.roll, share),
  };
}

/* From 0 to 1 between two moments, slow at both ends. */
export function phase(time: number, from: number, to: number): number {
  const share = Math.max(0, Math.min(1, (time - from) / (to - from)));
  return share * share * (3 - 2 * share);
}

/* The same, but it goes a bit too far and comes back. */
export function heavyPhase(time: number, from: number, to: number): number {
  const share = Math.max(0, Math.min(1, (time - from) / (to - from)));
  return phase(time, from, to) + Math.sin(share * Math.PI) * share * 0.16;
}

/* Out, and back again. */
export const thereAndBack = (time: number, from: number, there: number, to: number): number => {
  return phase(time, from, there) * (1 - phase(time, there, to));
};

/* ---------- hanging down, and lifted ---------- */

const DOWN: Record<WeaponId, Pose> = {
  cutter: { at: [0.27, 0.42, -0.35], yaw: 0.1, pitch: -1.02, roll: 0.12 },
  stapler: { at: [0.24, 0.4, -0.32], yaw: 0.34, pitch: -0.42, roll: 0.14 },
  shredder: { at: [0.17, 0.42, -0.42], yaw: 0.36, pitch: -0.42, roll: 0.12 },
  ping: { at: [0.23, 0.44, -0.41], yaw: 0.42, pitch: -0.4, roll: 0.16 },
  iswlibur: { at: [0.3, 0.46, -0.36], yaw: 0.1, pitch: -0.86, roll: 0.16 },
};

const LIFTED: Record<WeaponId, Pose> = {
  /* Over the shoulder, with both hands. */
  cutter: { at: [0.2, 0.42, -0.1], yaw: 0.2, pitch: 0.1, roll: 0.42 },
  stapler: { at: [0.055, 0.42, -0.19], yaw: 0.02, pitch: 0.02, roll: 0 },
  shredder: { at: [0.045, 0.42, -0.31], yaw: 0.03, pitch: 0.03, roll: 0 },
  ping: { at: [0.075, 0.42, -0.25], yaw: 0.03, pitch: 0.03, roll: 0.02 },
  iswlibur: { at: [0.12, 0.44, -0.24], yaw: 0.1, pitch: -0.5, roll: 0.1 },
};

/* ---------- strikes ---------- */

interface Keyframe {
  time: number;
  pose: Pose;
}

/* Keyframes run from 0 to 1. Every one of them is reached with a stop, except for the hit. */
function poseBetween(frames: Keyframe[], time: number): Pose {
  const next = frames.findIndex((frame) => frame.time > time);
  if (next < 0) return frames[frames.length - 1].pose;
  if (next === 0) return frames[0].pose;
  const [from, to] = [frames[next - 1], frames[next]];
  return mixPoses(from.pose, to.pose, phase(time, from.time, to.time));
}

function swingPose(rest: Pose, { side, ...hands }: Hands): Pose {
  const hitsAt = STRIKES.swing.hitsAt / STRIKES.swing.time;
  const isFromRight = side === 1;
  const wound: Pose = isFromRight
    ? { at: [0.42, 0.36, -0.13], yaw: -0.5, pitch: -0.25, roll: 0.95 }
    : { at: [-0.12, 0.38, -0.17], yaw: 0.7, pitch: -0.35, roll: -1.15 };
  /* Right across the view, from one shoulder to the other hip. */
  const hitting: Pose = isFromRight
    ? { at: [0.22, 0.4, -0.2], yaw: 0.25, pitch: -0.72, roll: -0.5 }
    : { at: [0.0, 0.42, -0.24], yaw: -0.25, pitch: -0.75, roll: 0.55 };
  const through: Pose = isFromRight
    ? { at: [-0.06, 0.36, -0.33], yaw: 0.7, pitch: -0.75, roll: -1.5 }
    : { at: [0.4, 0.4, -0.36], yaw: -0.6, pitch: -0.75, roll: 1.35 };
  return poseBetween(
    [
      { time: 0, pose: rest },
      { time: hitsAt - 0.09, pose: wound },
      { time: hitsAt, pose: hitting },
      { time: hitsAt + 0.12, pose: through },
      { time: 0.72, pose: through },
      { time: 1, pose: rest },
    ],
    progressOf({ side, ...hands }),
  );
}

function blowPose(rest: Pose, hands: Hands): Pose {
  const hitsAt = STRIKES.blow.hitsAt / STRIKES.blow.time;
  const highest: Pose = { at: [0.12, 0.34, 0.05], yaw: 0.06, pitch: 0.7, roll: 0.16 };
  const landed: Pose = { at: [0.05, 0.4, -0.3], yaw: 0.05, pitch: -1.42, roll: -0.06 };
  return poseBetween(
    [
      { time: 0, pose: LIFTED.cutter },
      { time: hitsAt * 0.6, pose: highest },
      { time: hitsAt, pose: landed },
      /* It takes a while to get it out of the floor. */
      { time: 0.62, pose: { ...landed, at: [0.05, 0.39, -0.33] } },
      { time: 1, pose: rest },
    ],
    progressOf(hands),
  );
}

function shovePose(rest: Pose, hands: Hands): Pose {
  const hitsAt = STRIKES.shove.hitsAt / STRIKES.shove.time;
  const back: Pose = { at: [0.12, 0.28, -0.26], yaw: 0.95, pitch: 0.1, roll: -0.1 };
  const out: Pose = { at: [0.1, 0.62, -0.2], yaw: 1.2, pitch: 0.05, roll: -0.12 };
  return poseBetween(
    [
      { time: 0, pose: rest },
      { time: hitsAt * 0.6, pose: back },
      { time: hitsAt, pose: out },
      { time: 0.5, pose: out },
      { time: 1, pose: rest },
    ],
    progressOf(hands),
  );
}

/* ---------- everything together ---------- */

const KICKED: Record<WeaponId, Pose> = {
  cutter: { at: [0, 0, 0], yaw: 0, pitch: 0, roll: 0 },
  stapler: { at: [0.01, -0.075, 0.035], yaw: -0.03, pitch: 0.34, roll: 0.05 },
  shredder: { at: [0.02, -0.13, 0.05], yaw: -0.05, pitch: 0.3, roll: 0.06 },
  ping: { at: [0.02, -0.14, 0.06], yaw: -0.05, pitch: 0.4, roll: 0.08 },
  iswlibur: { at: [0.03, -0.12, 0.05], yaw: -0.1, pitch: 0.35, roll: 0.1 },
};

/* Tilted, so that the hands can get to where the ammo goes. */
const OPENED: Partial<Record<WeaponId, Pose>> = {
  /* Pointing up, so that what comes out of the back can be seen. */
  stapler: { at: [0.07, 0.42, -0.08], yaw: 0.2, pitch: 0.92, roll: 0.24 },
  shredder: { at: [0.06, 0.44, -0.36], yaw: 0.2, pitch: -0.36, roll: -0.12 },
  ping: { at: [0.06, 0.36, -0.24], yaw: 0.72, pitch: 0.24, roll: -0.2 },
};

const plusPose = (pose: Pose, extra: Pose, share: number): Pose => ({
  at: [0, 1, 2].map((axis) => pose.at[axis] + extra.at[axis] * share) as unknown as Vector,
  yaw: pose.yaw + extra.yaw * share,
  pitch: pose.pitch + extra.pitch * share,
  roll: pose.roll + extra.roll * share,
});

/* recoil goes from 1 back to 0 after a shot. */
export function poseOf(weapon: WeaponId, hands: Hands, recoil: number): Pose {
  const rest = mixPoses(DOWN[weapon], LIFTED[weapon], heavyPhase(hands.raised, 0, 1));
  if (hands.work === "swing") return swingPose(rest, hands);
  if (hands.work === "blow") return blowPose(DOWN.cutter, hands);
  if (hands.work === "shove") return shovePose(rest, hands);
  const time = progressOf(hands);
  const kicked = plusPose(rest, KICKED[weapon], recoil);
  const opened = OPENED[weapon];
  if (hands.work === "reload" && opened) {
    return mixPoses(kicked, opened, phase(time, 0, 0.16) * (1 - phase(time, 0.84, 1)));
  }
  if (hands.work === "lever") {
    /* It has to be pulled towards the player, and that can be seen. */
    const tilt: Pose = { at: [0, -0.04, -0.03], yaw: 0.16, pitch: -0.1, roll: -0.16 };
    return plusPose(kicked, tilt, thereAndBack(time, 0.18, 0.5, 0.96));
  }
  return kicked;
}

/* ---------- the hands on it ---------- */

const POCKET: Vector = [-0.3, 0.2, -0.75];
const between = (from: Vector, to: Vector, share: number): Vector => {
  return [mix(from[0], to[0], share), mix(from[1], to[1], share), mix(from[2], to[2], share)];
};

/* The right one holds on to it all the time. */
export const RIGHT_HAND: Record<WeaponId, Grip> = {
  cutter: { at: [0, 0, 0.03], thickness: 0.02 },
  stapler: { at: [0, 0, -0.05], turn: { pitch: 0.2 }, thickness: 0.024 },
  shredder: { at: [0, 0, -0.05], turn: { pitch: 0.18 }, thickness: 0.027 },
  ping: { at: [0, 0, -0.05], turn: { pitch: 0.18 }, thickness: 0.027 },
  iswlibur: { at: [0, 0, 0.035], thickness: 0.021 },
};

const FLAT = Math.PI / 2;

/* Where the left one belongs while nothing happens. Null if it isn't on the weapon. */
function restingLeftHand(weapon: WeaponId, hands: Hands): Grip | null {
  const isLifted = hands.raised > 0.25 || hands.work === "blow";
  if (weapon === "cutter") return isLifted ? { at: [0, 0, -0.065], thickness: 0.021, isLeft: true } : null;
  if (weapon === "iswlibur") return { at: [0, 0, -0.07], thickness: 0.021, isLeft: true };
  if (weapon === "stapler") {
    return isLifted ? { at: [0, 0.25, -0.075], turn: { pitch: -FLAT, yaw: 0.2 }, thickness: 0.03, isLeft: true } : null;
  }
  if (weapon === "shredder") return { at: [-0.1, 0.25, 0.26], turn: { roll: FLAT }, thickness: 0.018, isLeft: true };
  return { at: [0, 0.255, -0.02], turn: { pitch: -FLAT, yaw: 0.3 }, thickness: 0.045, isLeft: true };
}

export interface Moving {
  /* From 0 to 1, for the parts of the weapons that move. See modelsWeapons.ts. */
  lever: number;
  rail: number;
  lid: number;
  cord: number;
  open: number;
  left: Grip | null;
  /* What the left hand brings: in the space of the weapon, or null. */
  carries: Vector | null;
}

const toPocket = (grip: Grip, share: number): Grip => ({ ...grip, at: between(grip.at, POCKET, share) });

/* What moves on the weapon, and what the left hand does about it. */
export function movingParts(weapon: WeaponId, hands: Hands): Moving {
  const left = restingLeftHand(weapon, hands);
  const still: Moving = { lever: 0, rail: 0, lid: 0, cord: 0, open: 0, left, carries: null };
  const time = progressOf(hands);
  if (hands.work === "lever") return pullLever(weapon, time, still);
  if (hands.work === "reload") return reload(weapon, time, still);
  return still;
}

function pullLever(weapon: WeaponId, time: number, still: Moving): Moving {
  const pulled = thereAndBack(time, 0.22, 0.55, 0.86);
  const isOnIt = phase(time, 0.04, 0.2) * (1 - phase(time, 0.88, 1));
  const start = still.left ?? { at: POCKET, thickness: 0.02, isLeft: true };
  if (weapon === "stapler") {
    const angle = pulled * 0.95;
    const end: Vector = [-0.03, -0.02 + Math.cos(angle) * 0.29, 0.125 + Math.sin(angle) * 0.29];
    const onLever: Grip = { at: end, turn: { roll: FLAT }, thickness: 0.017, isLeft: true };
    return { ...still, lever: pulled, left: { ...onLever, at: between(start.at, end, isOnIt) } };
  }
  if (weapon === "shredder") {
    /* It has to be started again, like a chainsaw. */
    const cord = thereAndBack(time, 0.3, 0.52, 0.72);
    const end: Vector = [0.24, 0.05 - cord * 0.3, 0.1];
    const onCord: Grip = { at: end, thickness: 0.014, isLeft: true };
    return { ...still, cord, left: { ...onCord, at: between(start.at, end, isOnIt) } };
  }
  return still;
}

function reload(weapon: WeaponId, time: number, still: Moving): Moving {
  const start = still.left ?? { at: POCKET, thickness: 0.02, isLeft: true };
  /* Down to the pocket, and back up with something in it. */
  const isAway = phase(time, 0.1, 0.32) * (1 - phase(time, 0.36, 0.6));
  if (weapon === "stapler") {
    const rail = phase(time, 0.12, 0.26) * (1 - phase(time, 0.68, 0.8));
    const behind: Vector = [-0.01, -0.09 - rail * 0.13, -0.03];
    const left: Grip = { at: behind, turn: { roll: FLAT * 0.7, yaw: 0.5 }, thickness: 0.026, isLeft: true };
    const onIt = phase(time, 0, 0.12) * (1 - phase(time, 0.86, 1));
    const at = between(between(start.at, behind, onIt), POCKET, isAway);
    return { ...still, rail, left: { ...left, at }, carries: time > 0.34 && time < 0.7 ? at : null };
  }
  if (weapon === "shredder") {
    const lid = phase(time, 0.02, 0.2) * (1 - phase(time, 0.82, 0.95));
    const above: Vector = [-0.02, 0.06, 0.29 - phase(time, 0.6, 0.76) * 0.07];
    const onIt = phase(time, 0, 0.15) * (1 - phase(time, 0.8, 1));
    const at = between(between(start.at, above, onIt), POCKET, isAway);
    const left: Grip = { at, turn: { roll: FLAT * 0.8 }, thickness: 0.03, isLeft: true };
    return { ...still, lid, left, carries: time > 0.34 && time < 0.76 ? at : null };
  }
  const open = phase(time, 0.1, 0.24) * (1 - phase(time, 0.72, 0.88));
  const atCan: Vector = [-0.02, 0.42 + open * 0.14, 0.085];
  const onIt = phase(time, 0, 0.12) * (1 - phase(time, 0.88, 1));
  const at = between(between(start.at, atCan, onIt), POCKET, isAway);
  const left: Grip = { at, turn: { pitch: FLAT }, thickness: 0.07, isLeft: true };
  return {
    ...still,
    open,
    left: time < 0.04 ? toPocket(start, 0) : left,
    carries: time > 0.34 && time < 0.72 ? at : null,
  };
}
