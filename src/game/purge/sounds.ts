/* Which sound belongs to which event in the game. */

import { CENTRED, playNoise, playTone, type SoundPosition } from "./audio";
import { angleTo, distanceBetween } from "./geometry";
import type { Game, GameEvent, Point, RobotKind, WeaponId } from "./types";

const HEARING_RANGE = 16;

export function playEventSounds(game: Game) {
  for (const event of game.events) playEventSound(game, event);
}

/* Closer is louder, and sounds come from the side they happen on. */
function positionOf(game: Game, source: Point): SoundPosition {
  const distance = distanceBetween(game.player, source);
  const angle = angleTo(game.player, source) - game.player.angle;
  const closeness = Math.min(1, distance / 2);
  return {
    volume: Math.max(0, 1 - distance / HEARING_RANGE),
    pan: Math.sin(angle) * closeness * 0.8,
  };
}

function playEventSound(game: Game, event: GameEvent) {
  const position = "x" in event ? positionOf(game, event) : CENTRED;
  switch (event.type) {
    case "footstep":
      return playFootstep(event.loudness);
    case "swing":
      return playSwing(event.combo);
    case "shoot":
      return playShot(event.weapon);
    case "outOfAmmo":
      return playNoise({ from: 3000, to: 2000, duration: 0.03, volume: 0.2, filter: "highpass" });
    case "bladeThrown":
      return playBladeThrow();
    case "bladeCaught":
      return playTone({ from: 1500, to: 1100, duration: 0.05, volume: 0.14, wave: "triangle" });
    case "clang":
      return playClang(position);
    case "reflect":
      playTone({ from: 1760, to: 2640, duration: 0.14, volume: 0.24, wave: "triangle" });
      return playTone({ from: 2640, to: 3520, duration: 0.2, volume: 0.13, wave: "triangle" });
    case "robotHit":
      return playNoise({
        from: 1700,
        to: 500,
        duration: 0.05,
        filter: "bandpass",
        ...quieter(position, 0.26),
      });
    case "robotKilled":
      return playRobotBreaking(event.kind === "walker", position);
    case "explosion":
      playNoise({ from: 900, to: 45, duration: 0.6, ...position });
      return playTone({
        from: 110,
        to: 28,
        duration: 0.5,
        wave: "sine",
        ...quieter(position, 0.6),
      });
    case "robotShoots":
      return playRobotShot(event.kind, position);
    case "sweeperBeeps":
      return playBeeps(position);
    case "robotSuspicious":
      return playTone({
        from: 300,
        to: 420,
        duration: 0.22,
        wave: "sine",
        ...quieter(position, 0.22),
      });
    case "robotNotices":
      playTone({ from: 330, to: 620, duration: 0.09, ...quieter(position, 0.16) });
      return playTone({ from: 620, to: 480, duration: 0.12, delay: 0.09, ...quieter(position, 0.14) });
    case "robotGivesUp":
      return playTone({
        from: 420,
        to: 260,
        duration: 0.3,
        wave: "sine",
        ...quieter(position, 0.16),
      });
    case "doorBroken":
      playNoise({ from: 500, to: 90, duration: 0.4, ...quieter(position, 0.7) });
      return playTone({ from: 100, to: 40, duration: 0.3, ...quieter(position, 0.35) });
    case "lockerOpened":
      return playLocker(event.content === "sweeper");
    case "pickup":
      return playPickup(event.kind === "fuse" || event.newWeapon !== undefined);
    case "torch":
      return playNoise({ from: 2600, duration: 0.02, volume: 0.25, filter: "highpass" });
    case "waveComes":
      playTone({ from: 82, to: 78, duration: 1.1, volume: 0.35, wave: "sawtooth" });
      return playTone({ from: 116, to: 110, duration: 1.1, volume: 0.25, wave: "sawtooth", delay: 0.35 });
    case "torchEmpty":
      return playTone({ from: 420, to: 60, duration: 0.5, volume: 0.2, wave: "sawtooth" });
    case "ventRattles":
      return playVentRattle(position);
    case "ventOpens":
      playNoise({ from: 1600, to: 200, duration: 0.4, ...quieter(position, 0.9) });
      return playClang(position);
    case "firewallBreaks":
      playNoise({ from: 900, to: 90, duration: 0.7, ...quieter(position, 0.9) });
      return playClang(position);
    case "bite":
      playNoise({ from: 2400, to: 500, duration: 0.08, volume: 0.4, filter: "bandpass" });
      return playTone({ from: 190, to: 70, duration: 0.14, volume: 0.3, wave: "sawtooth" });
    case "beamCharges":
      return playTone({ from: 180, to: 1500, duration: 1.2, ...quieter(position, 0.24) });
    case "beamFires":
      playTone({ from: 1900, to: 300, duration: 0.25, ...quieter(position, 0.4) });
      return playNoise({ from: 6000, to: 1200, duration: 0.2, ...quieter(position, 0.35) });
    case "robotMoves":
      return playRobotSteps(event.kind, position);
    case "jump":
      return playNoise({ from: 300, to: 700, duration: 0.09, volume: 0.14, filter: "bandpass" });
    case "landed":
      return playNoise({ from: 240, to: 60, duration: 0.14, volume: 0.1 + event.impact * 0.05 });
    case "liftMoves":
      playTone({ from: 70, to: 110, duration: 1.4, wave: "sawtooth", ...quieter(position, 0.2) });
      return playNoise({ from: 400, duration: 1.4, ...quieter(position, 0.12) });
    case "cameraBroken":
      playNoise({ from: 5200, to: 900, duration: 0.3, filter: "highpass", ...quieter(position, 0.6) });
      return playTone({ from: 1400, to: 90, duration: 0.35, ...quieter(position, 0.2) });
    case "alarm":
      return playAlarm();
    case "dash":
      return playNoise({ from: 500, to: 2400, duration: 0.16, volume: 0.28, filter: "bandpass" });
    case "playerHurt":
      playTone({ from: 170, to: 65, duration: 0.18, volume: 0.4, wave: "sawtooth" });
      return playNoise({ from: 520, to: 160, duration: 0.14, volume: 0.4 });
    case "playerDied":
      playTone({ from: 220, to: 28, duration: 1.4, volume: 0.5, wave: "sawtooth" });
      return playNoise({ from: 400, to: 40, duration: 1.2, volume: 0.5 });
    case "sudo":
      playTone({ from: 55, to: 880, duration: 0.5, volume: 0.34, wave: "sawtooth" });
      return playNoise({ from: 140, to: 60, duration: 1.3, delay: 0.4 });
    case "liftPowered":
      playTone({ from: 784, duration: 0.35, volume: 0.2, wave: "sine" });
      return playTone({ from: 587, duration: 0.55, volume: 0.2, wave: "sine", delay: 0.24 });
    case "nightShiftArrives":
      return playNightShiftArrival();
    case "nightShiftMoves":
      return playScrape(position);
    case "nightShiftTouches":
      playTone({ from: 90, to: 30, duration: 1.2, volume: 0.6, wave: "sawtooth" });
      return playNoise({ from: 1200, to: 80, duration: 0.8, volume: 0.6 });
    case "torchDies":
    case "nexusDown":
      return playTone({ from: 240, to: 40, duration: 0.6, volume: 0.35, wave: "sawtooth" });
    case "torchReturns":
      return playTone({ from: 60, to: 120, duration: 0.6, volume: 0.35, wave: "sawtooth" });
    case "nexusSits":
      return playTone({ from: 300, to: 180, duration: 0.2, volume: 0.3, wave: "triangle" });
  }
}

/* Metal shaking in its frame. */
function playVentRattle(position: SoundPosition) {
  for (let shake = 0; shake < 9; shake++) {
    const delay = shake * 0.09;
    const from = shake % 2 === 0 ? 900 : 1300;
    const volume = quieter(position, 0.55);
    playNoise({ from, to: 700, duration: 0.05, filter: "bandpass", sharpness: 4, delay, ...volume });
  }
}

/* What the player hears of robots they can't see. */
function playRobotSteps(kind: RobotKind, position: SoundPosition) {
  switch (kind) {
    case "crawler":
      return playNoise({
        from: 3400,
        to: 2200,
        duration: 0.03,
        filter: "bandpass",
        sharpness: 5,
        ...quieter(position, 0.3),
      });
    case "mouse":
      return playTone({ from: 2300, to: 2900, duration: 0.05, wave: "sine", ...quieter(position, 0.1) });
    case "sweeper":
      return playTone({ from: 95, to: 120, duration: 0.45, wave: "sawtooth", ...quieter(position, 0.12) });
    default:
      return playNoise({ from: 170, to: 50, duration: 0.18, ...quieter(position, 0.55) });
  }
}

/* Three rising calls. */
function playAlarm() {
  for (let call = 0; call < 3; call++) {
    const delay = call * 0.42;
    playTone({ from: 520, to: 880, duration: 0.36, volume: 0.22, wave: "sawtooth", delay });
  }
}

function quieter(position: SoundPosition, share: number): SoundPosition {
  return { volume: position.volume * share, pan: position.pan };
}

function playFootstep(loudness: number) {
  const volume = 0.05 + loudness * 0.035;
  playNoise({ from: 260, to: 90, duration: 0.08, volume });
}

function playSwing(combo: number) {
  const isFinisher = combo === 3;
  playNoise({
    from: isFinisher ? 700 : 1100,
    to: isFinisher ? 3200 : 4200,
    duration: isFinisher ? 0.2 : 0.13,
    volume: 0.35,
    filter: "bandpass",
    sharpness: 2.2,
  });
}

function playShot(weapon: WeaponId) {
  if (weapon === "stapler") {
    playNoise({ from: 3200, to: 700, duration: 0.06, volume: 0.32, filter: "bandpass" });
    playTone({ from: 240, to: 90, duration: 0.05, volume: 0.16 });
  } else if (weapon === "shredder") {
    playNoise({ from: 1900, to: 120, duration: 0.34, volume: 0.95 });
    playTone({ from: 130, to: 38, duration: 0.26, volume: 0.6, wave: "sawtooth" });
  } else {
    playTone({ from: 880, to: 1320, duration: 0.1, volume: 0.24, wave: "triangle" });
    playTone({ from: 440, to: 210, duration: 0.2, volume: 0.2 });
  }
}

function playBladeThrow() {
  for (let turn = 0; turn < 4; turn++) {
    playNoise({
      from: 1400,
      to: 2600,
      duration: 0.07,
      delay: turn * 0.09,
      volume: 0.2 - turn * 0.03,
      filter: "bandpass",
      sharpness: 3,
    });
  }
}

function playClang(position: SoundPosition) {
  const wave = "triangle";
  playTone({ from: 2100, to: 1500, duration: 0.12, wave, ...quieter(position, 0.14) });
  playTone({ from: 3170, to: 2900, duration: 0.07, ...quieter(position, 0.08) });
}

function playRobotBreaking(isBig: boolean, position: SoundPosition) {
  const duration = isBig ? 0.5 : 0.28;
  playNoise({ from: isBig ? 700 : 1300, to: 90, duration, ...quieter(position, 0.55) });
  const pitch = isBig ? 190 : 420;
  playTone({ from: pitch, to: 45, duration, wave: "sawtooth", ...quieter(position, 0.26) });
}

function playRobotShot(kind: RobotKind, position: SoundPosition) {
  if (kind === "printer") {
    const volume = quieter(position, 0.22);
    playNoise({ from: 2600, to: 3400, duration: 0.05, filter: "bandpass", ...volume });
  } else if (kind === "nexus") {
    playTone({ from: 210, to: 80, duration: 0.2, wave: "sawtooth", ...quieter(position, 0.42) });
    playNoise({ from: 600, to: 260, duration: 0.14, ...quieter(position, 0.4) });
  } else {
    const isWalker = kind === "walker";
    const from = isWalker ? 150 : 620;
    const to = isWalker ? 60 : 260;
    playTone({ from, to, duration: 0.13, ...quieter(position, 0.22) });
  }
}

function playBeeps(position: SoundPosition) {
  for (let beep = 0; beep < 4; beep++) {
    playTone({ from: 1568, duration: 0.045, delay: beep * 0.095, ...quieter(position, 0.24) });
  }
}

function playLocker(hasSweeper: boolean) {
  const duration = 0.35;
  playNoise({ from: 700, to: 1500, duration, volume: 0.22, filter: "bandpass", sharpness: 9 });
  playTone({ from: 180, to: 230, duration, volume: 0.08, wave: "sawtooth" });
  if (hasSweeper) playTone({ from: 1568, duration: 0.3, volume: 0.35, delay: 0.1 });
}

function playPickup(isImportant: boolean) {
  if (!isImportant) {
    playTone({ from: 660, to: 880, duration: 0.07, volume: 0.14, wave: "triangle" });
    return;
  }
  playTone({ from: 196, duration: 0.08, volume: 0.2 });
  playTone({ from: 294, duration: 0.08, volume: 0.2, delay: 0.08 });
  playTone({ from: 392, duration: 0.22, volume: 0.22, delay: 0.16 });
}

/* Two low notes that don't fit together. */
function playNightShiftArrival() {
  playTone({ from: 58, to: 52, duration: 3, volume: 0.45, wave: "sine" });
  playTone({ from: 61.5, to: 55.5, duration: 3, volume: 0.35, wave: "sine" });
  playNoise({ from: 300, to: 90, duration: 1.4, volume: 0.2, delay: 0.4 });
}

/* Something heavy, dragged over the floor. */
function playScrape(position: SoundPosition) {
  const volume = quieter(position, 0.5);
  playNoise({ from: 380, to: 900, duration: 0.3, filter: "bandpass", sharpness: 5, ...volume });
}
