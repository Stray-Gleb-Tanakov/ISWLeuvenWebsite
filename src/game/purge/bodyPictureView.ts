/* Puts the pictures from bodyPictures.ts into the level. They know how deep every spot is, so a look goes into them
   step by step until it meets somebody. That way they are really round, although nobody ever stood exactly where the
   picture was taken. */

import { type BodyAlbum } from "./bodyAlbum";
import { drawnOn, guessCell, MOST_CELLS_PER_SPOT, nextBoard } from "./bodyChessboard";
import {
  BLOCK_SIZE,
  fatterTopsOf,
  findSpan,
  found,
  goAhead,
  GROUP_SIZES,
  meets,
  NEAREST,
  ray,
  span,
  STEP,
  TOO_FLAT,
  type Album,
} from "./bodyLooks";
import { DYES, SIDES, SPOT, type Dye, type Extent, type Layer } from "./bodyPictures";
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

/* Dyed spots are painted in this grey. */
export const UNDYED = 200;

export function bodyModel(look: BodyLook): Model {
  const { halfWide, high } = look.album.size;
  const radius = Math.hypot(halfWide, high / 2) * look.size;
  const draw = (screen: Screen, camera: Camera, place: ModelPlace, light: ModelLight) => {
    new BodyDrawing(screen, camera, place, light, look).draw();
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

/* ---------- one body ---------- */

class BodyDrawing {
  private readonly size: number;
  private readonly album: Album;
  private readonly extent: Extent;
  private readonly area: Rectangle | null;
  private readonly paints: Paint[];
  /* Where the camera is, in the space of the picture. */
  private readonly across: number;
  private readonly towards: number;
  private readonly up: number;
  /* How a look moves in there: straight ahead, per tile to the right, and per tile up. */
  private readonly ahead: Vector;
  private readonly right: Vector;
  private readonly upwards: Vector;
  /* How many cells next to each other look for somebody together, see goAhead(). */
  private readonly group: number;
  private readonly slack: number;
  private readonly fatter: Float32Array;
  /* The number of the chessboard, or null if every cell has to look for itself. */
  private readonly board: number | null;

  constructor(
    private readonly screen: Screen,
    private readonly camera: Camera,
    place: ModelPlace,
    private readonly light: ModelLight,
    look: BodyLook,
  ) {
    const size = look.size * place.scale;
    const { halfWide, blocks } = look.album.size;
    const into = intoBody(place, size, look);
    const eye = into.place(camera.x, camera.y, camera.z);

    /* The picture is a plane in there: which way is towards whoever took it, and which way is across. */
    const side = Math.round((Math.atan2(eye[0], eye[1]) * SIDES) / (Math.PI * 2));
    const taken = (side * Math.PI * 2) / SIDES;
    const [sin, cos] = [Math.sin(taken), Math.cos(taken)];
    const intoPicture = ([x, y, z]: Vector): Vector => [x * cos - y * sin, x * sin + y * cos, z];
    const { layers, extent } = look.album.pictureOf(look.pose, side);
    this.size = size;
    this.album = { layers, size: look.album.size };
    this.extent = extent;
    this.area = rectangleOf(camera, place, size, look, extent, taken);
    this.paints = paintsOf(look, light.areLampsOut);
    [this.across, this.towards, this.up] = intoPicture(eye);
    this.ahead = intoPicture(into.way(camera.directionX, camera.directionY, 0));
    this.right = intoPicture(into.way(camera.rightX, camera.rightY, 0));
    this.upwards = intoPicture(into.way(0, 0, 1));

    const distance = lengthOf(place.x - camera.x, place.y - camera.y);
    const furthest = distance + halfWide * size;
    const isTogether = (cells: number) => {
      return Math.max(this.apart(cells, 0, furthest), this.apart(cells, 2, furthest)) < BLOCK_SIZE * 0.9;
    };
    this.group = GROUP_SIZES.find(isTogether) ?? 1;
    this.slack = this.apart(this.group, 1, furthest);
    this.fatter = fatterTopsOf(layers[0], blocks);
    const cellsApart = (camera.sides[1] - camera.sides[0]) * distance;
    this.board = cellsApart < SPOT * size * MOST_CELLS_PER_SPOT ? nextBoard() : null;
  }

  /* How far the outermost look of a group gets from the one in the middle, along one of the three directions. */
  private apart(cells: number, way: 0 | 1 | 2, distance: number): number {
    const { sides, slopes } = this.camera;
    const columnApart = sides[1] - sides[0];
    const rowApart = Math.max(slopes[0] - slopes[1], slopes[ROWS - 2] - slopes[ROWS - 1]);
    const perCell = Math.abs(this.right[way]) * columnApart + Math.abs(this.upwards[way]) * rowApart;
    return (perCell * distance * cells) / 2;
  }

  draw() {
    const { area, board } = this;
    if (!area) return;
    Object.assign(ray, { across: this.across + this.album.size.halfWide, towards: this.towards, up: this.up });
    const groups = this.groupsWithSomebody(area);
    for (const group of groups) this.drawGroup(group, area, 0);
    if (board === null) return;
    for (const group of groups) this.drawGroup(group, area, 1);
  }

  private groupsWithSomebody(area: Rectangle): Group[] {
    const { group } = this;
    const groups: Group[] = [];
    for (let left = area.left; left <= area.right; left += group) {
      for (let top = area.top; top <= area.bottom; top += group) {
        const starts = group === 1 ? 0 : this.startOf(left, top);
        if (starts !== Infinity) groups.push({ left, top, starts });
      }
    }
    return groups;
  }

  /* Where the looks of a group have to start. */
  private startOf(column: number, row: number): number {
    const { sides, slopes } = this.camera;
    const lastColumn = Math.min(COLUMNS - 1, column + this.group - 1);
    const lastRow = Math.min(ROWS - 1, row + this.group - 1);
    this.aim((sides[column] + sides[lastColumn]) / 2, (slopes[row] + slopes[lastRow]) / 2);
    if (ray.perTowards > TOO_FLAT * 2) return 0;
    ray.pace = STEP * this.size;
    findSpan(this.across, this.up, this.extent, BLOCK_SIZE);
    return goAhead(this.album.size, this.fatter, span.begins, span.leaves, this.slack);
  }

  /* color: 0 for the black squares of the chessboard, and 1 for the white ones. Without one all of them are black. */
  private drawGroup({ left, top, starts }: Group, area: Rectangle, color: 0 | 1) {
    const { board, screen } = this;
    const right = Math.min(area.right, left + this.group - 1);
    const bottom = Math.min(area.bottom, top + this.group - 1);
    for (let column = left; column <= right; column++) {
      for (let row = top; row <= bottom; row++) {
        if (board !== null && ((column + row) & 1) !== color) continue;
        if (color === 0 || !guessCell(screen, board!, column, row)) this.drawCell(column, row, starts);
      }
    }
  }

  private drawCell(column: number, row: number, starts: number) {
    const { screen, camera, album, board } = this;
    const cell = row * COLUMNS + column;
    const sideways = camera.sides[column];
    this.aim(sideways, camera.slopes[row]);
    if (ray.perTowards > TOO_FLAT) return;
    ray.pace = (STEP * this.size) / lengthOf(1, sideways);
    findSpan(this.across, this.up, this.extent, 0);
    if (!meets(album, Math.max(starts, span.begins), Math.min(span.leaves, screen.depths[cell]))) return;
    const { layer, at, distance } = found;
    paint(screen, cell, album.layers[layer], at, distance, this.paints, this.light);
    if (board !== null) drawnOn[cell] = board;
  }

  /* Per tile of depth in the level. */
  private aim(sideways: number, slope: number) {
    const { ahead, right, upwards } = this;
    ray.perAcross = ahead[0] + right[0] * sideways + upwards[0] * slope;
    ray.perTowards = ahead[1] + right[1] * sideways + upwards[1] * slope;
    ray.perUp = ahead[2] + right[2] * sideways + upwards[2] * slope;
  }
}

/* Some cells next to each other, and how far away somebody is at least. */
interface Group {
  left: number;
  top: number;
  starts: number;
}

const lengthOf = (x: number, y: number): number => Math.sqrt(x * x + y * y);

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
  at: number,
  distance: number,
  paints: Paint[],
  light: ModelLight,
) {
  const { red, green, blue, glow } = paints[dyes[at]];
  const own: Color = [colors[at * 3] * red, colors[at * 3 + 1] * green, colors[at * 3 + 2] * blue];
  const brightness = Math.max(glow, light.at(cell, distance));
  const shown = light.finish(own, brightness, distance, glow > 0);
  screen.fill(cell, Math.min(255, shown[0]), Math.min(255, shown[1]), Math.min(255, shown[2]));
  screen.depths[cell] = distance;
}
