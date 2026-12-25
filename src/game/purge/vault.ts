/* The vault in the archive. Its lock wants a number that was only ever written on one wall. The Intern
   memorised it, on its first day. Whoever kept the Intern alive gets everything that is in there. */

import { INTERN, PLAYER } from "./config";
import {
  angleDifference,
  angleTo,
  countStepsTo,
  distanceBetween,
  followSteps,
  moveAtAngle,
} from "./geometry";
import { moveMetalDoor } from "./metalDoors";
import { dropItem } from "./spawn";
import type { Game, Intern, ItemKind, Point, Vault } from "./types";
import { VAULT } from "./specialConfig";

export function createVault(lock: Point, sword: Point): Vault {
  return { state: "locked", time: 0, lock, sword, hasSword: true, digits: 0, triedAt: -Infinity };
}

/* It doesn't dare to as long as the heap is awake. */
export function updateVault(game: Game, seconds: number) {
  const { vault, intern, heap } = game;
  if (!vault) return;
  vault.time += seconds;
  /* Not right away: first ISW-Chan says something about the heap. */
  const isOver = heap === null || heap.isTiny || heap.phase === "gone";
  const quietTime = heap?.phase === "gone" ? heap.time : game.time - game.floorStartedAt;
  if (vault.state === "locked" && intern && isOver && quietTime > VAULT.internWaits) {
    startState(vault, "walking");
    speakUp(game, VAULT_LINES.start);
  }
  const chanSpeaksAt = VAULT.chanWaits;
  const isHerTurn = vault.time >= chanSpeaksAt && vault.time - seconds < chanSpeaksAt;
  if (vault.state === "open" && isHerTurn) game.events.push({ type: "chanWondersAboutNumber" });
  if (!intern && (vault.state === "walking" || vault.state === "typing")) vault.state = "locked";
}

const VAULT_LINES = {
  start: "wait. WAIT. i know this door! i memorised the number. it was on a wall. on my first day.",
  done: "zero, four, one, three. i did it! did you see? can you put that in the report?",
};

/* This is its moment. Nobody talks over it. */
function speakUp(game: Game, line: string) {
  game.events.push({ type: "internSpeaks", line, isImportant: true });
}

function startState(vault: Vault, state: Vault["state"]) {
  vault.state = state;
  vault.time = 0;
}

/* Returns true while the Intern is busy with the lock, and doesn't follow the player. */
export function sendInternToLock(game: Game, intern: Intern, seconds: number): boolean {
  const { vault } = game;
  if (vault?.state === "walking") {
    walkToLock(game, vault, intern, seconds);
    return true;
  }
  if (vault?.state === "typing") {
    typeNumber(game, vault);
    return true;
  }
  return false;
}

function walkToLock(game: Game, vault: Vault, intern: Intern, seconds: number) {
  const { lock } = vault;
  if (distanceBetween(intern, lock) < VAULT.typingDistance) {
    startState(vault, "typing");
    intern.isMoving = false;
    return;
  }
  const steps = countStepsTo(game.level, lock);
  const angle = followSteps(game.level, steps, intern, "closer") ?? angleTo(intern, lock);
  intern.isMoving = true;
  intern.angle = angle;
  moveAtAngle(game.level, intern, angle, INTERN.speed * seconds, INTERN.body);
}

const DIGITS = 4;

function typeNumber(game: Game, vault: Vault) {
  const digits = Math.min(DIGITS, Math.floor(vault.time / VAULT.digitTime));
  if (digits > vault.digits) {
    vault.digits = digits;
    game.events.push({ type: "keypadBeeps", digit: digits });
  }
  if (vault.time < VAULT.digitTime * (DIGITS + 1)) return;
  startState(vault, "open");
  moveMetalDoor(game, game.level.metalDoors[0], true);
  fillVault(game, vault);
  speakUp(game, VAULT_LINES.done);
  game.events.push({ type: "vaultOpens" });
}

const TREASURE: ItemKind[] = [
  "heal",
  "heal",
  "heal",
  "heal",
  "plate",
  "plate",
  "toner",
  "toner",
  "toner",
  "pings",
  "pings",
  "pings",
  "staples",
  "staples",
  "battery",
];

/* In two rows, along both walls. */
function fillVault(game: Game, { sword }: Vault) {
  TREASURE.forEach((kind, index) => {
    const side = index % 2 === 0 ? -1 : 1;
    const x = sword.x + side * (1.5 + (index % 4 >= 2 ? 1 : 0.2));
    const y = sword.y + Math.floor(index / 4) * 0.55;
    dropItem(game, kind, { x, y });
  });
}

/* ---------- the player at the lock ---------- */

function isInReach({ player }: Game, place: Point): boolean {
  const isClose = distanceBetween(player, place) < PLAYER.useReach + 0.2;
  return isClose && angleDifference(angleTo(player, place), player.angle) < 0.9;
}

export function canGuessNumber(game: Game): boolean {
  const { vault } = game;
  return vault?.state === "locked" && isInReach(game, vault.lock);
}

/* There are ten thousand numbers. It isn't this one. */
export function guessNumber(game: Game) {
  const vault = game.vault!;
  if (game.time - vault.triedAt < 1) return;
  vault.triedAt = game.time;
  game.events.push({ type: "wrongNumber", knowsSomebody: game.hasMetIntern && !game.intern });
}

export function canPullSword(game: Game): boolean {
  const { vault } = game;
  return vault?.state === "open" && vault.hasSword && isInReach(game, vault.sword);
}

/* Whoever pulls it out of the server is the rightful administrator. */
export function pullSword(game: Game) {
  const { player } = game;
  game.vault!.hasSword = false;
  player.weapons = [...player.weapons, "iswlibur"];
  player.weapon = "iswlibur";
  player.weaponCooldown = 1;
  game.events.push({ type: "swordPulled" });
}
