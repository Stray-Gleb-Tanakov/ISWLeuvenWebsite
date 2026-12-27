/* What the weapons sound like. Every one of them has a low part that can be felt, a sharp part, and then all
   the metal that has to be moved by hand. */

import { playNoise, playTone, softer, type SoundPosition } from "./audio";
import { GUNS } from "./handlingConfig";
import { randomBetween } from "./random";
import type { GameEvent, Point, WeaponId } from "./types";

export function playWeaponSound(event: GameEvent, positionOf: (source: Point) => SoundPosition) {
  switch (event.type) {
    case "windsUp":
      return playEffort(event.strike === "swing" ? 0.7 : 1);
    case "swing":
      return playSwing(event.isHeavy);
    case "shoot":
      return playShot(event.weapon);
    case "outOfAmmo":
      return playClick();
    case "charges":
      return playCharging();
    case "reloads":
      return playReload(event.weapon);
    case "robotHit":
      return playHit(event.damage, softer(positionOf(event), 1));
  }
}

/* Cloth, leather, and somebody breathing in. */
function playEffort(share: number) {
  playNoise({ from: 520, to: 260, duration: 0.2, volume: 0.09 * share, filter: "bandpass", attack: 0.06 });
  playNoise({ from: 900, to: 1500, duration: 0.24, volume: 0.05 * share, filter: "bandpass", attack: 0.12 });
}

/* A lot of steel that doesn't want to stop. */
function playSwing(isHeavy: boolean) {
  const long = isHeavy ? 0.3 : 0.24;
  const loud = isHeavy ? 0.85 : 0.55;
  playNoise({ from: 260, to: isHeavy ? 1500 : 1100, duration: long, volume: loud, filter: "bandpass", attack: 0.05 });
  playNoise({ from: 130, to: 60, duration: long, volume: loud, attack: 0.04 });
  /* The whole arm rattles in its joint at the end. */
  playTone({ from: 1240, to: 1130, duration: 0.16, delay: long * 0.7, volume: loud * 0.03, wave: "triangle" });
}

/* A light hit is a knock. A heavy one goes in. */
function playHit(damage: number, { volume, pan }: SoundPosition) {
  const weight = Math.min(1, damage / 150);
  playNoise({
    from: 1500 - weight * 700,
    to: 160,
    duration: 0.09 + weight * 0.1,
    volume: volume * (0.24 + weight * 0.3),
    pan,
  });
  playTone({
    from: 120 - weight * 40,
    to: 42,
    duration: 0.12 + weight * 0.14,
    volume: volume * (0.16 + weight * 0.34),
    wave: "sine",
    pan,
  });
  if (weight < 0.35) return;
  for (let piece = 0; piece < 3; piece++) {
    const delay = 0.05 + Math.random() * 0.16;
    playNoise({
      from: randomBetween(1800, 3400),
      to: 900,
      duration: 0.03,
      delay,
      volume: volume * 0.1,
      filter: "bandpass",
      pan,
    });
  }
}

/* ---------- metal ---------- */

/* Everything that is moved by hand should sound like it weighs something. */
const METAL = 2;

function clack(delay: number, pitch: number, volume: number) {
  playNoise({
    from: 2300 * pitch,
    to: 900 * pitch,
    duration: 0.035,
    delay,
    volume: volume * METAL,
    filter: "bandpass",
  });
  playNoise({ from: 380 * pitch, to: 140 * pitch, duration: 0.06, delay, volume: volume * METAL * 0.9 });
}

function slide(delay: number, duration: number, pitch: number, volume: number) {
  playNoise({
    from: 1300 * pitch,
    to: 2100 * pitch,
    duration,
    delay,
    volume: volume * METAL,
    filter: "bandpass",
    attack: duration * 0.4,
  });
}

function playClick() {
  clack(0, 1.3, 0.16);
}

/* ---------- shots ---------- */

function playShot(weapon: WeaponId) {
  if (weapon === "stapler") playStaplerShot();
  else if (weapon === "shredder") playShredderShot();
  else playPing();
}

/* A hammer on an anvil, and then the lever: up, over the spring, and home. */
function playStaplerShot() {
  playNoise({ from: 2600, to: 240, duration: 0.09, volume: 0.62 });
  playTone({ from: 170, to: 48, duration: 0.14, volume: 0.5, wave: "sine" });
  playNoise({ from: 3600, to: 1800, duration: 0.03, volume: 0.24, filter: "bandpass" });
  const { leverTime } = GUNS.stapler;
  slide(leverTime * 0.24, 0.13, 0.8, 0.1);
  clack(leverTime * 0.52, 0.8, 0.2);
  clack(leverTime * 0.84, 1.1, 0.24);
}

function playShredderShot() {
  playNoise({ from: 1500, to: 60, duration: 0.55, volume: 1 });
  playNoise({ from: 160, to: 45, duration: 0.6, volume: 0.9 });
  playTone({ from: 88, to: 30, duration: 0.45, volume: 0.75, wave: "sine" });
  /* Paper, for a while. */
  playNoise({ from: 4200, to: 1600, duration: 0.7, delay: 0.1, volume: 0.09, filter: "bandpass" });
  const { leverTime } = GUNS.shredder;
  playNoise({
    from: 420,
    to: 900,
    duration: 0.2,
    delay: leverTime * 0.32,
    volume: 0.24,
    filter: "bandpass",
    attack: 0.08,
  });
  playNoise({ from: 180, to: 320, duration: 0.3, delay: leverTime * 0.5, volume: 0.22, attack: 0.05 });
  clack(leverTime * 0.92, 0.7, 0.2);
}

function playPing() {
  playTone({ from: 990, to: 960, duration: 0.9, volume: 0.24, wave: "sine" });
  playNoise({ from: 900, to: 70, duration: 0.4, volume: 0.7 });
  playTone({ from: 74, to: 34, duration: 0.4, volume: 0.6, wave: "sine" });
  playNoise({ from: 2600, to: 1500, duration: 0.8, delay: 0.12, volume: 0.05, filter: "highpass" });
}

/* It gets higher and higher, and then there's no way back. */
function playCharging() {
  const { chargeTime } = GUNS.ping;
  playTone({ from: 90, to: 520, duration: chargeTime, volume: 0.13, wave: "sawtooth", attack: 0.2 });
  playNoise({ from: 200, to: 1900, duration: chargeTime, volume: 0.12, filter: "bandpass", attack: 0.3 });
}

/* ---------- reloading ---------- */

/* At the same moments as in weaponPoses.ts. */
function playReload(weapon: WeaponId) {
  if (weapon === "stapler") {
    const { reloadTime } = GUNS.stapler;
    clack(reloadTime * 0.13, 0.9, 0.18);
    slide(reloadTime * 0.17, 0.16, 0.8, 0.12);
    slide(reloadTime * 0.56, 0.14, 1.2, 0.1);
    slide(reloadTime * 0.68, 0.16, 0.9, 0.12);
    clack(reloadTime * 0.79, 0.75, 0.28);
    return;
  }
  if (weapon === "shredder") {
    const { reloadTime } = GUNS.shredder;
    clack(reloadTime * 0.12, 0.6, 0.16);
    playNoise({ from: 300, to: 120, duration: 0.12, delay: reloadTime * 0.7, volume: 0.34 });
    clack(reloadTime * 0.9, 0.55, 0.26);
    return;
  }
  const { reloadTime } = GUNS.ping;
  for (let turn = 0; turn < 3; turn++) slide(reloadTime * (0.08 + turn * 0.05), 0.09, 0.6, 0.08);
  playNoise({ from: 260, to: 100, duration: 0.14, delay: reloadTime * 0.62, volume: 0.3 });
  for (let turn = 0; turn < 3; turn++) slide(reloadTime * (0.74 + turn * 0.045), 0.08, 0.6, 0.08);
  clack(reloadTime * 0.89, 0.6, 0.24);
}

