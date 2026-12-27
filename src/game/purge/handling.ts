/* What the player's hands are doing. A weapon hangs down until it's lifted, it doesn't hit much until it has
   been held still for a moment, and after every shot there's something to do by hand. While the hands are busy,
   they're busy. */

import { ISWLIBUR, PLAYER } from "./config";
import { fire } from "./guns";
import { GUNS, HANDS, isGun, STRIKES, WEIGHTS, type GunId, type Strike } from "./handlingConfig";
import { fireHyperBeam } from "./iswlibur";
import { strike } from "./blade";
import type { Game, Hands, HandWork, Input, Player, WeaponId } from "./types";

export function createHands(): Hands {
  return {
    raised: 0,
    steady: 0,
    work: null,
    time: 0,
    length: 0,
    hasHit: false,
    side: 1,
    next: null,
    loaded: { staples: 0, toner: 0, pings: 0 },
    kick: 0,
    settle: 0,
  };
}

const isTired = (player: Player): boolean => player.isOutOfBreath;
export const isReady = ({ hands }: Player): boolean => hands.raised >= HANDS.readyFrom;

/* From 0 to 1: how far they are with what they're doing. */
export const progressOf = ({ time, length }: Hands): number => (length > 0 ? Math.min(1, time / length) : 0);

function start(player: Player, work: HandWork, length: number) {
  const { hands } = player;
  Object.assign(hands, { work, time: 0, length: length * (isTired(player) ? HANDS.tired : 1), hasHit: false });
}

/* Walking and turning with it. */
export function slowedByHands({ hands, weapon }: Player): { walking: number; turning: number } {
  const { walking, turning } = WEIGHTS[weapon];
  const isBusy = hands.work !== null && hands.work !== "switch";
  const whileBusy = isBusy ? HANDS.walkingWhileBusy : 1;
  return {
    walking: Math.min(whileBusy, 1 - (1 - walking) * hands.raised),
    turning: 1 - (1 - turning) * hands.raised,
  };
}

/* ---------- every step ---------- */

export function updateHands(game: Game, input: Input, seconds: number) {
  const { player } = game;
  const { hands } = player;
  moveView(player, seconds);
  const { weapon: wanted } = input;
  if (wanted && wanted !== player.weapon && player.weapons.includes(wanted)) putAway(player, wanted);
  if (hands.work) continueWork(game, seconds);
  lift(player, input.raise && hands.work !== "switch" && hands.work !== "reload", seconds);
  holdStill(player, input, seconds);
  if (hands.work) return;
  if (input.reload && !game.heldButtons.reload) startReloading(game);
  else if (input.attack && !game.heldButtons.attack) pressTrigger(game);
}

function lift({ hands, weapon, upgrades }: Player, isRaising: boolean, seconds: number) {
  const raiseTime = WEIGHTS[weapon].raiseTime * (upgrades.includes("grip") ? HANDS.withGrip : 1);
  const change = isRaising ? seconds / raiseTime : (-seconds / raiseTime) * HANDS.lowering;
  hands.raised = Math.max(0, Math.min(1, hands.raised + change));
  if (hands.raised < 1) hands.steady = 0;
}

function holdStill(player: Player, { turn, look }: Input, seconds: number) {
  const { hands, weapon, crouching, pitch } = player;
  if (hands.raised < 1 || !isGun(weapon)) return;
  const isWalking = Math.hypot(player.speedX, player.speedY) > 0.4;
  const pace = (isWalking ? HANDS.steadyWhileWalking : 1) * (crouching ? HANDS.steadyWhenCrouching : 1);
  const gained = (seconds * pace) / GUNS[weapon].steadyTime;
  /* Nobody can look higher than that, so nothing moves. */
  const isAtLimit = Math.abs(pitch) >= PLAYER.maxPitch && Math.sign(look) === Math.sign(pitch);
  const lostByTurning = Math.hypot(turn, isAtLimit ? 0 : look) * HANDS.turningCosts;
  const lostByWalking = isWalking ? HANDS.walkingCosts * seconds * hands.steady : 0;
  hands.steady = Math.max(0, Math.min(1, hands.steady + gained - lostByTurning - lostByWalking));
}

/* The view goes up with the kick, and a part of the way back down again. The rest is up to the player. */
function moveView(player: Player, seconds: number) {
  const { hands } = player;
  const up = hands.kick * Math.min(1, seconds * HANDS.kickSpeed);
  hands.kick -= up;
  const down = hands.kick > 0.004 ? 0 : hands.settle * Math.min(1, seconds * HANDS.settleSpeed);
  hands.settle -= down;
  player.pitch += up - down;
}

/* ---------- starting something ---------- */

function putAway(player: Player, next: WeaponId) {
  const isInterruptible = player.hands.work === null || player.hands.work === "switch";
  if (!isInterruptible) return;
  if (player.hands.work === null) start(player, "switch", HANDS.switchTime);
  player.hands.next = next;
}

function startStrike(game: Game, kind: Strike) {
  const { player } = game;
  player.breath = Math.max(0, player.breath - STRIKES[kind].breath);
  player.hands.side = player.hands.side === 1 ? -1 : 1;
  start(player, kind, STRIKES[kind].time);
  game.events.push({ type: "windsUp", strike: kind });
}

function pressTrigger(game: Game) {
  const { player } = game;
  const { weapon, hands } = player;
  if (weapon === "cutter") {
    startStrike(game, isReady(player) ? "blow" : "swing");
    return;
  }
  /* Whatever has a hold of the player can't be missed. */
  if (!isReady(player) && !game.grab) {
    startStrike(game, "shove");
    return;
  }
  if (!isGun(weapon)) {
    fireHyperBeam(game);
    start(player, "lever", ISWLIBUR.recovery);
    return;
  }
  const { ammo, chargeTime } = GUNS[weapon];
  if (hands.loaded[ammo] === 0) {
    game.events.push({ type: "outOfAmmo", canReload: player.ammo[ammo] > 0 });
    return;
  }
  if (chargeTime === 0) {
    shoot(game, weapon);
    return;
  }
  start(player, "charge", chargeTime);
  game.events.push({ type: "charges" });
}

function shoot(game: Game, gun: GunId) {
  const { player } = game;
  const { hands } = player;
  const { ammo, kick, leverTime } = GUNS[gun];
  hands.loaded[ammo]--;
  fire(game, gun);
  hands.steady = 0;
  const felt = kick * (player.upgrades.includes("grip") ? HANDS.withGrip : 1);
  hands.kick += felt;
  hands.settle = felt * HANDS.settles;
  start(player, "lever", leverTime);
}

export function canReload({ weapon, hands, ammo }: Player): boolean {
  if (!isGun(weapon)) return false;
  const gun = GUNS[weapon];
  return hands.loaded[gun.ammo] < gun.holds && ammo[gun.ammo] > 0;
}

function startReloading(game: Game) {
  const { player } = game;
  if (!isGun(player.weapon) || !canReload(player)) return;
  start(player, "reload", GUNS[player.weapon].reloadTime);
  game.events.push({ type: "reloads", weapon: player.weapon });
}

/* ---------- being busy with it ---------- */

const isStrike = (work: HandWork): work is Strike => work in STRIKES;

function continueWork(game: Game, seconds: number) {
  const { player } = game;
  const { hands } = player;
  const work = hands.work!;
  hands.time += seconds;
  if (isStrike(work) && !hands.hasHit && progressOf(hands) >= STRIKES[work].hitsAt / STRIKES[work].time) {
    hands.hasHit = true;
    strike(game, work);
  }
  if (hands.time < hands.length) return;
  hands.work = null;
  /* A blow ends at the floor, and has to be lifted again. */
  if (work === "blow") hands.raised = 0;
  if (work === "switch" && hands.next) takeOut(player, hands.next);
  if (work === "charge" && isGun(player.weapon)) shoot(game, player.weapon);
  if (work === "reload" && isGun(player.weapon)) putIn(game, player.weapon);
}

function takeOut(player: Player, weapon: WeaponId) {
  player.weapon = weapon;
  Object.assign(player.hands, { next: null, raised: 0, steady: 0 });
}

function putIn(game: Game, gun: GunId) {
  const { player } = game;
  const { ammo, holds, isLoadedOneByOne } = GUNS[gun];
  const { loaded } = player.hands;
  const missing = holds - loaded[ammo];
  const added = Math.min(isLoadedOneByOne ? 1 : missing, player.ammo[ammo]);
  loaded[ammo] += added;
  player.ammo[ammo] -= added;
  game.events.push({ type: "reloaded", weapon: gun });
  if (canReload(player)) startReloading(game);
}

/* A weapon that was just found has something in it. */
export function loadNewWeapon(player: Player, weapon: WeaponId) {
  if (!isGun(weapon)) return;
  const { ammo, holds } = GUNS[weapon];
  const added = Math.min(holds - player.hands.loaded[ammo], player.ammo[ammo]);
  player.hands.loaded[ammo] += added;
  player.ammo[ammo] -= added;
}

/* Everything the player has for it, in it and in the pockets. */
export const shotsLeft = ({ hands, ammo }: Player, gun: GunId): number => {
  return hands.loaded[GUNS[gun].ammo] + ammo[GUNS[gun].ammo];
};
