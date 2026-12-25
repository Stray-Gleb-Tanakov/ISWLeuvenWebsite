/* The player: walking, dashing, picking things up and opening lockers. */

import { footstepLoudness, makeNoise } from "./awareness";
import { AMMO, HEAL_AMOUNT, LOUDNESS, PLATE_AMOUNT, PLAYER, TORCH, WEAPON_ORDER } from "./config";
import {
  angleTo,
  applyGravity,
  canReach,
  distanceBetween,
  moveWithCollision,
  normalizeAngle,
  type BodySize,
} from "./geometry";
import { updateHook } from "./hook";
import { meetIntern } from "./intern";
import { isOnIce } from "./ice";
import { isInHouse } from "./indoors";
import { ceilingAt, floorAt, isSolid, surfaceAt } from "./level";
import { floatInShaft, isFreeFalling } from "./shaft";
import { isSliding, slideDownhill } from "./sliding";
import { createRobot, dropItem } from "./spawn";
import { sendWaveForFuse } from "./waves";
import type {
  AmmoType,
  Game,
  Input,
  ItemKind,
  Locker,
  Player,
  Point,
  Point3,
  WeaponId,
} from "./types";
import { windPush } from "./weather";
import { HOUSE_SPEED, ICE, MORNING, SHAFT, SNOW_FLOOR } from "./specialConfig";

const LIGHT_FINGERS_LOOT: ItemKind[] = ["heal", "staples", "toner", "plate"];

export function createPlayer(): Player {
  return {
    x: 0,
    y: 0,
    z: 0,
    angle: 0,
    size: 1,
    pitch: 0,
    speedZ: 0,
    isOnGround: true,
    airTime: 0,
    jumpPressedAgo: Infinity,
    speedX: 0,
    speedY: 0,
    health: PLAYER.health,
    maxHealth: PLAYER.health,
    plate: 0,
    torchOn: true,
    battery: PLAYER.maxBattery,
    crouching: false,
    weapon: "cutter",
    weapons: ["cutter", "stapler"],
    ammo: { staples: 24, toner: 0, pings: 0 },
    weaponCooldown: 0,
    combo: 0,
    comboTime: 0,
    dashTime: 0,
    dashesLeft: PLAYER.dashes,
    nextDashAt: 0,
    dashX: 0,
    dashY: 0,
    lungeUntil: 0,
    strideLength: 0,
    hook: null,
    hookCooldown: 0,
    sudoReady: true,
    sitCooldown: 0,
    upgrades: [],
  };
}

export const maxDashes = (player: Player) =>
  player.upgrades.includes("legDay") ? PLAYER.dashes + 1 : PLAYER.dashes;

/* ---------- moving ---------- */

export function bodyOf({ crouching, size }: Player): BodySize {
  const { radius, height } = crouching ? PLAYER.crouchedBody : PLAYER.body;
  return { radius, height: height * size };
}

/* The point shots come from and that the camera looks out of. */
export function eyesOf(player: Player): Point3 {
  const height = player.crouching ? PLAYER.crouchedEyeHeight : PLAYER.eyeHeight;
  return { x: player.x, y: player.y, z: player.z + height * player.size };
}

export function chestOf(player: Player): Point3 {
  return { x: player.x, y: player.y, z: player.z + PLAYER.chestHeight * player.size };
}

export function movePlayer(game: Game, input: Input, seconds: number) {
  const { player, level } = game;
  player.angle = normalizeAngle(player.angle + input.turn);
  const pitch = player.pitch + input.look;
  player.pitch = Math.max(-PLAYER.maxPitch, Math.min(PLAYER.maxPitch, pitch));
  if (!isFreeFalling(game)) updateCrouching(game, input);
  const isBeingPulled = updateHook(game, input, seconds);
  if (isBeingPulled) return;

  const target = targetSpeed(game, input);
  const isFloating = isFreeFalling(game);
  const change = Math.min(1, seconds * accelerationOf(game));
  if (isSliding(game, input)) {
    slideDownhill(game, input, seconds);
  } else {
    player.speedX += (target.x - player.speedX) * change;
    player.speedY += (target.y - player.speedY) * change;
  }

  updateDash(game, input, target, seconds);
  const isDashing = player.dashTime > 0;
  const speedX = isDashing ? player.dashX * PLAYER.dashSpeed : player.speedX;
  const speedY = isDashing ? player.dashY * PLAYER.dashSpeed : player.speedY;
  moveWithCollision(level, player, speedX * seconds, speedY * seconds, bodyOf(player));
  if (isFloating) floatInShaft(player, input, seconds);
  else updateHeight(game, input, seconds);

  const isMoving = Math.hypot(input.forward, input.sideways) > 0.1;
  if (isMoving && player.isOnGround) takeFootsteps(game, seconds);
}

/* Standing up needs room above the player's head. */
function updateCrouching({ player, level }: Game, input: Input) {
  if (input.crouch) {
    player.crouching = player.dashTime <= 0;
    return;
  }
  const room = ceilingAt(level, player.x, player.y) - player.z;
  if (room >= PLAYER.body.height * player.size) player.crouching = false;
}

function accelerationOf(game: Game): number {
  if (isOnIce(game)) return ICE.acceleration;
  if (game.player.isOnGround) return PLAYER.acceleration;
  return isFreeFalling(game) ? SHAFT.acceleration : PLAYER.airAcceleration;
}

/* Nobody runs on the quiet floor, or through deep snow. */
function walkingSpeed(game: Game): number {
  const { player, special, snow } = game;
  const share = isInHouse(game) ? HOUSE_SPEED : 1;
  if (player.crouching) return PLAYER.crouchSpeed * share;
  if (special === "quiet") return PLAYER.quietSpeed;
  if (special === "morning") return MORNING.walkingSpeed;
  const isOnRoad = surfaceAt(game.level, player.x, player.y) === "road";
  const isInSnow = snow !== null && !isInHouse(game) && !isOnRoad;
  return isInSnow ? PLAYER.runSpeed * SNOW_FLOOR.walkingSpeed : PLAYER.runSpeed * share;
}

function targetSpeed(game: Game, input: Input) {
  const { player } = game;
  const speed = walkingSpeed(game);
  const inputLength = Math.max(1, Math.hypot(input.forward, input.sideways));
  const isStanding = input.forward === 0 && input.sideways === 0;
  const wind = isStanding ? { x: 0, y: 0 } : windPush(game);
  const forward = (input.forward / inputLength) * speed;
  const sideways = (input.sideways / inputLength) * speed;
  const cos = Math.cos(player.angle);
  const sin = Math.sin(player.angle);
  return {
    x: cos * forward - sin * sideways + wind.x,
    y: sin * forward + cos * sideways + wind.y,
  };
}

/* Jumping and falling. A dash in the air keeps the player at the same height. */
function updateHeight(game: Game, input: Input, seconds: number) {
  const { player, level } = game;
  const pressedJump = input.jump && !game.heldButtons.jump;
  player.jumpPressedAgo = pressedJump ? 0 : player.jumpPressedAgo + seconds;

  const canJump = player.airTime < PLAYER.jumpForgiveness && player.speedZ <= 0;
  if (canJump && player.jumpPressedAgo < PLAYER.jumpForgiveness) {
    player.speedZ = PLAYER.jumpSpeed * (player.upgrades.includes("legDay") ? 1.15 : 1);
    player.jumpPressedAgo = Infinity;
    player.airTime = Infinity;
    player.isOnGround = false;
    game.events.push({ type: "jump" });
  }

  const isAirDash = player.dashTime > 0 && !player.isOnGround;
  if (isAirDash) {
    player.speedZ = 0;
    return;
  }
  const wasInAir = !player.isOnGround;
  const fall = applyGravity(level, player, bodyOf(player), PLAYER.gravity, seconds);
  player.isOnGround = fall.isOnGround;
  player.airTime = fall.isOnGround ? 0 : player.airTime + seconds;
  if (wasInAir && fall.impact > 2) {
    game.events.push({ type: "landed", impact: fall.impact });
    if (!player.crouching) makeNoise(game, player, LOUDNESS.landing);
  }
}

/* Dashes the way the player is running, or looking if they stand still. Also works in the air. */
function updateDash(game: Game, input: Input, target: Point, seconds: number) {
  const { player } = game;
  const max = maxDashes(player);
  player.dashTime = Math.max(0, player.dashTime - seconds);
  if (player.dashesLeft < max && game.time >= player.nextDashAt) {
    player.dashesLeft++;
    player.nextDashAt = game.time + PLAYER.dashRecharge;
  }

  const pressedDash = input.dash && !game.heldButtons.dash;
  if (!pressedDash || player.dashesLeft === 0 || player.dashTime > 0) return;

  const targetLength = Math.hypot(target.x, target.y);
  const isRunning = targetLength > 0.5;
  player.dashX = isRunning ? target.x / targetLength : Math.cos(player.angle);
  player.dashY = isRunning ? target.y / targetLength : Math.sin(player.angle);
  /* Keeps some of the speed afterwards, so a dash flows into a run or a jump. */
  player.speedX = player.dashX * PLAYER.runSpeed * 1.3;
  player.speedY = player.dashY * PLAYER.runSpeed * 1.3;
  if (player.dashesLeft === max) player.nextDashAt = game.time + PLAYER.dashRecharge;
  player.dashesLeft--;
  player.dashTime = PLAYER.dashTime;
  player.lungeUntil = game.time + PLAYER.lungeWindow;
  game.events.push({ type: "dash" });
  makeNoise(game, player, LOUDNESS.dash);
}

function takeFootsteps(game: Game, seconds: number) {
  const { player } = game;
  player.strideLength += Math.hypot(player.speedX, player.speedY) * seconds;
  if (player.strideLength < (player.crouching ? 1.1 : 1.8)) return;

  player.strideLength = 0;
  const loudness = footstepLoudness(game);
  game.events.push({ type: "footstep", loudness });
  if (loudness > 0) makeNoise(game, player, loudness);
}

/* ---------- items ---------- */

/* Close by, and not on a ledge above or below the player. */
function isInReach({ player, level }: Game, item: Point): boolean {
  const heightDifference = Math.abs(floorAt(level, item.x, item.y) - player.z);
  return distanceBetween(item, player) < PLAYER.itemReach && heightDifference < 0.9;
}

export function pickUpNearbyItems(game: Game) {
  game.items = game.items.filter((item) => {
    return !(isInReach(game, item) && takeItem(game, item.kind));
  });
}

/* Returns false if the player can't carry any more of it. */
export function takeItem(game: Game, kind: ItemKind): boolean {
  switch (kind) {
    case "fuse":
      takeFuse(game);
      return true;
    case "heal":
      return takeHeal(game);
    case "plate":
      return takePlate(game);
    case "battery":
      return takeBattery(game);
    default:
      return takeAmmo(game, kind);
  }
}

function takeFuse(game: Game) {
  game.fusesFound++;
  game.score += 250;
  game.events.push({ type: "pickup", kind: "fuse" });
  sendWaveForFuse(game);
  if (game.fusesFound >= game.fusesNeeded && !game.liftPowered) {
    game.liftPowered = true;
    game.events.push({ type: "liftPowered" });
  }
}

function takeHeal(game: Game): boolean {
  const { player } = game;
  if (player.health >= player.maxHealth) return false;
  player.health = Math.min(player.maxHealth, player.health + HEAL_AMOUNT);
  game.events.push({ type: "pickup", kind: "heal" });
  return true;
}

function takePlate(game: Game): boolean {
  const { player } = game;
  if (player.plate >= PLAYER.maxPlate) return false;
  player.plate = Math.min(PLAYER.maxPlate, player.plate + PLATE_AMOUNT);
  game.events.push({ type: "pickup", kind: "plate" });
  return true;
}

function takeBattery(game: Game): boolean {
  const { player } = game;
  if (player.battery >= PLAYER.maxBattery - 5) return false;
  player.battery = Math.min(PLAYER.maxBattery, player.battery + TORCH.batteryItem);
  game.events.push({ type: "pickup", kind: "battery" });
  return true;
}

/* The first box of a kind of ammo comes with its gun. */
function takeAmmo(game: Game, kind: AmmoType): boolean {
  const { player } = game;
  const { max, perBox, weapon } = AMMO[kind];
  const isNewWeapon = !player.weapons.includes(weapon);
  if (!isNewWeapon && player.ammo[kind] >= max) return false;

  player.ammo[kind] = Math.min(max, player.ammo[kind] + perBox);
  if (isNewWeapon) giveWeapon(player, weapon);
  game.events.push({ type: "pickup", kind, newWeapon: isNewWeapon ? weapon : undefined });
  return true;
}

function giveWeapon(player: Player, weapon: WeaponId) {
  const owned = [...player.weapons, weapon];
  player.weapons = WEAPON_ORDER.filter((candidate) => owned.includes(candidate));
}

/* ---------- lockers ---------- */

/* The closed locker the player is standing at and looking at, if any. */
export function lockerInReach(game: Game): Locker | null {
  const isInReach = (locker: Locker) => canReach(game.player, locker, PLAYER.useReach);
  return game.lockers.find((locker) => !locker.open && isInReach(locker)) ?? null;
}

export function openLocker(game: Game, locker: Locker) {
  const { player } = game;
  locker.open = true;
  game.events.push({ type: "lockerOpened", content: locker.content });
  makeNoise(game, locker, LOUDNESS.locker);

  if (locker.content === "sweeper") {
    releaseSweeper(game, locker);
    return;
  }
  if (locker.content === "intern") {
    meetIntern(game, player);
    return;
  }
  /* It stays there. */
  if (locker.content === "jacket") return;
  if (locker.content !== "nothing") takeOrDrop(game, locker.content);
  if (player.upgrades.includes("lightFingers")) {
    const index = Math.floor(game.random() * LIGHT_FINGERS_LOOT.length);
    takeOrDrop(game, LIGHT_FINGERS_LOOT[index]);
  }
}

function takeOrDrop(game: Game, kind: ItemKind) {
  const wasTaken = takeItem(game, kind);
  if (!wasTaken) dropItem(game, kind, game.player);
}

function releaseSweeper(game: Game, locker: Locker) {
  const angle = angleTo(locker, game.player);
  const position = {
    x: locker.x + Math.cos(angle) * 0.45,
    y: locker.y + Math.sin(angle) * 0.45,
  };
  if (isSolid(game.level, position.x, position.y)) return;
  const sweeper = createRobot(game, "sweeper", position, "hunting");
  sweeper.stunTime = 0.7;
  game.robots.push(sweeper);
}
