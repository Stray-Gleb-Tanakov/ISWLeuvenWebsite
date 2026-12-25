/* Remembers how the player moved, for Yesterday's You (yesterday.ts). */

import { RECORDING, WEAPON_ORDER } from "./config";
import { normalizeAngle } from "./geometry";
import type { Game, GameEvent, Input, WeaponId } from "./types";

/* Things the player did since the previous step of the recording. Added together in one number. */
export const ACTIONS = { attack: 1, dashLeft: 2, dashRight: 4, jump: 8, crouch: 16, torch: 32 };

export interface RecordedStep {
  x: number;
  y: number;
  z: number;
  angle: number;
  actions: number;
}

export interface Habits {
  favouriteWeapon: WeaponId;
  /* 1 is right, -1 is left. */
  dashSide: 1 | -1;
  dashes: number;
  jumps: number;
  /* 0 to 1. */
  sneaking: number;
  accuracy: number;
}

/* Everything about the last run that is kept in the browser. */
export interface Yesterday {
  version: number;
  /* The level the recording was made on: the next run gets the same one. */
  levelSeed: number;
  floor: number;
  steps: RecordedStep[];
  habits: Habits;
  staples: number;
  toner: number;
  killer: string | null;
}
export const YESTERDAY_VERSION = 2;

export interface Recording {
  levelSeed: number;
  floor: number;
  steps: RecordedStep[];
  nextStepAt: number;
  /* What happened since the last step. */
  pendingActions: number;
  attacksWith: Record<WeaponId, number>;
}

export function startRecording(game: Game): Recording {
  return {
    levelSeed: game.levelSeed,
    floor: game.floor,
    steps: [],
    nextStepAt: game.time,
    pendingActions: 0,
    attacksWith: { cutter: 0, stapler: 0, shredder: 0, ping: 0, iswlibur: 0 },
  };
}

/* Called every step of the game, after the player moved. */
export function recordPlayer(game: Game, input: Input, newEvents: GameEvent[]) {
  const { recording, player } = game;
  if (!recording || game.floor !== recording.floor || game.special !== null) return;
  for (const event of newEvents) {
    if (event.type === "swing") rememberAttack(recording, "cutter");
    if (event.type === "shoot") rememberAttack(recording, event.weapon);
    if (event.type === "jump") recording.pendingActions |= ACTIONS.jump;
    if (event.type === "dash") recording.pendingActions |= dashAction(game);
  }
  if (input.crouch) recording.pendingActions |= ACTIONS.crouch;
  if (player.torchOn) recording.pendingActions |= ACTIONS.torch;

  const isFull = recording.steps.length >= RECORDING.maxSteps;
  if (game.time < recording.nextStepAt || isFull) return;
  recording.nextStepAt += RECORDING.interval;
  const { x, y, z, angle } = player;
  recording.steps.push({ x, y, z, angle, actions: recording.pendingActions });
  recording.pendingActions = 0;
}

function rememberAttack(recording: Recording, weapon: WeaponId) {
  recording.pendingActions |= ACTIONS.attack;
  recording.attacksWith[weapon]++;
}

function dashAction({ player }: Game): number {
  const angle = normalizeAngle(Math.atan2(player.dashY, player.dashX) - player.angle);
  return angle < 0 ? ACTIONS.dashLeft : ACTIONS.dashRight;
}

/* Null if there is nothing worth meeting again: a very short run, or a floor that was already a
   repeat. Otherwise somebody who keeps dying would never see a new floor. */
export function createYesterday(game: Game): Yesterday | null {
  const { recording, player } = game;
  if (!recording || game.isRepeatedLevel) return null;
  const isTooShort = recording.steps.length < RECORDING.minSteps;
  if (isTooShort) return null;
  return {
    version: YESTERDAY_VERSION,
    levelSeed: recording.levelSeed,
    floor: recording.floor,
    steps: recording.steps,
    habits: findHabits(game, recording),
    staples: player.ammo.staples,
    toner: player.ammo.toner,
    killer: game.killer,
  };
}

function findHabits(game: Game, { steps, attacksWith }: Recording): Habits {
  const countSteps = (action: number) => steps.filter((step) => step.actions & action).length;
  const left = countSteps(ACTIONS.dashLeft);
  const right = countSteps(ACTIONS.dashRight);
  const byUse = [...WEAPON_ORDER].sort((first, second) => attacksWith[second] - attacksWith[first]);
  return {
    favouriteWeapon: byUse[0],
    dashSide: left > right ? -1 : 1,
    dashes: left + right,
    jumps: countSteps(ACTIONS.jump),
    sneaking: countSteps(ACTIONS.crouch) / steps.length,
    accuracy: game.shotsFired > 0 ? game.shotsHit / game.shotsFired : 0,
  };
}
