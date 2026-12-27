/* Puts the pictures from bodyPictures.ts into the level. They know how deep every spot is, so a look goes into them
   step by step until it meets somebody. That way they are really round, although nobody ever stood exactly where the
   picture was taken. */

import { type BodyAlbum } from "./bodyAlbum";
import {
  BLOCK,
  DYES,
  EMPTY,
  SIDES,
  SPOT,
  type BodyPicture,
  type Dye,
  type Extent,
  type Layer,
  type PictureSize,
} from "./bodyPictures";
import { columnAtSide, rowAtHeight, type Camera } from "./camera";
import type { Model, Vector } from "./model";
import type { ModelLight, ModelPlace } from "./modelView";
import { COLUMNS, ROWS, type Color, type Screen } from "./screen";

export interface Balance {
  /* 0 stands on its feet, 1 is flat on its back. It goes over like a plank. */
  down: number;
  /* Leaning over to its right, in radians. */
  tilt: number;
}

const STRAIGHT: Balance = { down: 0, tilt: 0 };

export interface BodyLook {
  album: BodyAlbum;
  pose: number;
  dyes: Partial<Record<Exclude<Dye, null>, Color>>;
  /* Whatever has this dye is lit from inside, from 0 to 1. */
  glows?: Partial<Record<Exclude<Dye, null>, number>>;
  /* How tall, compared to the pictures. */
  size: number;
  /* Seen in a mirror, so that not everybody leans to the same side. */
  isMirrored?: boolean;
  /* How it stands on its feet, if not straight up. */
  balance?: Balance;
}

/* How far a look moves in one step, in tiles. */
const STEP = 0.016;
const NEAREST = 0.12;
/* A look that is nearly parallel to the picture never gets into it. */
const TOO_FLAT = -0.012;
/* Dyed spots are painted in this grey. */
export const UNDYED = 200;

export function bodyModel(look: BodyLook): Model {
  const { halfWide, high } = look.album.size;
  const radius = Math.hypot(halfWide, high / 2) * look.size;
  const draw = (screen: Screen, camera: Camera, place: ModelPlace, light: ModelLight) => {
    drawBody(screen, camera, place, light, look);
  };
  return { parts: [], shadow: 0.24 * look.size, special: { height: (high / 2) * look.size, radius, draw } };
}

/* ---------- on the way to the floor ---------- */

/* Flat on its back, half of it lies on each side of where it stood, and the back is that thick. */
const LYING = { angle: Math.PI / 2, back: 0.46, high: 0.085 };

/* Where a place on somebody who stands straight really is. */
export function balanced([x, y, z]: Vector, { down, tilt }: Balance): Vector {
  const [sin, cos] = [Math.sin(down * LYING.angle), Math.cos(down * LYING.angle)];
  const [tiltSin, tiltCos] = [Math.sin(tilt), Math.cos(tilt)];
  const [side, up] = [x * tiltCos + z * tiltSin, z * tiltCos - x * tiltSin];
  return [side, y * cos - up * sin + down * LYING.back, up * cos + y * sin + down * LYING.high];
}

/* From the level into the space of the pictures, in which it always stands straight. */
function intoBody(place: ModelPlace, size: number, { isMirrored, balance = STRAIGHT }: BodyLook) {
  const { down, tilt } = balance;
  const mirror = isMirrored ? -1 : 1;
  const [sin, cos] = [Math.sin(place.angle), Math.cos(place.angle)];
  const [downSin, downCos] = [Math.sin(down * LYING.angle), Math.cos(down * LYING.angle)];
  const [tiltSin, tiltCos] = [Math.sin(tilt), Math.cos(tilt)];
  const straighten = (side: number, ahead: number, up: number): Vector => {
    const z = up * downCos - ahead * downSin;
    return [side * tiltCos - z * tiltSin, ahead * downCos + up * downSin, z * tiltCos + side * tiltSin];
  };
  return {
    way: (x: number, y: number, z: number): Vector => {
      return straighten(((x * sin - y * cos) * mirror) / size, (x * cos + y * sin) / size, z / size);
    },
    place: (levelX: number, levelY: number, levelZ: number): Vector => {
      const [x, y] = [levelX - place.x, levelY - place.y];
      const ahead = (x * cos + y * sin) / size - down * LYING.back;
      const up = (levelZ - place.z) / size - down * LYING.high;
      return straighten(((x * sin - y * cos) * mirror) / size, ahead, up);
    },
  };
}

interface Rectangle {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const WHOLE_SCREEN: Rectangle = { left: 0, right: COLUMNS - 1, top: 0, bottom: ROWS - 1 };

/* The part of the screen in which the picture can be. taken: from which side it was taken, as an angle. */
function rectangleOf(camera: Camera, place: ModelPlace, size: number, look: BodyLook, extent: Extent, taken: number) {
  const { balance = STRAIGHT, isMirrored } = look;
  const [sin, cos] = [Math.sin(place.angle), Math.cos(place.angle)];
  const [takenSin, takenCos] = [Math.sin(taken), Math.cos(taken)];
  const area = { left: COLUMNS, right: 0, top: ROWS, bottom: 0 };
  let inFront = 0;
  for (let corner = 0; corner < 8; corner++) {
    const across = corner & 1 ? extent.left : extent.right;
    const towards = corner & 2 ? extent.far : extent.near;
    const standing: Vector = [
      across * takenCos + towards * takenSin,
      towards * takenCos - across * takenSin,
      corner & 4 ? extent.top : extent.bottom,
    ];
    const [unmirrored, ahead, up] = balanced(standing, balance);
    const side = isMirrored ? -unmirrored : unmirrored;
    const x = place.x + (side * sin + ahead * cos) * size - camera.x;
    const y = place.y + (ahead * sin - side * cos) * size - camera.y;
    const depth = x * camera.directionX + y * camera.directionY;
    if (depth < NEAREST) continue;
    inFront++;
    const column = columnAtSide(camera, x * camera.rightX + y * camera.rightY, depth);
    const row = rowAtHeight(camera, place.z + up * size, depth);
    area.left = Math.min(area.left, column);
    area.right = Math.max(area.right, column);
    area.top = Math.min(area.top, row);
    area.bottom = Math.max(area.bottom, row);
  }
  if (inFront === 0) return null;
  if (inFront < 8) return WHOLE_SCREEN;
  return {
    left: Math.max(0, Math.floor(area.left)),
    right: Math.min(COLUMNS - 1, Math.ceil(area.right)),
    top: Math.max(0, Math.floor(area.top)),
    bottom: Math.min(ROWS - 1, Math.ceil(area.bottom)),
  };
}

/* Between the front of it and its back. Nothing is so thin that a look could step over it. */
function isInside({ front, thick }: Layer, spot: number, reached: number): boolean {
  const depth = front[spot];
  return depth !== EMPTY && reached <= depth && reached >= depth - Math.max(thick[spot], STEP * 1.2);
}

/* How far it is to where something that starts here, and changes this much per tile, gets to one of two limits. */
function untilLimit(value: number, change: number, low: number, high: number): number {
  if (change === 0) return Infinity;
  return ((change > 0 ? high : low) - value) / change;
}

/* The same, but to where it gets in between them. */
function untilInside(value: number, change: number, low: number, high: number): number {
  if (value >= low && value <= high) return 0;
  const distance = ((value < low ? low : high) - value) / change;
  return distance >= 0 ? distance : Infinity;
}

const BLOCK_SIZE = BLOCK * SPOT;

/* A look on its way through the picture, in tiles from its left edge, from the floor, and towards whoever took it.
   There is only one of these, because making a new one for every cell would keep the computer busy. */
const ray = { across: 0, up: 0, towards: 0, perAcross: 0, perUp: 0, perTowards: 0, pace: 0 };

/* What a look has met: which spot, in front or behind that, and how far away it was. */
const found = { layer: 0, spot: 0, distance: 0 };

/* Goes along the ray until it meets somebody. */
function meets({ layers, size }: Album, begins: number, furthest: number): boolean {
  const { across, up, towards, perAcross, perUp, perTowards, pace } = ray;
  const { columns, rows, blocks } = size;
  const [first, second] = layers;
  const { tops, left, bottom, wide } = first;
  let distance = begins;
  while (distance < furthest) {
    const acrossNow = across + perAcross * distance;
    const upNow = up + perUp * distance;
    const towardsNow = towards + perTowards * distance;
    const column = Math.max(0, Math.min(columns - 1, (acrossNow / SPOT) | 0));
    const row = Math.max(0, Math.min(rows - 1, (upNow / SPOT) | 0));
    const top = tops[((row / BLOCK) | 0) * blocks + ((column / BLOCK) | 0)];
    if (towardsNow > top) {
      /* Nothing here comes out that far. On to where it does, or to the next block. */
      const leap = Math.min(
        top === EMPTY ? Infinity : (top - towardsNow) / perTowards,
        untilLimit(acrossNow % BLOCK_SIZE, perAcross, 0, BLOCK_SIZE),
        untilLimit(upNow % BLOCK_SIZE, perUp, 0, BLOCK_SIZE),
      );
      distance += Math.max(pace, leap);
      continue;
    }
    const spot = (row - bottom) * wide + column - left;
    const isInFirst = isInside(first, spot, towardsNow);
    if (isInFirst || isInside(second, spot, towardsNow)) {
      found.layer = isInFirst ? 0 : 1;
      found.spot = spot;
      found.distance = distance;
      return true;
    }
    distance += pace;
  }
  return false;
}

interface Album {
  layers: BodyPicture["layers"];
  size: PictureSize;
}

function drawBody(screen: Screen, camera: Camera, place: ModelPlace, light: ModelLight, look: BodyLook) {
  const size = look.size * place.scale;
  const { halfWide } = look.album.size;
  const into = intoBody(place, size, look);
  const eye = into.place(camera.x, camera.y, camera.z);

  /* The picture is a plane in there: which way is towards whoever took it, and which way is across. */
  const side = Math.round((Math.atan2(eye[0], eye[1]) * SIDES) / (Math.PI * 2));
  const taken = (side * Math.PI * 2) / SIDES;
  const [sin, cos] = [Math.sin(taken), Math.cos(taken)];
  const { layers, extent } = look.album.pictureOf(look.pose, side);
  const area = rectangleOf(camera, place, size, look, extent, taken);
  if (!area) return;
  const intoPicture = ([x, y, z]: Vector): Vector => [x * cos - y * sin, x * sin + y * cos, z];
  const ahead = intoPicture(into.way(camera.directionX, camera.directionY, 0));
  const right = intoPicture(into.way(camera.rightX, camera.rightY, 0));
  const upwards = intoPicture(into.way(0, 0, 1));
  const [across, towards, up] = intoPicture(eye);
  Object.assign(ray, { across: across + halfWide, towards, up });

  const album = { layers, size: look.album.size };
  const paints = paintsOf(look, light.areLampsOut);
  for (let column = area.left; column <= area.right; column++) {
    const sideways = camera.sides[column];
    ray.pace = (STEP * size) / Math.hypot(1, sideways);
    for (let row = area.top; row <= area.bottom; row++) {
      const cell = row * COLUMNS + column;
      const slope = camera.slopes[row];
      /* Per tile of depth in the level. */
      ray.perTowards = ahead[1] + right[1] * sideways + upwards[1] * slope;
      if (ray.perTowards > TOO_FLAT) continue;
      ray.perAcross = ahead[0] + right[0] * sideways + upwards[0] * slope;
      ray.perUp = ahead[2] + right[2] * sideways + upwards[2] * slope;
      const leaves = Math.min(
        (extent.far - towards) / ray.perTowards,
        untilLimit(across, ray.perAcross, extent.left, extent.right),
        untilLimit(up, ray.perUp, extent.bottom, extent.top),
      );
      const begins = Math.max(
        NEAREST,
        (extent.near - towards) / ray.perTowards,
        untilInside(across, ray.perAcross, extent.left, extent.right),
        untilInside(up, ray.perUp, extent.bottom, extent.top),
      );
      if (!meets(album, begins, Math.min(leaves, screen.depths[cell]))) continue;
      const { layer, spot, distance } = found;
      paint(screen, cell, layers[layer], spot, distance, paints, light);
    }
  }
}

/* ---------- colours ---------- */

/* What a dye does to the grey that it falls on, and how bright that is by itself. */
interface Paint {
  red: number;
  green: number;
  blue: number;
  glow: number;
}

function paintsOf({ dyes, glows }: BodyLook, areLampsOut: boolean): Paint[] {
  return DYES.map((dye) => {
    const [red, green, blue] = (dye && dyes[dye]) || [UNDYED, UNDYED, UNDYED];
    const glow = (dye && !areLampsOut && glows?.[dye]) || 0;
    return { red: red / UNDYED, green: green / UNDYED, blue: blue / UNDYED, glow };
  });
}

function paint(
  screen: Screen,
  cell: number,
  { colors, dyes }: Layer,
  spot: number,
  distance: number,
  paints: Paint[],
  light: ModelLight,
) {
  const { red, green, blue, glow } = paints[dyes[spot]];
  const own: Color = [colors[spot * 3] * red, colors[spot * 3 + 1] * green, colors[spot * 3 + 2] * blue];
  const brightness = Math.max(glow, light.at(cell, distance));
  const shown = light.finish(own, brightness, distance, glow > 0);
  screen.fill(cell, Math.min(255, shown[0]), Math.min(255, shown[1]), Math.min(255, shown[2]));
  screen.depths[cell] = distance;
}
