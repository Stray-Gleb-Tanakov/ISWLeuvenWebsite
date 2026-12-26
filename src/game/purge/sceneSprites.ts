/* Which picture belongs to something in the level right now: how it stands, and which lamps are on. */

import { mirrored, walkingBus } from "./busSprite";
import { clockRows } from "./clockSprite";
import { CAMERA, INTERN, ROBOTS } from "./config";
import { angleDifference, angleTo, normalizeAngle } from "./geometry";
import { isBlowing } from "./hazards";
import { heapScale } from "./heap";
import { heapRows } from "./heapSprite";
import { floorAt, type SideFan } from "./level";
import { hasNobodyLeft } from "./morning";
import { isPeaceful } from "./peace";
import { isFlying } from "./robotBody";
import type { Color } from "./screen";
import { isLampLit } from "./snowPlaces";
import { isUnderSnow } from "./snowRobots";
import {
  BROKEN_CAMERA_SPRITE,
  CAMERA_SPRITE,
  DOG_LYING_SPRITE,
  DOG_SPRITE,
  INTERN_SPRITE,
  LIFT_OPEN_SPRITE,
  LIFT_SHUT_SPRITE,
  NEXUS_LYING_SPRITE,
  PROP_SPRITES,
  ROBOT_SPRITES,
  SNOW_HEAP_SPRITE,
  STAIRS_SPRITE,
  VENTILATOR_SPRITE,
  type Sprite,
} from "./sprites";
import type {
  Dog,
  Game,
  Heap,
  Intern,
  Prop,
  Robot,
  RobotKind,
  SecurityCamera,
  Snow,
} from "./types";
import { howFarUp } from "./wayUp";
import { areLampsOff, isRoomLit } from "./torch";
import { BUS } from "./specialConfig";

export interface SpriteOptions {
  rows: string[];
  color: Color;
  width: number;
  height: number;
  /* The height of its bottom edge in the level. */
  bottom: number;
  /* Brightness of its lamps, 0 to 1.5. */
  lamps?: number;
  /* False if its lamps only show up when light falls on them. */
  lampsGlow?: boolean;
  /* How bright it is by itself where it stands. */
  roomLight?: number;
  /* It is at least this bright, even in the dark. */
  minLight?: number;
  isFlashing?: boolean;
  /* The fog never hides more of it than this. */
  mostFog?: number;
}

const GLOWING_PROPS: Prop["kind"][] = [
  "laptop",
  "cake",
  "heater",
  "pole",
  "mast",
  "generator",
  "busStop",
  "badge",
  "keypad",
  "swordStone",
  "homeDoor",
  "doorbell",
  "stove",
  "key",
  "train",
  "cinema",
  "cats",
  "piano",
  "laundry",
];

/* Up are stairs, down is a lift. The door in the morning is the one from the storm. */
export function exitSprite({ wayUp, special, liftPowered }: Game): Sprite {
  if (wayUp && special !== "morning") return STAIRS_SPRITE;
  return liftPowered ? LIFT_OPEN_SPRITE : LIFT_SHUT_SPRITE;
}

export function dogSprite(game: Game, dog: Dog): SpriteOptions {
  const isLying = isPeaceful(game) && !dog.isMoving;
  const { frames, ...sprite } = isLying ? DOG_LYING_SPRITE : DOG_SPRITE;
  const isBiting = dog.biteTime > 0;
  const step = dog.isMoving ? Math.abs(Math.sin(game.time * 11)) * 0.06 : 0;
  return {
    ...sprite,
    rows: frames[isBiting ? 1 : 0],
    bottom: dog.z + step,
    lamps: 0.9,
    minLight: 0.2,
  };
}

/* The things down there are never quite still. */
function hasMovedInBasement({ kind }: Prop, time: number): boolean {
  if (kind === "laundry") return Math.sin(time * 0.9) > 0.2;
  if (kind === "train") return time % 3 > 1.5;
  if (kind === "cinema") return Math.sin(time * 5) + Math.sin(time * 7.3) > 1.2;
  /* One long blink. */
  return kind === "cats" && time % 4.6 < 0.5;
}

/* Everything except for the height of the floor under it. */
export function propSprite(game: Game, prop: Prop): SpriteOptions {
  const sprite = PROP_SPRITES[prop.kind];
  if (prop.kind === "clock") return { ...sprite, rows: clockRows(prop.text ?? "00:00"), lamps: 1, bottom: 0 };
  const hasPower = game.snow === null || game.snow.poweredAt !== null;
  const isOff = prop.kind === "pole" && !isLampLit(game, prop);
  const isRunning = prop.kind === "generator" && hasPower;
  const isOpened = prop.kind === "keypad" && game.vault?.state === "open";
  const isPulled = prop.kind === "swordStone" && game.vault?.hasSword === false;
  const isDark = prop.kind === "doorbell" && hasNobodyLeft(game);
  const isSwingingBack = prop.kind === "swing" && Math.sin(game.time * 1.5) > 0;
  const isCold = prop.kind === "stove" && !isRoomLit(game, prop);
  const isBlinkingOff = prop.kind === "mast" && game.time % 2 > 1;
  const isSecond =
    isOff ||
    isRunning ||
    isOpened ||
    isPulled ||
    isDark ||
    isSwingingBack ||
    isCold ||
    hasMovedInBasement(prop, game.time);
  return {
    ...sprite,
    rows: sprite.frames[isSecond ? 1 : 0],
    lamps: isBlinkingOff ? 0.15 : 0.95,
    lampsGlow: GLOWING_PROPS.includes(prop.kind) && !areLampsOff(game),
    bottom: 0,
  };
}

/* Two steps are one turn of its legs. */
export function busSprite(game: Game, { bus }: Snow): SpriteOptions {
  const { rows, ...picture } = walkingBus(bus.walked / (BUS.stride * 2));
  const isDrivingRight = normalizeAngle(bus.angle - angleTo(game.player, bus)) > 0;
  return {
    ...picture,
    rows: isDrivingRight ? rows : mirrored(rows),
    bottom: floorAt(game.level, bus.x, bus.y) - 0.3,
    lamps: 1,
    minLight: 0.5,
    mostFog: BUS.mostFog,
  };
}

export function internSprite(game: Game, intern: Intern): SpriteOptions {
  const { frames, height, ...sprite } = INTERN_SPRITE;
  const walkFrame = intern.isMoving ? Math.floor(game.time * 9) % 2 : 0;
  const wasJustHit = intern.safeUntil - game.time > INTERN.safeTime - 0.15;
  return {
    ...sprite,
    rows: frames[intern.swingTime > 0 ? 2 : walkFrame],
    height: intern.isDucking ? height * 0.7 : height,
    bottom: intern.z,
    lamps: 1,
    minLight: 0.25,
    isFlashing: wasJustHit && intern.health < INTERN.health,
  };
}

/* Turns slowly, and fast while it blows. The light in the middle comes on just before that. */
export function ventilatorSprite(game: Game, fan: SideFan): SpriteOptions {
  const { frames, height, ...sprite } = VENTILATOR_SPRITE;
  const framesPerSecond = isBlowing(game, fan) ? 22 : 3;
  const frame = Math.floor((game.time + fan.phase) * framesPerSecond) % frames.length;
  return {
    ...sprite,
    rows: frames[frame],
    height,
    bottom: fan.machine.z - height / 2,
    lamps: isBlowing(game, fan) ? 1 : 0.35,
    minLight: 0.12,
  };
}

/* From the front when it looks at the player, otherwise from the side. */
export function cameraSprite(game: Game, camera: SecurityCamera): SpriteOptions {
  const { height, ...sprite } = camera.isBroken ? BROKEN_CAMERA_SPRITE : CAMERA_SPRITE;
  const angle = normalizeAngle(angleTo(camera, game.player) - camera.angle);
  const isFacing = Math.abs(angle) < 0.7;
  const isOff = camera.isBroken || camera.cooldown > 0;
  /* It gets brighter while it's watching the player. */
  const lamps = isOff ? 0.1 : 0.7 + (camera.watchTime / CAMERA.patience) * 0.8;
  const side = camera.isBroken || isFacing ? 0 : 1;
  const rows = sprite.frames[side];
  const isMirrored = side === 1 && angle < 0;
  return {
    ...sprite,
    rows: isMirrored ? rows.map((row) => [...row].reverse().join("")) : rows,
    height,
    bottom: camera.z - height / 2,
    lamps,
    minLight: 0.25,
  };
}

const OVERCLOCKED_COLOR: Color = [226, 96, 34];
/* Something that was lying in pieces before. */
const RUST: Color = [104, 66, 44];

function robotColor(robot: Robot, color: Color): Color {
  if (robot.isBroken) return RUST;
  return robot.isOverclocked ? OVERCLOCKED_COLOR : color;
}

/* All that can be seen of an auger is a heap that comes closer. Just before it comes up, the heap grows
   and shakes. */
function heapOfSnow(robot: Robot): SpriteOptions {
  const { frames, width, height, color } = SNOW_HEAP_SPRITE;
  const isComingUp = robot.windup > 0;
  const shaking = isComingUp ? 1.35 + Math.sin(robot.age * 38) * 0.14 : 1;
  return { rows: frames[0], color, width: width * shaking, height: height * shaking, bottom: robot.z };
}

export function robotSprite(game: Game, robot: Robot): SpriteOptions {
  if (isUnderSnow(robot)) return heapOfSnow(robot);
  if (robot.kind === "heap" && game.heap) return heapPicture(game, game.heap, robot);
  const isLying = robot.action === "down" || robot.action === "sit";
  const sprite = isLying ? NEXUS_LYING_SPRITE : ROBOT_SPRITES[robot.kind];
  const isLow = robot.kind === "nexus" && ["crouch", "dazed"].includes(robot.action);
  const height = isLow ? sprite.height * 0.72 : sprite.height;
  const hover = isFlying(robot) ? Math.sin(robot.age * 2.4) * 0.05 : 0;
  return {
    rows: sprite.frames[robotFrame(game, robot, sprite.frames.length)],
    color: robotColor(robot, sprite.color),
    width: sprite.width * robot.size,
    height: height * (0.2 + 0.8 * howFarUp(game, robot)) * robot.size,
    bottom: robot.z + hover,
    lamps: robotLamps(robot),
    lampsGlow: doLampsGlow(robot),
    isFlashing: robot.hurtTime > 0,
    /* The headlights of a snowplow come through the fog long before the snowplow does. */
    mostFog: robot.kind === "plow" ? PLOW_FOG : undefined,
  };
}

/* It breathes. When it has collapsed it's only half as high. */
function heapPicture(game: Game, heap: Heap, robot: Robot): SpriteOptions {
  const { color, width, height } = ROBOT_SPRITES.heap;
  const scale = heapScale(heap);
  const isLying = heap.phase === "collapsed";
  const breath = 1 + Math.sin(robot.age * 2.6) * 0.025;
  return {
    rows: heapRows(heap, game.broken, game.levelSeed),
    color,
    width: width * scale * (isLying ? 1.12 : 1 / breath),
    height: height * scale * (isLying ? 0.58 : breath),
    bottom: robot.z,
    lamps: robot.windup > 0 ? 1.5 : 0.55,
    lampsGlow: !isLying,
    isFlashing: robot.hurtTime > 0,
  };
}

const PLOW_FOG = 0.75;
const FRAMES_PER_SECOND: Partial<Record<RobotKind, number>> = {
  drone: 18,
  walker: 2.6,
  crawler: 11,
  firewall: 3.5,
  auger: 14,
  caller: 18,
  kettle: 9,
};

/* Most robots are dark, except for the moment before they attack. */
function doLampsGlow(robot: Robot): boolean {
  return ROBOTS[robot.kind].glows || robot.windup > 0;
}

function robotFrame(game: Game, robot: Robot, frameCount: number): number {
  if (frameCount === 1) return 0;
  if (robot.kind === "dialup" && robot.windup > 0) return 2;
  if (robot.kind === "off") {
    if (robot.stunTime > 0) return 1;
    return robot.windup > 0 || robot.actionTime > 0 ? 2 : 0;
  }
  /* It ran when the player ran. */
  if (robot.kind === "echo") return game.special === "quiet" ? 0 : Math.floor(robot.age * 6) % 2;
  if (robot.kind === "nexus") {
    return ["ring", "spray", "charge"].includes(robot.action) ? 1 : 0;
  }
  if (robot.kind === "printer") return robot.shotsLeft % 2;
  if (robot.kind === "plow") {
    const isFromBehind = angleDifference(angleTo(robot, game.player), robot.facing) > 1.5;
    return isFromBehind ? 1 : 0;
  }
  if (robot.kind === "radiator") {
    if (robot.awareness === "asleep") return 0;
    return robot.windup > 0 ? 1 : 1 + (Math.floor(robot.age * 3) % 2);
  }
  if (robot.kind === "vending") return robot.shotsLeft > 0 ? 1 : 0;
  if (robot.kind === "firewall") {
    const isFromBehind = angleDifference(angleTo(robot, game.player), robot.facing) > 1.4;
    if (isFromBehind || robot.shield <= 0) return 2;
  }
  /* Changes only when it moves, so it is really still while the player looks. */
  if (robot.kind === "night") return Math.floor(robot.x * 1.3 + robot.y * 1.7) % 2;
  if (robot.awareness === "asleep" || robot.stunTime > 0) return 0;
  return Math.floor(robot.age * (FRAMES_PER_SECOND[robot.kind] ?? 7)) % 2;
}

/* A robot's lamps show its mood: off, dim, suspicious, hunting, or about to attack. */
function robotLamps(robot: Robot): number {
  if (robot.kind === "night") return 0.5;
  if (robot.kind === "off") return robot.stunTime > 0 ? 1.4 : 0.75;
  if (robot.action === "down" || robot.action === "sit") return 0.3;
  if (robot.awareness === "asleep") return robot.kind === "vending" ? 0.6 : 0.05;
  if (robot.awareness === "patrol") return 0.3 + robot.suspicion * 0.4;
  const isAboutToAttack = robot.windup > 0 || robot.action === "crouch";
  return isAboutToAttack ? 1.5 : 0.9;
}
