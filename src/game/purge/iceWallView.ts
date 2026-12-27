/* Draws the ICE. Every look that runs into it is bent by the surface, goes on through the ice, and gets cloudier with
   every step until it meets somebody. Whatever sticks out of the ice after it has melted a bit is drawn as well.

   Up close this happens for every cell of the screen, so nothing in here makes new lists or objects for a look. */

import { columnAtSide, rowAtHeight, type Camera } from "./camera";
import { MOUTH_AT } from "./frozenPeople";
import { BIG, HalfPicture, type ScreenArea } from "./halfPicture";
import { grainAt, iceGrain } from "./iceGrain";
import { HALF, iceMapsOf, NOBODY, spotIn, type IceMaps, type IcePicture, type IceSide } from "./iceMaps";
import { iceShape, type IcePiece, type IceShape } from "./iceShape";
import type { ModelLight, ModelPlace } from "./modelView";
import { COLUMNS, ROWS, type Color, type Screen } from "./screen";

export interface IcePose {
  /* 1 is as thick as it gets. */
  thickness: number;
  hasPlayerInside: boolean;
  /* 0 is dead. */
  awake: number;
  time: number;
  /* A piece of it that lies on its back. */
  piece?: IcePiece;
}

const NEAREST = 0.1;
/* The box around it. */
const WIDEST = 1.05;
const FRONT = 0.34;
const BACK = -1.12;
const HIGHEST = 1.62;

const MURK: Color = [56, 74, 84];
const ABYSS: Color = [7, 11, 15];
const RIME: Color = [172, 184, 190];
const CRACK: Color = [186, 204, 212];
const BREATH: Color = [138, 150, 156];
const MIRROR: Color = [20, 28, 34];
const LAMP: Color = [210, 30, 16];
const WHITE_OF_EYE: Color = [168, 160, 150];
const IRIS: Color = [92, 106, 112];
const PUPIL: Color = [6, 7, 8];

/* How much slower light is in ice. */
const BENDS = 1 / 1.31;
const INNER_STEP = 0.017;
/* Every step is a bit longer than the one before. Nobody can see that far anyway. */
const LONGER = 1.055;
const INNER_STEPS = 24;
const MOST_STEPS = 34;
/* Nobody comes out further than this. */
const BODY_COMES_TO = 0.27;
/* Two sheets of cracks hang in the ice, this many steps deep. */
const CRACKS_AT = [2, 8];
/* Further inside than this, a look has come in through a side. */
const THROUGH_A_SIDE = 0.02;
/* How bumpy the sides are, and how much cloudier than the front. */
const SIDE_BUMP = 0.03;
const SIDE_BUMPS = 3.4;
const SIDE_DEPTH = 0.13;
const SIDES_FROM = 0.12;
const SIDE_CLOUDS = 1.15;
/* Where the one at the back stands. */
const BACK_BODIES_FROM = -0.6;
/* The lamp that is still on in there. */
const LAMP_AT = { x: 0.27, y: -0.12, z: 0.99 };

type Axis = readonly [x: number, y: number, z: number];

const halfPicture = new HalfPicture();

class IceDrawing {
  private readonly shape: IceShape;
  private readonly maps: IceMaps;
  private readonly clouds = iceGrain().clouds;
  private readonly cracks = iceGrain().cracks;
  private readonly bumps = iceGrain().bumps;
  private readonly axes: [Axis, Axis, Axis];
  /* The camera, in the space of the ice. */
  private readonly originX: number;
  private readonly originY: number;
  private readonly originZ: number;
  private readonly at: Axis;
  private readonly from: number;
  private readonly to: number;

  /* The look that is being drawn, one tile long. */
  private lookX = 0;
  private lookY = 0;
  private lookZ = 0;
  /* Where it came to the surface, and which way that looks. */
  private x = 0;
  private y = 0;
  private z = 0;
  private normalX = 0;
  private normalY = 0;
  private normalZ = 0;
  /* What it sees. */
  private red = 0;
  private green = 0;
  private blue = 0;
  private lamp = 0;
  private cloud = 0;
  private isSide = false;
  /* The side it came in through, and the picture of that side. */
  private side: IceSide = "front";
  private picture: IcePicture;
  private distance = 0;

  constructor(
    private readonly camera: Camera,
    private readonly pose: IcePose,
    place: ModelPlace,
    private readonly light: ModelLight,
  ) {
    const { piece } = pose;
    this.shape = iceShape(pose.thickness, piece);
    this.maps = iceMapsOf(pose.hasPlayerInside);
    this.picture = this.maps.front;
    this.from = piece ? piece.from : -HALF;
    this.to = piece ? piece.to : HALF;
    this.axes = axesOf(place.angle, piece !== undefined);
    this.at = [place.x, place.y, place.z + (piece ? LIES_AT + (piece.high / 2) * Math.sin(LEANS) : 0)];
    const offset: Axis = [camera.x - this.at[0], camera.y - this.at[1], camera.z - this.at[2]];
    this.originX = dot(offset, this.axes[0]) + (piece ? (piece.from + piece.to) / 2 : 0);
    this.originY = dot(offset, this.axes[1]);
    this.originZ = dot(offset, this.axes[2]) + (piece ? piece.high / 2 : 0);
  }

  /* Up close only every other cell is worked out, like the black squares of a chessboard. */
  draw(screen: Screen) {
    const area = this.areaOnScreen();
    const isBig = (area.right - area.left) * (area.bottom - area.top) > BIG;
    if (!isBig) {
      this.drawCells(screen, area, null);
      return;
    }
    const { camera, at, axes } = this;
    const middle = Math.floor(ROWS / 2) * COLUMNS + Math.floor(COLUMNS / 2);
    /* A lamp that goes on or off counts as well: in the beam of the flashlight, and beside it. */
    const brightness = [this.light.at(middle, 1) / 50, this.light.at(0, 1) / 50];
    const eyes = [camera.x, camera.y, camera.z, camera.tilt, camera.directionX, camera.directionY];
    const view = [...eyes, ...at, ...axes[1], ...brightness];
    halfPicture.start(view);
    this.drawCells(screen, area, halfPicture.odd);
    halfPicture.fillIn(screen, area);
  }

  /* odd: which cells of the chessboard. Null for all of them. In every column these are either the even rows or the odd
     ones, so half of the columns can be guessed from the other half. */
  private drawCells(screen: Screen, area: ScreenArea, odd: number | null) {
    for (let column = area.left; column <= area.right; column++) {
      if (odd === null || (column & 1) === odd) this.drawColumn(screen, area, column, odd, false);
    }
    if (odd === null) return;
    for (let column = area.left; column <= area.right; column++) {
      const isInside = column > area.left && column < area.right;
      if ((column & 1) !== odd) this.drawColumn(screen, area, column, odd, isInside);
    }
  }

  private drawColumn(screen: Screen, area: ScreenArea, column: number, odd: number | null, canGuess: boolean) {
    const { camera, axes } = this;
    const { top, bottom } = area;
    const side = camera.sides[column];
    const aheadX = camera.directionX + camera.rightX * side;
    const aheadY = camera.directionY + camera.rightY * side;
    const startX = aheadX * axes[0][0] + aheadY * axes[0][1];
    const startY = aheadX * axes[1][0] + aheadY * axes[1][1];
    const startZ = aheadX * axes[2][0] + aheadY * axes[2][1];
    const first = odd === null || ((top + column) & 1) === odd ? top : top + 1;
    for (let row = first; row <= bottom; row += odd === null ? 1 : 2) {
      if (canGuess && row > top && row < bottom && halfPicture.guess(screen, row * COLUMNS + column)) continue;
      const slope = camera.slopes[row];
      const lookX = startX + slope * axes[0][2];
      const lookY = startY + slope * axes[1][2];
      const lookZ = startZ + slope * axes[2][2];
      const length = Math.sqrt(lookX * lookX + lookY * lookY + lookZ * lookZ);
      this.lookX = lookX / length;
      this.lookY = lookY / length;
      this.lookZ = lookZ / length;
      this.drawLook(screen, row * COLUMNS + column, length);
    }
  }

  /* length: how far this look goes for every tile of depth. */
  private drawLook(screen: Screen, cell: number, length: number) {
    const { light } = this;
    const reached = this.reachSurface(screen.depths[cell] * length);
    if (reached === 0) return;
    const distance = Math.abs(reached) / length;
    const brightness = light.at(cell, distance);
    this.distance = distance;
    this.lamp = 0;
    let shine = 0;
    if (reached < 0) this.showBody(this.spotAt(acrossSide(this.side, this.x, this.y), this.z), 0.95);
    else shine = this.showIce();

    const pulse = 0.35 + 0.3 * Math.sin(this.pose.time * 1.3);
    const glow = light.areLampsOut ? 0 : (this.lamp * pulse) / Math.max(0.3, brightness * 2.4);
    const color: Color = [
      this.red + shine * 206 + glow * LAMP[0],
      this.green + shine * 216 + glow * LAMP[1],
      this.blue + shine * 222 + glow * LAMP[2],
    ];
    const [red, green, blue] = light.finish(color, brightness, distance, false);
    screen.fill(cell, Math.min(255, red), Math.min(255, green), Math.min(255, blue));
    screen.depths[cell] = distance;
    halfPicture.remember(screen, cell);
  }

  /* ---------- the outside ---------- */

  /* How far away it is. Less than 0 if somebody sticks out of the ice there, and 0 if there is nothing. */
  private reachSurface(furthest: number): number {
    const { originX, originY, originZ, lookX, lookY, lookZ } = this;
    let from = NEAREST;
    let to = furthest;
    const overX = 1 / (lookX || 1e-9);
    const overY = 1 / (lookY || 1e-9);
    const overZ = 1 / (lookZ || 1e-9);
    const throughX = (-WIDEST * Math.sign(overX) - originX) * overX;
    const throughY = ((overY > 0 ? BACK : FRONT) - originY) * overY;
    const throughZ = ((overZ > 0 ? 0 : HIGHEST) - originZ) * overZ;
    from = Math.max(from, throughX, throughY, throughZ);
    to = Math.min(to, throughX + 2 * WIDEST * Math.abs(overX), throughY + (FRONT - BACK) * Math.abs(overY));
    to = Math.min(to, throughZ + HIGHEST * Math.abs(overZ));

    const { shape } = this;
    const { behind } = shape;
    let distance = from;
    for (let step = 0; step < MOST_STEPS && distance < to; step++) {
      const x = originX + lookX * distance;
      const y = originY + lookY * distance;
      const z = originZ + lookZ * distance;
      const half = shape.halfAt(x + this.sideBump(x, y, z), z);
      const [toFront, toBack] = [y - Math.max(half, 0), -Math.max(half, 0) - behind - y];
      const outside = Math.max(half > 0 ? -1 : -half, toFront, toBack);
      const isBody = this.isBodyOutside(x, y, z);
      if (isBody || (half > 0 && outside < 0.003)) {
        this.x = x;
        this.y = y;
        this.z = z;
        this.isSide = outside < -THROUGH_A_SIDE;
        return isBody ? -distance : distance;
      }
      distance += Math.max(0.007, Math.min(0.1, outside * 0.85));
    }
    return 0;
  }

  /* The ice has melted away around them, at the front or at the back. */
  private isBodyOutside(x: number, y: number, z: number): boolean {
    if (this.pose.piece ? y < 0 : y > BODY_COMES_TO || (y < 0 && y > BACK_BODIES_FROM)) return false;
    this.turnTo(y > 0 ? "front" : "back");
    return this.isSomebodyAt(this.spotAt(acrossSide(this.side, x, y), z), Math.abs(y), 0.007);
  }

  private turnTo(side: IceSide) {
    this.side = side;
    this.picture = this.maps[side];
  }

  /* Its outline is a line, but its sides aren't flat. How far they are moved here. */
  private sideBump(x: number, y: number, z: number): number {
    if (y > SIDES_FROM || Math.abs(x) < 0.5 || this.pose.piece) return 0;
    const height = grainAt(this.bumps, y * 0.9, z) - 0.5;
    return Math.sign(x) * height * SIDE_DEPTH * Math.min(1, (SIDES_FROM - y) * 5);
  }

  private findNormal() {
    const { x, y, z, shape } = this;
    if (this.isSide) {
      this.findSideNormal();
      return;
    }
    /* From far away the small bumps disappear. Otherwise it would flicker. */
    const far = 0.012 + this.distance * 0.011;
    const slopeX = (shape.halfAt(x + far, z) - shape.halfAt(x - far, z)) / (far * 2);
    const slopeZ = (shape.halfAt(x, z + far) - shape.halfAt(x, z - far)) / (far * 2);
    const length = Math.sqrt(slopeX * slopeX + slopeZ * slopeZ + 1);
    this.normalX = -slopeX / length;
    this.normalY = (y < -shape.behind / 2 ? -1 : 1) / length;
    this.normalZ = -slopeZ / length;
  }

  /* Away from its middle, or up, with bumps of its own. */
  private findSideNormal() {
    const { x, y, z, shape, bumps } = this;
    const far = 0.05;
    const outX = shape.halfAt(x - far, z) - shape.halfAt(x + far, z);
    const outZ = shape.halfAt(x, z - far) - shape.halfAt(x, z + far);
    const out = Math.sqrt(outX * outX + outZ * outZ) || 1;
    const here = grainAt(bumps, y * 0.9, z);
    const alongY = (grainAt(bumps, y * 0.9 + SIDE_BUMP, z) - here) * SIDE_BUMPS;
    const alongZ = (grainAt(bumps, y * 0.9, z + SIDE_BUMP) - here) * SIDE_BUMPS;
    const normalX = outX / out;
    const normalZ = outZ / out - alongZ;
    const length = Math.sqrt(normalX * normalX + alongY * alongY + normalZ * normalZ) || 1;
    this.normalX = normalX / length;
    this.normalY = -alongY / length;
    this.normalZ = normalZ / length;
  }

  /* Returns how much it glitters. */
  private showIce(): number {
    this.findNormal();
    const { x, z, normalX, normalY, normalZ } = this;
    const towards = Math.max(0, -(this.lookX * normalX + this.lookY * normalY + this.lookZ * normalZ));
    if (!this.isSide) this.turnTo(normalY > 0 ? "front" : "back");
    else if (Math.abs(normalX) > Math.abs(normalZ)) this.turnTo(normalX > 0 ? "right" : "left");
    else this.turnTo("front");
    this.lookThrough(towards);
    const breath = this.breathAt(x, z);
    if (breath > 0) this.mix(BREATH, 1, breath);
    const { cloud } = this;
    /* A bit further in, there is only the snow on top of it. */
    const rime = this.shape.rimeAt(this.isSide ? x - Math.sign(x) * 0.16 : x, z);
    const lit = (0.42 + towards * 0.36 + Math.max(0, normalZ) * 0.3) * (0.66 + cloud * 0.45);
    if (rime > 0) this.mix(RIME, lit, rime);
    /* Seen from the side it's a mirror of a dark room. */
    const aside = 1 - towards;
    const mirror = this.pose.piece ? 0.2 : 0.65;
    this.mix(MIRROR, 1, aside * aside * aside * mirror * (1 - rime));
    const second = towards * towards;
    const eighth = second * second * second * second;
    const glitter = eighth * eighth * eighth * eighth;
    const isFar = Math.min(1, Math.max(0, (this.distance - 1.6) / 2.4));
    const sparkle = glitter * glitter * glitter;
    return (sparkle * sparkle * 0.26 * (1 - isFar * 0.8) + glitter * 0.03) * (1 - rime);
  }

  /* ---------- the inside ---------- */

  private lookThrough(towards: number) {
    const { x, y, z, pose, picture, side } = this;
    const bent = BENDS * towards - Math.sqrt(Math.max(0, 1 - BENDS * BENDS * (1 - towards * towards)));
    const goX = this.lookX * BENDS + this.normalX * bent;
    const goY = this.lookY * BENDS + this.normalY * bent;
    const goZ = this.lookZ * BENDS + this.normalZ * bent;
    /* The same in the picture of this side. */
    const across = acrossSide(side, x, y);
    const nearness = nearnessToSide(side, x, y);
    const goAcross = acrossSide(side, goX, goY);
    const goNearer = nearnessToSide(side, goX, goY);
    let depth = 0;
    let crack = 0;
    let body = -1;
    /* The thinner it is, the more of them there are. */
    const crackShows = 0.88 - (1 - pose.thickness) * 0.34;
    /* How fast it goes sideways. Straight ahead nobody else can come in between. */
    const aside = Math.max(0.02, Math.sqrt(goAcross * goAcross + goZ * goZ));
    let clearUntil = 0;
    let stride = INNER_STEP;
    for (let step = 1; step <= INNER_STEPS; step++) {
      depth += stride;
      stride *= LONGER;
      const placeAcross = across + goAcross * depth;
      const placeZ = z + goZ * depth;
      if (placeZ < 0) break;
      if (step === CRACKS_AT[0] || step === CRACKS_AT[1]) {
        const isFirst = step === CRACKS_AT[0];
        const line = grainAt(this.cracks, isFirst ? placeAcross : -placeAcross, placeZ);
        const shows = Math.max(0, (line - crackShows) / (1 - crackShows)) * (isFirst ? 0.6 : 0.4);
        crack = Math.max(crack, shows);
      }
      if (depth < clearUntil) continue;
      const spot = this.spotAt(placeAcross, placeZ);
      if (spot < 0) continue;
      clearUntil = depth + picture.away[spot] / aside;
      const placeNearness = nearness + goNearer * depth;
      if (!this.isSomebodyAt(spot, placeNearness, Math.max(0, -goNearer * stride))) continue;
      body = spot;
      /* A bit back again, to where it really is. */
      const over = (picture.front[spot] - placeNearness) / Math.max(0.2, Math.abs(goNearer));
      depth -= Math.min(stride, Math.max(0, over));
      break;
    }

    const further = grainAt(this.clouds, across + goAcross * 0.12, z + goZ * 0.12);
    const cloud = (grainAt(this.clouds, across, z) + further) / 2;
    this.cloud = cloud;
    const thickness = (1.7 + cloud * 6) * (0.4 + pose.thickness * 0.6) * (side === "front" ? 1 : SIDE_CLOUDS);
    const clear = Math.exp(-depth * thickness);
    if (body >= 0) this.showBody(body, 1);
    else {
      this.red = ABYSS[0];
      this.green = ABYSS[1];
      this.blue = ABYSS[2];
    }
    /* It has frozen from the bottom to the top, one winter after the other. */
    const tilt = grainAt(this.bumps, across * 0.4, 0.8) * 0.16;
    const layer = (grainAt(this.clouds, 0.31, z * 0.95 + tilt) - 0.5) * (side === "front" ? 0.12 : 0.34);
    const murk = 0.5 + cloud * 0.72 + layer;
    /* Red gets lost first. */
    this.red = MURK[0] * murk + (this.red - MURK[0] * murk) * clear * Math.sqrt(clear);
    this.green = MURK[1] * murk + (this.green - MURK[1] * murk) * clear;
    this.blue = MURK[2] * murk + (this.blue - MURK[2] * murk) * clear;
    if (crack > 0) this.mix(CRACK, 1, crack);
    this.lamp = this.lampAlong(goX, goY, goZ, body >= 0 ? depth : Infinity);
  }

  /* Whatever it was before, a part of it still has power. How close this look comes to that. */
  private lampAlong(goX: number, goY: number, goZ: number, until: number): number {
    const toX = LAMP_AT.x - this.x;
    const toY = LAMP_AT.y - this.y;
    const toZ = LAMP_AT.z - this.z;
    const along = toX * goX + toY * goY + toZ * goZ;
    if (along < 0) return 0;
    const away = (toX * toX + toY * toY + toZ * toZ - along * along) / 0.014;
    return away > 6 ? 0 : Math.exp(-away - along * 0.9) * (along > until ? 0.3 : 0.9);
  }

  /* The number of the spot in the picture of this side, or -1. */
  private spotAt(across: number, z: number): number {
    if (this.side === "front" && (across < this.from || across > this.to)) return -1;
    return spotIn(this.picture, across, z);
  }

  /* nearness: how close to this side. moved: how far a look has come since the last time. Hands and paper are very
     thin. */
  private isSomebodyAt(spot: number, nearness: number, moved: number): boolean {
    if (spot < 0) return false;
    const front = this.picture.front[spot];
    return front !== NOBODY && nearness <= front && nearness + moved > front - this.picture.thick[spot];
  }

  private showBody(spot: number, share: number) {
    const { colors, eyes } = this.picture;
    this.red = colors[spot * 3] * share;
    this.green = colors[spot * 3 + 1] * share;
    this.blue = colors[spot * 3 + 2] * share;
    const eye = this.pose.awake > 0 ? eyes.get(spot) : undefined;
    if (eye) this.lookBack(eye.across, eye.up);
  }

  /* The eye behind the lid. It looks straight ahead: that's where the player is. */
  private lookBack(across: number, up: number) {
    const opening = 0.66 * this.pose.awake * Math.sqrt(Math.max(0, 1 - across * across));
    if (Math.abs(up - 0.06) > opening) return;
    const fromMiddle = Math.sqrt(across * across + (up - 0.08) * (up - 0.08));
    const isIris = fromMiddle < 0.54;
    const color = isIris ? IRIS : WHITE_OF_EYE;
    this.mix(fromMiddle < 0.25 ? PUPIL : color, isIris ? 1 : 1 - Math.abs(across) * 0.35, 1);
  }

  /* From the inside, right in front of a mouth. */
  private breathAt(x: number, z: number): number {
    const { awake, time } = this.pose;
    if (awake <= 0) return 0;
    const [aside, above] = [(x - MOUTH_AT.x) / 0.085, (z - MOUTH_AT.z) / 0.06];
    const away = aside * aside + above * above;
    if (away >= 1) return 0;
    const breath = Math.max(0, Math.sin(time * 1.9)) * awake;
    return (1 - Math.sqrt(away)) * breath * 0.85;
  }

  private mix(color: Color, brightness: number, share: number) {
    this.red += (color[0] * brightness - this.red) * share;
    this.green += (color[1] * brightness - this.green) * share;
    this.blue += (color[2] * brightness - this.blue) * share;
  }

  /* ---------- where it is on the screen ---------- */

  private areaOnScreen(): ScreenArea {
    const { camera, at, axes, pose } = this;
    const { piece } = pose;
    const wide = piece ? (piece.to - piece.from) / 2 + 0.1 : WIDEST;
    const [low, high] = piece ? [-piece.high / 2 - 0.1, piece.high / 2 + 0.1] : [0, HIGHEST];
    const area = { left: COLUMNS, right: -1, top: ROWS, bottom: -1 };
    for (let corner = 0; corner < 8; corner++) {
      const x = corner & 1 ? wide : -wide;
      const y = corner & 2 ? FRONT : piece ? -FRONT : BACK;
      const z = corner & 4 ? high : low;
      const offsetX = at[0] + axes[0][0] * x + axes[1][0] * y + axes[2][0] * z - camera.x;
      const offsetY = at[1] + axes[0][1] * x + axes[1][1] * y + axes[2][1] * z - camera.y;
      const height = at[2] + axes[0][2] * x + axes[1][2] * y + axes[2][2] * z;
      const depth = offsetX * camera.directionX + offsetY * camera.directionY;
      /* Somebody stands right next to it. */
      if (depth < 0.15) return { left: 0, right: COLUMNS - 1, top: 0, bottom: ROWS - 1 };
      const column = columnAtSide(camera, offsetX * camera.rightX + offsetY * camera.rightY, depth);
      const row = rowAtHeight(camera, height, depth);
      area.left = Math.min(area.left, Math.max(0, Math.floor(column)));
      area.right = Math.max(area.right, Math.min(COLUMNS - 1, Math.ceil(column)));
      area.top = Math.min(area.top, Math.max(0, Math.floor(row)));
      area.bottom = Math.max(area.bottom, Math.min(ROWS - 1, Math.ceil(row)));
    }
    return area;
  }
}

/* A piece on the floor, in radians. */
const LEANS = 0.44;
const LIES_AT = 0.08;

/* In the picture of a side: how far to the right something is, and how close to the viewer. See iceMaps.ts. */
function acrossSide(side: IceSide, x: number, y: number): number {
  if (side === "front") return x;
  if (side === "back") return -x;
  return side === "right" ? -y : y;
}

function nearnessToSide(side: IceSide, x: number, y: number): number {
  if (side === "front") return y;
  if (side === "back") return -y;
  return side === "right" ? x : -x;
}

/* The three directions of the ice, in the level: across, out of its front, and up. */
function axesOf(angle: number, isLying: boolean): [Axis, Axis, Axis] {
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const across: Axis = [sin, -cos, 0];
  const ahead: Axis = [cos, sin, 0];
  if (!isLying) return [across, ahead, [0, 0, 1]];
  /* With the head end a bit higher, so that whoever stands at the feet can look in. */
  const [low, high] = [Math.cos(LEANS), Math.sin(LEANS)];
  return [across, [cos * high, sin * high, low], [-cos * low, -sin * low, high]];
}

const dot = (a: Axis, b: Axis): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function drawIceWall(screen: Screen, camera: Camera, pose: IcePose, place: ModelPlace, light: ModelLight) {
  new IceDrawing(camera, pose, place, light).draw(screen);
}
