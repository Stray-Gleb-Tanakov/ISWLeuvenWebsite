/* How heavy everything is. Times in seconds, distances in tiles, and shares from 0 to 1. */

import type { AmmoType, WeaponId } from "./types";

/* ---------- lifting it ---------- */

interface Weight {
  /* From hanging down to ready. */
  raiseTime: number;
  /* How fast the player still walks with it up, and how fast they turn. */
  walking: number;
  turning: number;
}

export const WEIGHTS: Record<WeaponId, Weight> = {
  cutter: { raiseTime: 0.42, walking: 0.62, turning: 0.8 },
  stapler: { raiseTime: 0.38, walking: 0.62, turning: 0.72 },
  shredder: { raiseTime: 0.62, walking: 0.45, turning: 0.5 },
  ping: { raiseTime: 0.8, walking: 0.36, turning: 0.42 },
  iswlibur: { raiseTime: 0.9, walking: 0.5, turning: 0.55 },
};

export const HANDS = {
  /* It goes down faster than it came up. */
  lowering: 1.5,
  readyFrom: 0.9,
  switchTime: 0.55,
  /* Nobody holds anything still while they walk. */
  steadyWhileWalking: 0.35,
  steadyWhenCrouching: 1.5,
  /* Every radian the player turns takes this much of it away. */
  turningCosts: 1.1,
  walkingCosts: 0.9,
  /* A kick goes up at once, and a part of it comes back down by itself. */
  kickSpeed: 16,
  settles: 0.45,
  settleSpeed: 3.2,
  /* Whoever is out of breath does everything slower. */
  tired: 1.45,
  walkingWhileBusy: 0.7,
  withGrip: 0.7,
};

/* ---------- things that are swung ---------- */

export type Strike = "swing" | "blow" | "shove";

interface StrikeConfig {
  time: number;
  /* The moment in it that counts. */
  hitsAt: number;
  damage: number;
  reach: number;
  /* Half the width, in radians. */
  arc: number;
  push: number;
  stun: number;
  breath: number;
}

export const STRIKES: Record<Strike, StrikeConfig> = {
  /* From the hip, from one side to the other. */
  swing: { time: 0.86, hitsAt: 0.32, damage: 58, reach: 1.65, arc: 0.85, push: 3, stun: 0, breath: 0.1 },
  /* From above, with both hands. It has to be raised first. */
  blow: { time: 1.05, hitsAt: 0.2, damage: 140, reach: 1.85, arc: 0.5, push: 5, stun: 0.5, breath: 0.2 },
  /* With whatever is in the hands, for whoever is too close. */
  shove: { time: 0.7, hitsAt: 0.18, damage: 10, reach: 1.25, arc: 0.8, push: 7, stun: 0.55, breath: 0.14 },
};

export const BLADE = {
  whetted: 1.5,
  /* Up and down from where the player looks. */
  verticalReach: 1.1,
  /* This close it can't be missed. */
  alwaysWithin: 0.45,
  parryReach: 2,
  parryArc: 1.2,
  parrySpeedMultiplier: 1.7,
  parryDamageMultiplier: 4,
};

/* From this much damage on, a hit stops things that don't stop for anything else. */
export const HEAVY_HIT = 100;
/* Against somebody who hasn't noticed the player. */
export const FROM_BEHIND = 6;

/* ---------- guns ---------- */

export type GunId = "stapler" | "shredder" | "ping";

interface GunConfig {
  ammo: AmmoType;
  /* How many fit in it. */
  holds: number;
  damage: number;
  push: number;
  /* In radians, right after it was raised and once it's held still. */
  spread: readonly [wide: number, narrow: number];
  steadyTime: number;
  /* Up, as a slope. And backwards, in tiles per second. */
  kick: number;
  pushesBack: number;
  /* Between the trigger and the shot. */
  chargeTime: number;
  /* What has to be done by hand after every shot. */
  leverTime: number;
  reloadTime: number;
  /* Then this is the time for each of them. */
  isLoadedOneByOne: boolean;
}

export const GUNS: Record<GunId, GunConfig> = {
  stapler: {
    ammo: "staples",
    holds: 6,
    damage: 50,
    push: 1.6,
    spread: [0.17, 0.012],
    steadyTime: 1.05,
    kick: 0.075,
    pushesBack: 0.5,
    chargeTime: 0,
    leverTime: 0.62,
    reloadTime: 2,
    isLoadedOneByOne: false,
  },
  shredder: {
    ammo: "toner",
    holds: 2,
    damage: 250,
    push: 9,
    spread: [0.46, 0.22],
    steadyTime: 0.7,
    kick: 0.22,
    pushesBack: 3.4,
    chargeTime: 0,
    leverTime: 0.95,
    reloadTime: 1.05,
    isLoadedOneByOne: true,
  },
  ping: {
    ammo: "pings",
    holds: 1,
    damage: 260,
    push: 4,
    spread: [0.1, 0.006],
    steadyTime: 1.3,
    kick: 0.3,
    pushesBack: 2.2,
    chargeTime: 0.8,
    leverTime: 0.7,
    reloadTime: 2.4,
    isLoadedOneByOne: false,
  },
};

export const isGun = (weapon: WeaponId): weapon is GunId => weapon in GUNS;
