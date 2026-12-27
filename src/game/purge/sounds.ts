/* Which sound belongs to which event in the game. */

import { playArchiveSound } from "./archiveSounds";
import { CENTRED, playNoise, playTone, softer, type SoundPosition } from "./audio";
import { playDayShiftSound } from "./dayShiftSounds";
import { angleTo, distanceBetween } from "./geometry";
import { playCanteenSound } from "./canteenSounds";
import { playHidingSound } from "./hidingSounds";
import { playIceSound } from "./iceSounds";
import { playHouseSound } from "./houseSounds";
import { isOnIce } from "./ice";
import { surfaceAt, tileIndex } from "./level";
import { playLiftSound } from "./liftSounds";
import { heardFrom } from "./seam";
import {
  playBusStep,
  playGenerator,
  playIceCrack,
  playIceStep,
  playSnowStep,
} from "./snowSounds";
import { playStreetSound } from "./streetSounds";
import { playSuitSound } from "./suitSounds";
import type { Ending, Game, GameEvent, Point, RobotKind } from "./types";
import { BUS } from "./specialConfig";
import { playWallSound } from "./wallSounds";
import { playStoreySound } from "./storeySounds";
import { playClubSound } from "./clubSounds";
import { playWeaponSound } from "./weaponSounds";
import { playHelpdeskSound } from "./helpdeskSounds";
import { playRootSound } from "./rootSounds";
import { playNexusSound } from "./nexusSounds";
import { playWinterSound } from "./winterSounds";

const HEARING_RANGE = 16;
const CAR_HEARING_RANGE = 45;

export function playEventSounds(game: Game) {
  for (const event of game.events) {
    playEventSound(game, event);
    const place = (source: Point) => positionOf(game, source);
    if (game.stuckLift) playLiftSound(event, place);
    playArchiveSound(event, place);
    playDayShiftSound(event, place);
    playHidingSound(event, place);
    playCanteenSound(event, place);
    playIceSound(event, place);
    playClubSound(event, place);
    playHelpdeskSound(event, place);
    playRootSound(event, place);
    playNexusSound(event, place);
    playWeaponSound(event, place);
    playStoreySound(event, place);
    playWallSound(event, place);
    if (game.panelki) playHouseSound(event, place);
    if (game.snow) playWinterSound(event, place);
    playStreetSound(event, place, (source) => farPositionOf(game, source, CAR_HEARING_RANGE));
  }
}

/* A lot of weight on something soft, and then the claws. */
function playPaw(position: SoundPosition) {
  playTone({ from: 92, to: 40, duration: 0.16, wave: "sine", ...softer(position, 0.36) });
  playNoise({ from: 320, to: 110, duration: 0.1, ...softer(position, 0.3) });
  for (const delay of [0.05, 0.075, 0.105]) {
    playNoise({ from: 3400, to: 2300, duration: 0.018, delay, filter: "bandpass", ...softer(position, 0.28) });
  }
}

/* The moment he lets go. */
function playSnarl(position: SoundPosition) {
  playTone({ from: 128, to: 66, duration: 0.42, wave: "sawtooth", ...softer(position, 0.4) });
  playTone({ from: 141, to: 71, duration: 0.42, wave: "sawtooth", ...softer(position, 0.34) });
  playNoise({ from: 900, to: 380, duration: 0.4, attack: 0.03, filter: "bandpass", ...softer(position, 1) });
}

/* Closer is louder, and sounds come from the side they happen on. */
function positionOf(game: Game, source: Point): SoundPosition {
  const { place, distance } = heardFrom(game.level, game.player, source);
  const angle = angleTo(game.player, place) - game.player.angle;
  const closeness = Math.min(1, distance / 2);
  return {
    volume: Math.max(0, 1 - distance / HEARING_RANGE),
    pan: Math.sin(angle) * closeness * 0.8,
  };
}

/* For things so heavy that they can be heard from far away. */
function farPositionOf(game: Game, source: Point, range: number): SoundPosition {
  const closeness = Math.max(0, 1 - distanceBetween(game.player, source) / range);
  return { volume: closeness ** 1.6, pan: positionOf(game, source).pan };
}

function playEventSound(game: Game, event: GameEvent) {
  const position = "x" in event ? positionOf(game, event) : CENTRED;
  switch (event.type) {
    case "footstep":
      return playStep(game, event.loudness);
    case "pants":
      return playPanting();
    case "clang":
      return playClang(position);
    case "reflect":
      playTone({ from: 1760, to: 2640, duration: 0.14, volume: 0.24, wave: "triangle" });
      return playTone({ from: 2640, to: 3520, duration: 0.2, volume: 0.13, wave: "triangle" });
    case "robotKilled":
      return playRobotBreaking(event.kind === "walker", position);
    case "explosion":
      playNoise({ from: 900, to: 45, duration: 0.6, ...position });
      return playTone({
        from: 110,
        to: 28,
        duration: 0.5,
        wave: "sine",
        ...softer(position, 0.6),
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
        ...softer(position, 0.22),
      });
    case "robotNotices":
      if (["dayshift", "copy"].includes(event.kind)) return;
      playTone({ from: 330, to: 620, duration: 0.09, ...softer(position, 0.16) });
      return playTone({
        from: 620,
        to: 480,
        duration: 0.12,
        delay: 0.09,
        ...softer(position, 0.14),
      });
    case "robotGivesUp":
      return playTone({
        from: 420,
        to: 260,
        duration: 0.3,
        wave: "sine",
        ...softer(position, 0.16),
      });
    case "doorBroken":
      playNoise({ from: 500, to: 90, duration: 0.4, ...softer(position, 0.7) });
      return playTone({ from: 100, to: 40, duration: 0.3, ...softer(position, 0.35) });
    case "lockerOpened":
      return playLocker(event.content === "sweeper");
    case "pickup":
      return playPickup(event.kind === "fuse" || event.newWeapon !== undefined);
    case "torch":
      return playNoise({ from: 2600, duration: 0.02, volume: 0.25, filter: "highpass" });
    case "plateFalls":
      playTone({ from: 320, to: 90, duration: 0.5, wave: "sawtooth", ...softer(position, 0.12) });
      return playNoise({ from: 900, to: 200, duration: 0.35, ...softer(position, 0.4) });
    case "bridgeBreaks":
      playNoise({ from: 700, to: 40, duration: 2.2, volume: 0.9 });
      playTone({ from: 90, to: 30, duration: 1.8, volume: 0.5, wave: "sawtooth" });
      return playTone({ from: 480, to: 140, duration: 1.1, volume: 0.15, wave: "sawtooth" });
    case "fallStarts":
      return playNoise({ from: 200, to: 1500, duration: 3, volume: 0.45, filter: "bandpass" });
    case "wallBursts":
      return playNoise({ from: 1100, to: 80, duration: 0.5, ...softer(position, 0.7) });
    case "debrisPasses":
      return playNoise({
        from: 500,
        to: 1900,
        duration: 0.35,
        filter: "bandpass",
        ...softer(position, 0.5),
      });
    case "groundInSight":
      return playTone({ from: 60, to: 240, duration: 3.2, volume: 0.3, wave: "sine" });
    case "landsInSnow":
      return playNoise({ from: 260, to: 50, duration: 1.4, volume: 1 });
    case "slides":
      return playNoise({ from: 1900, to: 1200, duration: 0.14, volume: 0.12, filter: "bandpass" });
    case "stairsOpen":
      playNoise({ from: 520, to: 120, duration: 0.7, volume: 0.5 });
      return playTone({ from: 233, duration: 1.6, volume: 0.09, wave: "triangle", delay: 0.4 });
    case "climbs":
      return playClimbing();
    case "wreckRises":
      playTone({ from: 70, to: 330, duration: 1.2, wave: "sawtooth", ...softer(position, 0.2) });
      return playNoise({
        from: 400,
        to: 1500,
        duration: 1.1,
        filter: "bandpass",
        sharpness: 5,
        ...softer(position, 0.6),
      });
    case "badgeFound":
      /* The sound the Intern made when it talked, but slower. */
      playTone({ from: 880, to: 1180, duration: 0.3, volume: 0.08, wave: "triangle" });
      return playTone({ from: 990, to: 740, duration: 0.9, volume: 0.08, wave: "triangle", delay: 0.4 });
    case "dogBarks":
      playTone({ from: 260, to: 95, duration: 0.18, wave: "sawtooth", ...softer(position, 0.4) });
      return playTone({
        from: 230,
        to: 85,
        duration: 0.2,
        wave: "sawtooth",
        delay: 0.26,
        ...softer(position, 0.36),
      });
    case "bellRings":
      playTone({ from: 659, duration: 1.1, volume: 0.22, wave: "triangle" });
      return playTone({ from: 523, duration: 1.6, volume: 0.22, wave: "triangle", delay: 0.42 });
    case "endingStarts":
      return playEnding(event.ending);
    case "robotDodges":
      return playTone({
        from: 380,
        to: 760,
        duration: 0.09,
        wave: "triangle",
        ...softer(position, 0.16),
      });
    case "cableCut":
      playNoise({ from: 5200, duration: 0.03, volume: 0.4, filter: "highpass" });
      return playTone({ from: 900, to: 240, duration: 0.35, volume: 0.16, wave: "triangle" });
    case "placeFound":
      playTone({ from: 220, duration: 2.2, volume: 0.1, wave: "triangle" });
      return playTone({ from: 330, duration: 2.6, volume: 0.07, wave: "triangle", delay: 0.25 });
    case "snowmanSeen":
      return playTone({ from: 156, to: 147, duration: 2.4, volume: 0.16, wave: "triangle" });
    case "busSteps":
      return playBusStep(farPositionOf(game, event, BUS.hearingRange));
    case "cordPulled":
      return playGenerator(event.starts);
    case "lampLights":
      playNoise({ from: 3600, duration: 0.03, filter: "highpass", ...softer(position, 0.6) });
      return playTone({ from: 100, duration: 0.9, wave: "sawtooth", ...softer(position, 0.14) });
    case "iceCracks":
      return playIceCrack(event.amount);
    case "iceBreaks":
      playIceCrack(1);
      playNoise({ from: 900, to: 120, duration: 0.9, volume: 0.9 });
      return playNoise({ from: 300, to: 500, duration: 1.6, volume: 0.4, delay: 0.3 });
    case "moonOpens":
      return playTone({ from: 55, to: 82, duration: 3.4, volume: 0.4, wave: "sine" });
    case "offClicks":
      playNoise({ from: 3200, to: 2400, duration: 0.03, filter: "highpass", ...softer(position, 0.9) });
      return playTone({ from: 190, to: 130, duration: 0.05, wave: "square", ...softer(position, 0.6) });
    case "offCaught":
      playTone({ from: 1400, to: 90, duration: 0.7, volume: 0.3, wave: "sawtooth" });
      return playNoise({ from: 5000, to: 700, duration: 0.5, volume: 0.35, filter: "highpass" });
    case "offVanishes":
      return playNoise({ from: 700, to: 2200, duration: 0.25, volume: 0.12, filter: "bandpass" });
    case "offPhase":
      return playTone({ from: 62, to: 41, duration: 2.2, volume: 0.6, wave: "sawtooth" });
    case "offDies":
      /* The strip lights come on, one after the other. */
      for (const delay of [0, 0.35, 0.6, 0.95]) {
        playTone({ from: 120, duration: 0.5, volume: 0.12, wave: "square", delay });
        playNoise({ from: 4000, to: 3000, duration: 0.05, volume: 0.3, filter: "highpass", delay });
      }
      return;
    case "phoneRings":
      return playPhone(position);
    case "phoneAnswered":
      playNoise({ from: 1800, to: 1200, duration: 0.09, volume: 0.35, filter: "highpass" });
      return playNoise({ from: 900, to: 700, duration: 2.6, volume: 0.05, filter: "bandpass" });
    case "internSpeaks":
      playTone({ from: 880, to: 1180, duration: 0.07, volume: 0.09, wave: "triangle" });
      return playTone({ from: 990, to: 1320, duration: 0.09, volume: 0.09, wave: "triangle", delay: 0.09 });
    case "internDies":
      return playTone({ from: 1180, to: 160, duration: 1.1, volume: 0.22, wave: "triangle" });
    case "metalDoorMoves":
      return playMetalDoor(event.isOpening, position);
    case "metalDoorShuts":
      playNoise({ from: 420, to: 60, duration: 0.45, ...softer(position, 0.95) });
      return playTone({ from: 74, to: 40, duration: 0.6, wave: "square", ...softer(position, 0.4) });
    case "metalDoorHit":
      return playTone({ from: 210, to: 150, duration: 0.5, volume: 0.3, wave: "triangle" });
    case "cableWarns":
      return playNoise({ from: 5200, to: 6400, duration: 0.6, ...softer(position, 0.16) });
    case "cableSparks":
      playNoise({
        from: 7000,
        to: 1500,
        duration: 0.5,
        filter: "highpass",
        ...softer(position, 0.5),
      });
      return playTone({ from: 100, duration: 0.6, wave: "sawtooth", ...softer(position, 0.4) });
    case "windWarns":
      return playNoise({ from: 200, to: 900, duration: 2.6, ...softer(position, 0.7) });
    case "ropeCatches":
      playNoise({ from: 240, to: 60, duration: 0.3, volume: 0.6 });
      playTone({ from: 210, to: 90, duration: 0.7, volume: 0.16, wave: "sawtooth" });
      return playNoise({ from: 2100, to: 700, duration: 0.25, volume: 0.25, filter: "bandpass" });
    case "ropePull":
      playNoise({ from: 700, to: 380, duration: 0.34, volume: 0.17, filter: "bandpass", attack: 0.1 });
      return playTone({ from: 130, to: 165, duration: 0.3, volume: 0.05, wave: "sawtooth", delay: 0.12 });
    case "ropeTears":
      return playNoise({ from: 1900, to: 240, duration: 0.16, volume: 0.4, filter: "bandpass" });
    case "playerFalls":
      return playNoise({ from: 300, to: 1800, duration: 1.4, volume: 0.35, filter: "bandpass" });
    case "terminalOpens":
      return playTone({ from: 880, duration: 0.09, volume: 0.16, wave: "square" });
    case "commandWorks":
      playTone({ from: 660, duration: 0.07, volume: 0.18, wave: "square" });
      return playTone({ from: 990, duration: 0.12, volume: 0.18, wave: "square", delay: 0.08 });
    case "dialUpScreams":
      return playDialUp(position);
    case "dialUpHangsUp":
      return playBusyLine(position);
    case "yesterdayAppears":
      return playTone({ from: 70, to: 64, duration: 2.4, volume: 0.3, wave: "sine" });
    case "distantSinging":
      return playSinging();
    case "figureLeaves":
      return playTone({ from: 48, to: 40, duration: 2.8, volume: 0.5, wave: "sine" });
    case "torchEmpty":
      return playTone({ from: 420, to: 60, duration: 0.5, volume: 0.2, wave: "sawtooth" });
    case "ventRattles":
      return playVentRattle(position);
    case "ventOpens":
      playNoise({ from: 1600, to: 200, duration: 0.4, ...softer(position, 0.9) });
      return playClang(position);
    case "firewallBreaks":
      playNoise({ from: 900, to: 90, duration: 0.7, ...softer(position, 0.9) });
      return playClang(position);
    case "bite":
      playNoise({ from: 2400, to: 500, duration: 0.08, volume: 0.4, filter: "bandpass" });
      return playTone({ from: 190, to: 70, duration: 0.14, volume: 0.3, wave: "sawtooth" });
    case "beamCharges":
      return playTone({ from: 180, to: 1500, duration: 1.2, ...softer(position, 0.24) });
    case "beamFires":
      playTone({ from: 1900, to: 300, duration: 0.25, ...softer(position, 0.4) });
      return playNoise({ from: 6000, to: 1200, duration: 0.2, ...softer(position, 0.35) });
    case "robotMoves":
      return playRobotSteps(event.kind, position);
    case "jump":
      return playNoise({ from: 300, to: 700, duration: 0.09, volume: 0.14, filter: "bandpass" });
    case "landed":
      return playNoise({ from: 240, to: 60, duration: 0.14, volume: 0.1 + event.impact * 0.05 });
    case "liftDoors":
      if (event.isShutting) playNoise({ from: 420, to: 240, duration: 0.6, volume: 0.22 });
      else playNoise({ from: 260, to: 460, duration: 0.6, volume: 0.22 });
      playTone({ from: 82, to: 66, duration: 0.6, volume: 0.12, wave: "sawtooth" });
      return playNoise({ from: 170, to: 60, duration: 0.16, volume: 0.6, delay: event.isShutting ? 0.6 : 0 });
    case "suitLockerOpens":
    case "liftRefuses":
    case "suitTaken":
    case "buckle":
    case "suitOn":
      return playSuitSound(event, position);
    case "stairsTaken":
      for (const delay of [0, 0.24, 0.5]) {
        playNoise({ from: 300, to: 110, duration: 0.09, volume: 0.34 - delay * 0.3, delay });
      }
      return;
    case "liftMoves":
      playTone({ from: 70, to: 110, duration: 1.4, wave: "sawtooth", ...softer(position, 0.2) });
      return playNoise({ from: 400, duration: 1.4, ...softer(position, 0.12) });
    case "cameraBroken":
      playNoise({
        from: 5200,
        to: 900,
        duration: 0.3,
        filter: "highpass",
        ...softer(position, 0.6),
      });
      return playTone({ from: 1400, to: 90, duration: 0.35, ...softer(position, 0.2) });
    case "alarm":
      return playAlarm();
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

/* Two modems shaking hands. People over thirty know this sound. */
function playDialUp(position: SoundPosition) {
  const loud = softer(position, 0.5);
  const soft = softer(position, 0.3);
  playTone({ from: 1300, duration: 0.18, wave: "sine", ...loud });
  playTone({ from: 2100, duration: 0.5, wave: "sine", delay: 0.2, ...loud });
  playTone({ from: 980, to: 1180, duration: 0.25, wave: "square", delay: 0.7, ...soft });
  playTone({ from: 1650, to: 1850, duration: 0.25, wave: "square", delay: 0.85, ...soft });
  playNoise({ from: 1900, to: 2600, duration: 0.8, filter: "bandpass", delay: 1, ...loud });
  playTone({ from: 600, to: 2400, duration: 0.7, wave: "sawtooth", delay: 1.05, ...soft });
}

/* The line is busy. Four times, and then nothing. */
function playBusyLine(position: SoundPosition) {
  playNoise({ from: 2600, to: 400, duration: 0.09, ...softer(position, 0.7) });
  for (let beep = 0; beep < 4; beep++) {
    playTone({ from: 425, duration: 0.32, delay: 0.25 + beep * 0.62, wave: "sine", ...softer(position, 0.34) });
  }
}

/* A real bell: two pitches that take turns, very fast. */
const BELL_STROKES = 18;

function playPhone(position: SoundPosition) {
  for (let stroke = 0; stroke < BELL_STROKES; stroke++) {
    const from = stroke % 2 === 0 ? 1180 : 1480;
    const delay = stroke * 0.055;
    playTone({ from, duration: 0.09, wave: "triangle", delay, ...softer(position, 0.32) });
  }
}

/* A motor and a chain. */
function playMetalDoor(isOpening: boolean, position: SoundPosition) {
  const loud = softer(position, 0.5);
  const [from, to, duration] = isOpening ? [52, 88, 1.1] : [96, 58, 0.42];
  playTone({ from, to, duration, wave: "sawtooth", ...loud });
  playNoise({ from: 1400, to: 900, duration, filter: "bandpass", ...softer(position, 0.3) });
}

/* A room full of people singing, two floors up. In semitones above the lowest voice. */
const SONG = [0, 0, 5, 5, 4, 2, 0, 7, 7, 5, 4, 2, 0];
const SONG_NOTE = 0.62;

function playSinging() {
  const duration = SONG_NOTE * 1.5;
  SONG.forEach((note, index) => {
    const delay = index * SONG_NOTE;
    for (const voice of [0, 4, 12]) {
      const from = 98 * 2 ** ((note + voice) / 12);
      playTone({ from, to: from * 0.99, duration, wave: "triangle", volume: 0.045, delay });
    }
    /* Mugs on the table. */
    if (index % 2 === 0) playNoise({ from: 160, to: 60, duration: 0.12, volume: 0.09, delay });
  });
}

/* Metal shaking in its frame. */
function playVentRattle(position: SoundPosition) {
  for (let shake = 0; shake < 9; shake++) {
    const delay = shake * 0.09;
    const from = shake % 2 === 0 ? 900 : 1300;
    const volume = softer(position, 0.55);
    playNoise({
      from,
      to: 700,
      duration: 0.05,
      filter: "bandpass",
      sharpness: 4,
      delay,
      ...volume,
    });
  }
}

/* What the player hears of robots they can't see. */
function playRobotSteps(kind: RobotKind, position: SoundPosition) {
  switch (kind) {
    /* These are in dayShiftSounds.ts, canteenSounds.ts and winterSounds.ts. */
    case "dayshift":
    case "lunch":
    case "copy":
    case "ice":
    case "auger":
    case "plow":
    case "kettle":
    case "radiator":
      return;
    case "crawler":
      return playNoise({
        from: 3400,
        to: 2200,
        duration: 0.03,
        filter: "bandpass",
        sharpness: 5,
        ...softer(position, 0.3),
      });
    case "mouse":
      return playTone({
        from: 2300,
        to: 2900,
        duration: 0.05,
        wave: "sine",
        ...softer(position, 0.1),
      });
    case "nexus":
      return playPaw(position);
    case "sweeper":
      return playTone({
        from: 95,
        to: 120,
        duration: 0.45,
        wave: "sawtooth",
        ...softer(position, 0.12),
      });
    default:
      return playNoise({ from: 170, to: 50, duration: 0.18, ...softer(position, 0.55) });
  }
}

/* Three rising calls. */
function playAlarm() {
  for (let call = 0; call < 3; call++) {
    const delay = call * 0.42;
    playTone({ from: 520, to: 880, duration: 0.36, volume: 0.22, wave: "sawtooth", delay });
  }
}

function playStep(game: Game, loudness: number) {
  const { level, player } = game;
  if (isOnIce(game)) playIceStep(loudness);
  else if (surfaceAt(level, player.x, player.y) === "snow") playSnowStep(loudness);
  else playBoot(loudness, (level.old?.frost[tileIndex(level, player.x, player.y)] ?? 0) > 0.3);
}

/* The heel, then the sole. On frozen linoleum it crunches. */
function playBoot(loudness: number, isOnIce: boolean) {
  const volume = 0.07 + loudness * 0.05;
  const pitch = 0.92 + Math.random() * 0.16;
  playNoise({ from: 190 * pitch, to: 55, duration: 0.11, volume });
  playTone({ from: 78 * pitch, to: 44, duration: 0.09, volume: volume * 0.7, wave: "sine" });
  playNoise({ from: 900 * pitch, to: 420, duration: 0.05, volume: volume * 0.3, filter: "bandpass", delay: 0.06 });
  if (!isOnIce) return;
  playNoise({ from: 2600, to: 1500, duration: 0.1, volume: volume * 0.35, filter: "bandpass", delay: 0.02 });
}

/* In, and out. */
function playPanting() {
  playNoise({ from: 700, to: 1300, duration: 0.28, volume: 0.1, filter: "bandpass", sharpness: 1.6 });
  playNoise({ from: 1000, to: 420, duration: 0.4, volume: 0.13, filter: "bandpass", sharpness: 1.4, delay: 0.38 });
}

/* Up a flight of stairs, a bit further away with every step. */
function playClimbing() {
  for (let step = 0; step < 7; step++) {
    const volume = 0.3 - step * 0.03;
    playNoise({ from: 230 + step * 22, to: 80, duration: 0.1, volume, delay: step * 0.24 });
  }
}

/* The last chord. It isn't finished when she lies, and it is when she doesn't. */
const LAST_CHORDS: Record<Ending, number[]> = {
  home: [0, 7, 14, 17],
  stayed: [0, 7, 12, 16],
  early: [0, 7, 16, 21],
  alone: [0, 3, 7],
};

function playEnding(ending: Ending) {
  LAST_CHORDS[ending].forEach((note, index) => {
    const from = 174.6 * 2 ** (note / 12);
    const pan = index * 0.3 - 0.45;
    playTone({ from, duration: 6.5, volume: 0.1, wave: "triangle", delay: 1.6 + index * 0.35, pan });
  });
}

function playClang(position: SoundPosition) {
  const wave = "triangle";
  playTone({ from: 2100, to: 1500, duration: 0.12, wave, ...softer(position, 0.14) });
  playTone({ from: 3170, to: 2900, duration: 0.07, ...softer(position, 0.08) });
}

function playRobotBreaking(isBig: boolean, position: SoundPosition) {
  const duration = isBig ? 0.5 : 0.28;
  playNoise({ from: isBig ? 700 : 1300, to: 90, duration, ...softer(position, 0.55) });
  const pitch = isBig ? 190 : 420;
  playTone({ from: pitch, to: 45, duration, wave: "sawtooth", ...softer(position, 0.26) });
}

function playRobotShot(kind: RobotKind, position: SoundPosition) {
  if (kind === "printer") {
    const volume = softer(position, 0.22);
    playNoise({ from: 2600, to: 3400, duration: 0.05, filter: "bandpass", ...volume });
  } else if (kind === "nexus") {
    playSnarl(position);
  } else if (kind === "heap") {
    playTone({ from: 210, to: 80, duration: 0.2, wave: "sawtooth", ...softer(position, 0.42) });
    playNoise({ from: 600, to: 260, duration: 0.14, ...softer(position, 0.4) });
  } else {
    const isWalker = kind === "walker";
    const from = isWalker ? 150 : 620;
    const to = isWalker ? 60 : 260;
    playTone({ from, to, duration: 0.13, ...softer(position, 0.22) });
  }
}

function playBeeps(position: SoundPosition) {
  for (let beep = 0; beep < 4; beep++) {
    playTone({ from: 1568, duration: 0.045, delay: beep * 0.095, ...softer(position, 0.24) });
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
  const volume = softer(position, 0.5);
  playNoise({ from: 380, to: 900, duration: 0.3, filter: "bandpass", sharpness: 5, ...volume });
}
