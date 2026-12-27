/* How the test player handles its weapons: lift it, wait until it's still, and only then fire. */

import { GUNS, isGun, type GunId } from "./handlingConfig";
import { canReload, isReady, shotsLeft } from "./handling";
import type { Game, Input, WeaponId } from "./types";

/* From this distance on it gives the blade everything. */
const LIFTS_WITHIN = 3.2;
const BLOW_REACHES = 1.7;
const SWING_REACHES = 1.45;

export const hasShots = ({ player }: Game, gun: GunId): boolean => {
  return player.weapons.includes(gun) && shotsLeft(player, gun) > 0;
};

/* Nobody starts loading when somebody is this close already. */
const TOO_CLOSE_TO_LOAD = 5;

const canFireAt = (game: Game, gun: GunId, distance: number): boolean => {
  const isLoaded = game.player.hands.loaded[GUNS[gun].ammo] > 0;
  return hasShots(game, gun) && (isLoaded || distance > TOO_CLOSE_TO_LOAD);
};

/* As long as it's quiet. */
export function loadGuns(game: Game, input: Input) {
  const { player } = game;
  const isEmpty = (gun: GunId) => player.hands.loaded[GUNS[gun].ammo] < GUNS[gun].holds;
  const guns = Object.keys(GUNS) as GunId[];
  const gun = guns.find((id) => player.weapons.includes(id) && isEmpty(id) && player.ammo[GUNS[id].ammo] > 0);
  if (!gun) return;
  input.weapon = gun;
  if (player.weapon === gun) input.reload = canReload(player) && !game.heldButtons.reload;
}

/* It doesn't change its mind in the middle of something: every change takes a while. */
const isGoodEnough = (game: Game, weapon: WeaponId, distance: number): boolean => {
  if (weapon === "cutter") return distance < 2.6;
  return isGun(weapon) && canFireAt(game, weapon, distance) && distance > 0.9 && distance < 9;
};

export function pickWeapon(game: Game, distance: number): WeaponId {
  const { weapon, weapons } = game.player;
  if (weapons.includes("iswlibur")) return "iswlibur";
  if (isGoodEnough(game, weapon, distance)) return weapon;
  if (canFireAt(game, "shredder", distance) && distance < 4) return "shredder";
  if (canFireAt(game, "ping", distance) && distance > 3) return "ping";
  if (canFireAt(game, "stapler", distance) && distance > 1.7) return "stapler";
  return "cutter";
}

/* Further away it has to be held still for longer. Right in front of its mouth it doesn't matter. */
const steadyEnough = (distance: number): number => {
  return distance < 1.8 ? 0 : Math.min(0.85, 0.15 + distance * 0.14);
};

export function useWeaponOn(game: Game, input: Input, weapon: WeaponId, distance: number, isAiming: boolean) {
  const { player, heldButtons } = game;
  input.weapon = weapon;
  if (player.weapon !== weapon) return;
  const press = isAiming && !heldButtons.attack;
  if (!isGun(weapon)) {
    input.raise = distance < LIFTS_WITHIN || weapon === "iswlibur";
    const isBlow = isReady(player) && (distance < BLOW_REACHES || weapon === "iswlibur");
    const isSwing = !isReady(player) && player.hands.raised < 0.4 && distance < SWING_REACHES;
    input.attack = press && (isBlow || isSwing);
    return;
  }
  const isEmpty = player.hands.loaded[GUNS[weapon].ammo] === 0;
  if (isEmpty) {
    input.reload = canReload(player) && !heldButtons.reload;
    return;
  }
  input.raise = true;
  input.attack = press && isReady(player) && player.hands.steady > steadyEnough(distance);
}
