/* The lift shaft in the opening, with an open door on every floor. The camera always looks at the wall with the doors,
   so this only has to draw that wall and the two next to it. What is behind a door is drawn by scene.ts, on a screen of
   its own, and copied into the doorway. */

import { heightAtRow, project, rowAtHeight, type Camera } from "./camera";
import type { Effects } from "./effects";
import type { OpeningPlace } from "./openingPlaces";
import { isOnDigit } from "./pixelDigits";
import { drawPlace } from "./scene";
import { COLUMNS, ROWS, Screen, type Color } from "./screen";
import { hashTile, plain, type Paint } from "./walls";

/* From the camera to the wall with the doors, and from the middle of the shaft to the walls beside it. */
export const DISTANCE = 2;
const HALF_WIDTH = 1.7;

const CONCRETE: Color = [96, 104, 110];
const STEEL: Color = [138, 146, 154];
const RAIL: Color = [70, 76, 84];
const CABLE: Color = [22, 24, 28];
const NUMBER: Color = [214, 172, 66];
const WARNING: Color = [206, 164, 60];
const BLACK: Color = [12, 13, 16];

/* From this speed on nobody can see the seams in the concrete any more. */
const BLURRED_FROM = 11;
const SEAMS_APART = 1.6;
/* The camera has a weak lamp, and doors light up the wall around them. */
const LAMP = 0.62;
const GLOW_RANGE = 3.2;

/* A spot on the wall with the doors: how far to the right of the middle, and how high in the shaft. */
interface WallSpot {
  across: number;
  height: number;
}

export interface ShaftPicture {
  places: OpeningPlace[];
  /* In tiles per second, in either direction. */
  speed: number;
  /* On the way up all the doors are shut. */
  areDoorsShut: boolean;
  effects: Effects;
}

/* Every place is drawn over the last one, so one screen is enough. */
let behindDoor: Screen | null = null;

export function drawShaft(screen: Screen, camera: Camera, picture: ShaftPicture) {
  const { places, areDoorsShut } = picture;
  const doorway = new Map<OpeningPlace, number[]>();
  for (let column = 0; column < COLUMNS; column++) {
    const side = camera.sides[column];
    const isDoorWall = Math.abs(side) * DISTANCE < HALF_WIDTH;
    const depth = isDoorWall ? DISTANCE : HALF_WIDTH / Math.abs(side);
    for (let row = 0; row < ROWS; row++) {
      const cell = row * COLUMNS + column;
      const height = heightAtRow(camera, row, depth);
      screen.depths[cell] = depth;
      if (!isDoorWall) {
        const paint = paintSideWall(depth, height, picture.speed);
        drawOnWall(screen, column, row, paint, lightAt({ across: HALF_WIDTH, height }, depth, picture));
        continue;
      }
      const spot = { across: side * DISTANCE, height };
      const place = places.find((candidate) => isInDoorway(candidate, spot));
      if (place && !areDoorsShut) {
        const cells = doorway.get(place) ?? [];
        cells.push(cell);
        doorway.set(place, cells);
        continue;
      }
      const paint = place ? paintShutDoor(spot) : paintDoorWall(spot, picture);
      drawOnWall(screen, column, row, paint, lightAt(spot, depth, picture));
    }
  }
  for (const [place, cells] of doorway) lookThrough(screen, camera, place, cells);
  drawDust(screen, camera, picture);
}

function drawOnWall(screen: Screen, column: number, row: number, paint: Paint, light: number) {
  screen.draw(column, row, paint.glyph, paint.color, paint.brightness * light, 0.8);
}

function lightAt({ across, height }: WallSpot, depth: number, { places, areDoorsShut }: ShaftPicture): number {
  const own = LAMP * (1.15 - depth * 0.14);
  if (areDoorsShut) return own;
  const glows = places.map(({ bottom, height: doorHeight, glow }) => {
    const away = Math.hypot(across * 0.8, height - bottom - doorHeight / 2);
    return glow * Math.max(0, 1 - away / GLOW_RANGE);
  });
  return own + Math.max(...glows);
}

/* ---------- the walls ---------- */

/* Lines along the shaft stay sharp however fast it goes, everything else disappears. That also keeps the picture from
   flickering. */
function paintConcrete(height: number, speed: number): Paint {
  const inPanel = ((height % SEAMS_APART) + SEAMS_APART) % SEAMS_APART;
  const contrast = Math.max(0, 1 - speed / BLURRED_FROM);
  const isSeam = inPanel < 0.05;
  const stain = (hashTile(Math.floor(height / SEAMS_APART), 9) % 10) / 100;
  return plain("█", CONCRETE, 0.62 - contrast * (isSeam ? 0.3 : stain));
}

/* Little lamps on the pipes. Each is a long streak that slowly gets brighter and darker, or it would flicker. */
const LAMPS = [1.83, 1.7, 1.55];
const LAMP_COLORS: Color[] = [
  [64, 220, 116],
  [245, 180, 60],
  [90, 226, 240],
];

function paintLampStreak(lamp: number, height: number): Paint {
  const glow = 0.75 + Math.sin(height * 0.5 + lamp * 2.4) * 0.6;
  return plain("█", LAMP_COLORS[lamp], Math.max(0.15, glow));
}

function paintSideWall(depth: number, height: number, speed: number): Paint {
  const isRail = depth > 1.86 && depth < 1.97;
  if (isRail) return plain("█", STEEL, 0.8);
  const isCable = depth % 0.3 < 0.045 && depth < 1.8;
  if (isCable) return plain("█", CABLE, 1);
  const lamp = LAMPS.findIndex((place) => Math.abs(depth - place) < 0.018);
  return lamp < 0 ? paintConcrete(height, speed) : paintLampStreak(lamp, height);
}

const FRAME = 0.12;
const SILL = 0.16;

function isInDoorway({ width, height, bottom }: OpeningPlace, spot: WallSpot): boolean {
  const above = spot.height - bottom;
  return Math.abs(spot.across) < width / 2 && above > 0 && above < height;
}

function paintDoorWall(spot: WallSpot, { places, speed }: ShaftPicture): Paint {
  const contrast = Math.max(0, 1 - speed / BLURRED_FROM);
  for (const place of places) {
    const above = spot.height - place.bottom;
    const fromSide = Math.abs(spot.across) - place.width / 2;
    const isFrame = fromSide < FRAME && above > -SILL && above < place.height + FRAME;
    if (isFrame) return paintFrame(spot, above, contrast);
    const paint = place.number === null ? null : paintNumber(place.number, spot, above, contrast);
    if (paint) return paint;
  }
  const isRail = Math.abs(spot.across) > 1.62;
  return isRail ? plain("█", RAIL, 0.9) : paintConcrete(spot.height, speed);
}

function paintFrame({ across }: WallSpot, above: number, contrast: number): Paint {
  const isSill = above < 0;
  if (!isSill) return plain("█", STEEL, 0.5 + contrast * 0.35);
  const position = (across + above) * 3;
  const isStripe = position - Math.floor(position) > 0.5;
  return isStripe ? plain("█", WARNING, 0.4 + contrast * 0.6) : plain("█", BLACK, 1);
}

const DIGIT = { width: 0.27, height: 0.45, left: -1.6, bottom: 1.25 };

/* Left of the door, as high as somebody can reach with a brush. */
function paintNumber(number: number, { across }: WallSpot, above: number, contrast: number): Paint | null {
  const x = (across - DIGIT.left) / DIGIT.width;
  const y = 1 - (above - DIGIT.bottom) / DIGIT.height;
  return isOnDigit(number, x, y) ? plain("█", NUMBER, 0.62 + contrast * 0.5) : null;
}

const paintShutDoor = ({ across }: WallSpot): Paint => {
  return Math.abs(across) < 0.02 ? plain("█", BLACK, 1) : plain("█", STEEL, 0.5);
};

/* ---------- dust ---------- */

const DUST: Color = [168, 178, 186];
const SPECKS = 46;
/* The same specks come back after this many tiles. */
const DUST_REPEATS = 7;
/* How long a picture stays on the retina, in seconds: the faster, the longer the lines. */
const BLUR = 1 / 45;

/* It hangs in the air, and the camera falls past it. */
function drawDust(screen: Screen, camera: Camera, { speed, effects }: ShaftPicture) {
  if (effects.reducedMotion) return;
  const length = 0.02 + speed * BLUR;
  for (let index = 0; index < SPECKS; index++) {
    const hash = hashTile(index, 41);
    const depth = 0.7 + ((hash % 97) / 97) * 1.1;
    const side = (((hash >> 7) % 101) / 101 - 0.5) * 2 * 1.3;
    const fromCamera = (((hash >> 14) % 211) / 211) * DUST_REPEATS - camera.z;
    const above = fromCamera - Math.floor(fromCamera / DUST_REPEATS) * DUST_REPEATS - DUST_REPEATS / 2;
    const { column } = project(camera, { x: camera.x + depth, y: camera.y + side });
    const top = Math.floor(rowAtHeight(camera, camera.z + above + length, depth));
    const bottom = Math.floor(rowAtHeight(camera, camera.z + above, depth));
    for (let row = Math.max(0, top); row <= Math.min(ROWS - 1, bottom); row++) {
      screen.drawOver(Math.floor(column), row, "│", DUST);
    }
  }
}

/* ---------- what is behind a door ---------- */

/* The same view, but from where the camera would be if the shaft was on that floor. */
function cameraAt({ door, bottom }: OpeningPlace, camera: Camera): Camera {
  const x = Math.cos(door.angle);
  const y = Math.sin(door.angle);
  return {
    ...camera,
    x: door.x - x * DISTANCE,
    y: door.y - y * DISTANCE,
    z: door.floor + camera.z - bottom,
    directionX: x,
    directionY: y,
    rightX: -y,
    rightY: x,
  };
}

function lookThrough(screen: Screen, camera: Camera, place: OpeningPlace, cells: number[]) {
  behindDoor ??= new Screen();
  const glass = Float32Array.from({ length: COLUMNS }, (_, column) => {
    const isDoor = Math.abs(camera.sides[column]) * DISTANCE < place.width / 2;
    return isDoor ? DISTANCE : Infinity;
  });
  drawPlace(behindDoor, place.game, cameraAt(place, camera), place.effects, glass);
  for (const cell of cells) {
    screen.glyphs[cell] = behindDoor.glyphs[cell];
    screen.ink[cell] = behindDoor.ink[cell];
    screen.paper[cell] = behindDoor.paper[cell];
  }
}
