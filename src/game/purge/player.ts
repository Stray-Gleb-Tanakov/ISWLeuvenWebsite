/* The player: walking, picking things up and opening lockers. */

import { footstepLoudness, makeNoise } from "./awareness";
import {
  AMMO,
  DAY_SHIFT,
  FLOORS,
  HEAL_AMOUNT,
  LOUDNESS,
  PLATE_AMOUNT,
  PLAYER,
  TORCH,
  WALK,
  WEAPON_ORDER,
} from "./config";
import {
  angleTo,
  applyGravity,
  canReach,
  distanceBetween,
  moveWithCollision,
  normalizeAngle,
  type BodySize,
} from "./geometry";
import { createHands, loadNewWeapon, slowedByHands } from "./handling";
import { meetIntern } from "./intern";
import { isOnIce } from "./ice";
import { isInHouse } from "./indoors";
import { ceilingAt, floorAt, isSolid, surfaceAt } from "./level";
import { floatInShaft, isFreeFalling } from "./shaft";
import { isSliding, slideDownhill } from "./sliding";
import { depthInThings } from "./solidThings";
import { createRobot, dropItem } from "./spawn";
import { catchBreath, climbRope } from "./rope";
import { openSuitLocker } from "./suit";
import { isRunning, payForJump, speedOnFeet, updateBreath } from "./walking";
import { haveAllStopped } from "./peace";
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
import { isPeaceful } from "./peace";
import { ICE, SHAFT, SNOW_FLOOR } from "./specialConfig";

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
    breath: 1,
    isOutOfBreath: false,
    hasSuit: false,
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
    weapons: ["cutter"],
    ammo: { staples: 0, toner: 0, pings: 0 },
    hands: createHands(),
    strideLength: 0,
    sudoReady: true,
    sitCooldown: 0,
    upgrades: [],
  };
}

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

export function movePlayer(game: Game, wanted: Input, seconds: number) {
  const { player, level } = game;
  const input = catchBreath(game, wanted);
  /* It takes longer to turn around with something heavy in front of you. */
  const { turning } = slowedByHands(player);
  player.angle = normalizeAngle(player.angle + input.turn * turning);
  const pitch = player.pitch + input.look * turning;
  player.pitch = Math.max(-PLAYER.maxPitch, Math.min(PLAYER.maxPitch, pitch));
  /* There is no room to move in a locker. */
  if (game.hiding) return;
  if (game.rope.hanging) {
    climbRope(game, input, seconds);
    return;
  }
  if (!isFreeFalling(game)) updateCrouching(game, input);

  const target = targetSpeed(game, input);
  const isFloating = isFreeFalling(game);
  const change = Math.min(1, seconds * accelerationOf(game));
  if (isSliding(game, input)) {
    slideDownhill(game, input, seconds);
  } else {
    player.speedX += (target.x - player.speedX) * change;
    player.speedY += (target.y - player.speedY) * change;
  }

  updateBreath(game, input, seconds);
  moveWithCollision(level, player, player.speedX * seconds, player.speedY * seconds, bodyOf(player));
  if (isFloating) floatInShaft(player, input, seconds);
  else updateHeight(game, input, seconds);

  const isMoving = Math.hypot(input.forward, input.sideways) > 0.1;
  if (isMoving && player.isOnGround) takeFootsteps(game, input, seconds);
}

/* Standing up needs room above the player's head. */
function updateCrouching({ player, level }: Game, input: Input) {
  if (input.crouch) {
    player.crouching = true;
    return;
  }
  const room = ceilingAt(level, player.x, player.y) - player.z;
  if (room >= PLAYER.body.height * player.size) player.crouching = false;
}

function accelerationOf(game: Game): number {
  if (isOnIce(game)) return ICE.acceleration;
  if (game.player.isOnGround) return WALK.acceleration;
  return isFreeFalling(game) ? SHAFT.acceleration : PLAYER.airAcceleration;
}

/* Nobody runs on the quiet floor or on the last morning, and nobody gets far in deep snow. */
function walkingSpeed(game: Game, input: Input): number {
  const { player, snow } = game;
  const mayRun = !isPeaceful(game);
  const speed = speedOnFeet(player, { ...input, run: input.run && mayRun }) * slowedByHands(player).walking;
  const isOnRoad = surfaceAt(game.level, player.x, player.y) === "road";
  const isInSnow = snow !== null && !isInHouse(game) && !isOnRoad;
  return isInSnow ? speed * SNOW_FLOOR.walkingSpeed : speed;
}

function targetSpeed(game: Game, input: Input) {
  const { player } = game;
  const speed = walkingSpeed(game, input);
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

/* Jumping and falling. */
function updateHeight(game: Game, input: Input, seconds: number) {
  const { player, level } = game;
  const pressedJump = input.jump && !game.heldButtons.jump;
  player.jumpPressedAgo = pressedJump ? 0 : player.jumpPressedAgo + seconds;

  const canJump = player.airTime < PLAYER.jumpForgiveness && player.speedZ <= 0;
  if (canJump && player.jumpPressedAgo < PLAYER.jumpForgiveness) {
    player.speedZ = WALK.jumpSpeed * (player.upgrades.includes("legDay") ? 1.15 : 1);
    payForJump(game);
    player.jumpPressedAgo = Infinity;
    player.airTime = Infinity;
    player.isOnGround = false;
    game.events.push({ type: "jump" });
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

function takeFootsteps(game: Game, input: Input, seconds: number) {
  const { player } = game;
  player.strideLength += Math.hypot(player.speedX, player.speedY) * seconds;
  if (player.strideLength < WALK.strideLength) return;

  player.strideLength = 0;
  const loudness = footstepLoudness(game);
  game.events.push({ type: "footstep", loudness, isRunning: isRunning(player, input) });
  if (loudness > 0) makeNoise(game, player, loudness);
}

/* ---------- items ---------- */

/* Close by, and not on a ledge above or below the player. */
function isInReach(game: Game, item: Point): boolean {
  const { player, level } = game;
  const heightDifference = Math.abs(floorAt(level, item.x, item.y) - player.z);
  const distance = distanceBetween(item, player);
  /* Nearly all of them are far away, and only the others have to be looked at more closely. */
  if (distance > PLAYER.itemReach * 2 || heightDifference >= 0.9) return false;
  return distance < PLAYER.itemReach + depthInThings(game, item);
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
  game.events.push({ type: "pickup", kind: "fuse" });
  const isFirstFloor = game.floor === 0;
  const isFirstOne = game.fusesFound === 1 && isFirstFloor && !game.wayUp;
  if (isFirstOne) game.nightShiftArrivesAt = game.time + DAY_SHIFT.nightShiftAfter;
  if (game.fusesFound >= game.fusesNeeded && !game.liftPowered) {
    game.liftPowered = true;
    game.events.push({ type: "liftPowered" });
    openSuitLocker(game);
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
  const { staplesPerBox } = FLOORS[game.floor] ?? {};
  const amount = kind === "staples" ? (staplesPerBox ?? perBox) : perBox;
  if (!isNewWeapon && player.ammo[kind] >= max) return false;

  player.ammo[kind] = Math.min(max, player.ammo[kind] + amount);
  if (isNewWeapon) giveWeapon(player, weapon);
  game.events.push({ type: "pickup", kind, newWeapon: isNewWeapon ? weapon : undefined });
  return true;
}

function giveWeapon(player: Player, weapon: WeaponId) {
  const owned = [...player.weapons, weapon];
  player.weapons = WEAPON_ORDER.filter((candidate) => owned.includes(candidate));
  loadNewWeapon(player, weapon);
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
    if (!haveAllStopped(game)) releaseSweeper(game, locker);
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
