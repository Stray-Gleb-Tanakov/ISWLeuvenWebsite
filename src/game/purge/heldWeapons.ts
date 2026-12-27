/* Draws what the player holds: the weapon, both hands and both arms, as real things in front of the eyes. The poses
   come from weaponPoses.ts, and the shapes from modelsWeapons.ts and gloves.ts. */

import type { Camera } from "./camera";
import type { Effects } from "./effects";
import { handOn, type Placing } from "./gloves";
import { isGun, type GunId } from "./handlingConfig";
import { progressOf } from "./handling";
import { ball, box, moved, tube, turned, type Part, type Vector } from "./model";
import { drawModel, type ModelLight } from "./modelView";
import { cutter, pingCannon, shredder, stapler, sword } from "./modelsWeapons";
import { CELL_HEIGHT, CELL_WIDTH, COLUMNS, ROWS, type Color, type Screen } from "./screen";
import type { Game, WeaponId } from "./types";
import { movingParts, poseOf, RIGHT_HAND, type Moving, type Pose } from "./weaponPoses";

/* ---------- the view ---------- */

const HALF_VIEW = 0.95;
const ROWS_PER_TILE = (COLUMNS * CELL_WIDTH) / (2 * HALF_VIEW) / CELL_HEIGHT;

/* The eyes look straight ahead along x, wherever the player looks. */
const VIEW: Camera = {
  x: 0,
  y: 0,
  z: 0,
  directionX: 1,
  directionY: 0,
  rightX: 0,
  rightY: 1,
  sides: Float32Array.from({ length: COLUMNS }, (_, column) => ((2 * (column + 0.5)) / COLUMNS - 1) * HALF_VIEW),
  slopes: Float32Array.from({ length: ROWS }, (_, row) => (ROWS / 2 - row - 0.5) / ROWS_PER_TILE),
  sideEdges: Float32Array.from({ length: COLUMNS + 1 }, (_, column) => ((2 * column) / COLUMNS - 1) * HALF_VIEW),
  slant: 0,
  slopeEdges: Float32Array.from({ length: ROWS + 1 }, (_, row) => (ROWS / 2 - row) / ROWS_PER_TILE),
  stretch: new Float32Array(ROWS).fill(1),
  tilt: 0,
  halfView: HALF_VIEW,
  rowsPerTile: ROWS_PER_TILE,
  columnsPerTile: COLUMNS / (2 * HALF_VIEW),
};

/* A model looks at whoever stands in front of it, and these look away from the player. */
function facingAway(parts: Part[]): Part[] {
  const flip = ([x, y, z]: Vector): Vector => [x, -y, z];
  return parts.map((part) => ({
    ...part,
    at: flip(part.at),
    axes: [flip(part.axes[0]), flip(part.axes[1]), flip(part.axes[2])],
  }));
}

const PLACE = { x: 0, y: 0, z: 0, angle: Math.PI, scale: 1 };

/* ---------- how it moves with the player ---------- */

function withSteps(pose: Pose, effects: Effects, raised: number): Pose {
  const { walkCycle, sway, landing, weaponRaised, reducedMotion } = effects;
  const steps = reducedMotion ? 0 : 1 - raised * 0.55;
  const [x, y, z] = pose.at;
  const down = (1 - weaponRaised) * 0.62;
  /* Every step goes through the arms: down with the foot, and from side to side with the hips. */
  const stepDown = Math.abs(Math.sin(walkCycle)) * 0.017 * steps;
  const toSide = Math.cos(walkCycle) * 0.013 * steps;
  const breathing = reducedMotion ? 0 : Math.sin(effects.time * 1.5) * 0.0028;
  return {
    at: [x + toSide - sway.turn * 0.1, y, z - stepDown - landing * 0.07 - down + breathing - sway.look * 0.06],
    /* It has weight, so it comes a bit later than the eyes. */
    yaw: pose.yaw + sway.turn * 0.55,
    pitch: pose.pitch - sway.look * 0.5 - down * 0.5,
    roll: pose.roll + toSide * 1.6 + sway.turn * 0.25,
  };
}

/* ---------- the weapon itself ---------- */

function partsOf(game: Game, weapon: WeaponId, moving: Moving, effects: Effects): Part[] {
  const { hands } = game.player;
  const { lever, rail, lid, cord, open } = moving;
  const charge = hands.work === "charge" ? progressOf(hands) : 0;
  switch (weapon) {
    case "cutter":
      return cutter();
    case "stapler":
      return stapler({ lever, rail, loaded: hands.loaded.staples });
    case "shredder": {
      const spin = effects.time * (hands.raised > 0.5 ? 1 : 0.2);
      return shredder({ loaded: hands.loaded.toner, lid, cord, spin, isLit: hands.work !== "lever" });
    }
    case "ping":
      return pingCannon({ charge, open, isLoaded: hands.loaded.pings > 0, time: effects.time });
    case "iswlibur":
      return sword(effects.time, effects.recoil);
  }
}

const NEW_STAPLES: Color = [206, 212, 218];
const CARTRIDGE: Color = [26, 26, 29];
const CAPSULE: Color = [90, 226, 240];

/* What the left hand brings from the pocket. */
function carried(weapon: WeaponId, at: Vector): Part[] {
  const [x, y, z] = at;
  if (weapon === "stapler") return [box([x, y + 0.09, z - 0.012], [0.026, 0.14, 0.024], NEW_STAPLES)];
  if (weapon === "shredder") return [box([x + 0.03, y + 0.05, z - 0.06], [0.1, 0.2, 0.05], CARTRIDGE)];
  return [tube([x + 0.02, y - 0.02, z], [x + 0.02, y + 0.1, z], 0.05, CAPSULE, { glow: 0.55 })];
}

/* The elbows are down beside the ribs, and follow the hands a bit. */
const RIGHT_ELBOW: Vector = [0.45, 0.21, -0.64];
const LEFT_ELBOW: Vector = [-0.43, 0.21, -0.64];
const FOLLOWS = 0.3;

function elbowFor(elbow: Vector, [x, , z]: Vector): Vector {
  return [elbow[0] + x * FOLLOWS, elbow[1], elbow[2] + Math.max(0, z + 0.35) * FOLLOWS];
}

/* ---------- on the screen ---------- */

/* What lies behind something else doesn't have to be worked out any more. */
function closestFirst(parts: Part[]): Part[] {
  const nearness = ({ shape, at, size, axes }: Part): number => {
    if (shape !== "tube") return at[1] - Math.max(...size);
    return Math.min(at[1], at[1] + axes[2][1] * size[2]) - Math.max(size[0], size[1]);
  };
  return parts.map((part) => ({ part, near: nearness(part) })).sort((a, b) => a.near - b.near).map(({ part }) => part);
}

export function drawHeldWeapon(screen: Screen, game: Game, effects: Effects) {
  const { hasSuit, hands } = game.player;
  const weapon = effects.shownWeapon;
  const pose = withSteps(poseOf(weapon, hands, Math.min(1.2, effects.recoil)), effects, hands.raised);
  const withWeapon: Placing = (parts) => moved(turned(parts, pose), pose.at);
  const moving = movingParts(weapon, hands);
  const own = partsOf(game, weapon, moving, effects);
  const extra = moving.carries ? carried(weapon, moving.carries) : [];
  const parts = [
    ...withWeapon([...own, ...extra]),
    ...handOn(RIGHT_HAND[weapon], elbowFor(RIGHT_ELBOW, pose.at), hasSuit, withWeapon),
    ...(moving.left ? handOn(moving.left, elbowFor(LEFT_ELBOW, pose.at), hasSuit, withWeapon) : []),
  ];
  if (effects.muzzleFlash > 0.25 && isGun(weapon)) {
    const [muzzle] = withWeapon([ball(MUZZLES[weapon], 0.001, FLASH)]);
    drawFlash(screen, muzzle.at, weapon, effects.muzzleFlash);
  }
  drawInView(screen, parts, brightnessOf(effects));
}

let depthsOfRoom: Screen["depths"] | null = null;

/* Anything that is right in front of the eyes. */
export function drawInView(screen: Screen, parts: Part[], brightness: number) {
  depthsOfRoom ??= screen.depths.slice();
  depthsOfRoom.set(screen.depths);
  /* Nothing in the room is closer than this. */
  screen.depths.fill(Infinity);
  drawModel(screen, VIEW, { parts: facingAway(closestFirst(parts)) }, PLACE, lightWith(brightness));
  screen.depths.set(depthsOfRoom);
}

/* A bit of the flashlight comes back from the walls, and a shot lights up everything. */
export const brightnessOf = ({ torch, muzzleFlash }: Effects): number => {
  return Math.min(1.5, 0.5 + torch * 0.42 + muzzleFlash * 0.7);
};

function lightWith(brightness: number): ModelLight {
  return {
    areLampsOut: false,
    at: () => brightness,
    finish: ([red, green, blue], light) => [red * light, green * light, blue * light],
  };
}

const FLASH: Color = [255, 190, 96];
const PING_FLASH: Color = [120, 232, 246];
const CORE: Color = [255, 248, 224];
const MUZZLES: Record<GunId, Vector> = { stapler: [0, 0.4, -0.03], shredder: [0, 0.4, 0.2], ping: [0, 0.62, 0.085] };
/* In rows. */
const FLASH_SIZE: Record<GunId, number> = { stapler: 13, shredder: 58, ping: 34 };

/* Behind the weapon, and with a few tongues that are different every time. */
function drawFlash(screen: Screen, [x, ahead, z]: Vector, gun: GunId, strength: number) {
  const column = COLUMNS / 2 + (x / ahead) * VIEW.columnsPerTile;
  const row = ROWS / 2 - (z / ahead) * ROWS_PER_TILE;
  const radius = FLASH_SIZE[gun] * strength;
  const [first, second] = [Math.random() * 6, Math.random() * 6];
  const color = gun === "ping" ? PING_FLASH : FLASH;
  for (let down = -radius; down <= radius; down++) {
    for (let across = -radius * 1.6; across <= radius * 1.6; across++) {
      const angle = Math.atan2(down, across / 1.6);
      const tongues = 0.55 + 0.3 * Math.sin(angle * 5 + first) + 0.18 * Math.sin(angle * 11 + second);
      const share = Math.hypot(across / 1.6, down) / (radius * tongues);
      if (share > 1 || share + Math.random() * 0.25 > 1.05) continue;
      screen.draw(
        Math.round(column + across),
        Math.round(row + down),
        "█",
        share < 0.45 ? CORE : color,
        1.1 - share * 0.5,
        0.6,
      );
    }
  }
}
