/* Draws the snow: hills made of flat triangles, fog, falling snow, and the moon.

   Like indoors, every column of the screen follows a ray from close by to far away. Each triangle
   fills the rows between the hill in front of it and its own far edge. What's left is sky. */

import { columnDirection, heightAtRow, project, rowAtHeight, type Camera } from "./camera";
import { paintBoilerHouse, paintChimney } from "./boilerHouse";
import { normalizeAngle } from "./geometry";
import { lookThrough } from "./frontDoor";
import { estateOf, faceOf, openEntrance, paintHouseFront, paintOpenEntrance } from "./houseFront";
import { iceColor } from "./iceView";
import { isInside, isSolid, tileIndex } from "./level";
import { isPipeWarm } from "./pipes";
import { drawPipes } from "./pipeView";
import { COLUMNS, ROWS, type Color } from "./screen";
import type { Game } from "./types";
import { hazeOf, moonOpening, paletteOf, type SnowPalette } from "./snowPalette";
import { sightDistance } from "./snowSight";
import { hasFallingFold, triangleAt, type Triangle } from "./terrain";
import { lightOfTile } from "./torch";
import { paintFarHouse, paintKiosk, roadColor } from "./streetView";
import { hashTile, paintConcrete, SNOW } from "./walls";
import { whiteoutOf } from "./whiteout";
import { acrossTile, paintWallAt, type Ray, type WorldView } from "./world";
import { PANELKI, SNOW_FLOOR } from "./specialConfig";

const MAX_TILES = 80;
const SKY_DEPTH = 1e6;
const HEATER_LIGHT: Color = [255, 176, 104];

export interface SnowView extends WorldView {
  /* Places somebody has stepped on, by footprintKey(). */
  footprints: ReadonlySet<number>;
}

/* ---------- fog ---------- */

/* From 0, no fog, to 1, nothing but fog. */
export function fogAt(distance: number, game: Game): number {
  const share = distance / sightDistance(game);
  return share >= 1 ? 1 : share * share;
}

export function mixWithFog(color: Color, brightness: number, fog: number, air: Color): Color {
  return [
    color[0] * brightness * (1 - fog) + air[0] * fog,
    color[1] * brightness * (1 - fog) + air[1] * fog,
    color[2] * brightness * (1 - fog) + air[2] * fog,
  ];
}

/* ---------- the ground ---------- */

export function drawSnowfield(view: SnowView) {
  for (let column = 0; column < COLUMNS; column++) {
    if (view.glass?.[column] === Infinity) continue;
    const horizonRow = drawGroundColumn(view, column);
    drawSkyColumn(view, column, horizonRow);
  }
  drawPipes(view);
  drawFallingSnow(view);
}

/* The glass isn't exactly on the edge of a tile. */
const IN_THE_WALL = 0.02;

/* Returns the first row that is ground. Everything above it is sky. */
function drawGroundColumn(view: SnowView, column: number): number {
  const { camera, game } = view;
  const { level } = game;
  const { x: directionX, y: directionY } = columnDirection(camera, column);
  const stepX = directionX < 0 ? -1 : 1;
  const stepY = directionY < 0 ? -1 : 1;
  const distancePerTileX = Math.abs(1 / (directionX || 1e-9));
  const distancePerTileY = Math.abs(1 / (directionY || 1e-9));
  const ray: Ray = {
    directionX,
    directionY,
    tileX: Math.floor(camera.x),
    tileY: Math.floor(camera.y),
    distance: 0,
    isVerticalSide: false,
    lastTile: 0,
    roomLight: 0,
  };
  let nextX =
    (directionX < 0 ? camera.x - ray.tileX : ray.tileX + 1 - camera.x) * distancePerTileX;
  let nextY =
    (directionY < 0 ? camera.y - ray.tileY : ray.tileY + 1 - camera.y) * distancePerTileY;
  let bottom = view.glassRows ? view.glassRows.bottoms[column] + 1 : ROWS;
  const highest = view.glassRows?.tops[column] ?? 0;
  const maxDistance = sightDistance(game);
  const startsAt = view.glass?.[column] ?? 0;

  for (let count = 0; count < MAX_TILES && bottom > highest; count++) {
    if (!isInside(level, ray.tileX, ray.tileY) || ray.distance > maxDistance) break;
    const leaving = Math.min(nextX, nextY);
    const index = tileIndex(level, ray.tileX, ray.tileY);
    ray.roomLight = lightOfTile(game, index);
    const isBehindGlass = ray.distance >= startsAt - IN_THE_WALL;
    if (!isBehindGlass) {
      /* Still in the house. */
    } else if (isSolid(level, ray.tileX, ray.tileY)) {
      bottom = drawBlock(view, column, ray, level.floors[index], bottom);
    } else {
      const fold = distanceToFold(camera, ray);
      const isFolded = fold > ray.distance && fold < leaving;
      if (isFolded) bottom = drawTriangle(view, column, ray, ray.distance, fold, bottom);
      bottom = drawTriangle(view, column, ray, isFolded ? fold : ray.distance, leaving, bottom);
    }

    ray.distance = leaving;
    ray.isVerticalSide = nextY <= nextX;
    if (ray.isVerticalSide) {
      nextY += distancePerTileY;
      ray.tileY += stepY;
    } else {
      nextX += distancePerTileX;
      ray.tileX += stepX;
    }
  }
  return bottom;
}

/* Where the ray goes from one triangle of a tile to the other. */
function distanceToFold(camera: Camera, { directionX, directionY, tileX, tileY }: Ray): number {
  const insideX = camera.x - tileX;
  const insideY = camera.y - tileY;
  if (hasFallingFold(tileX, tileY)) {
    return (1 - insideX - insideY) / (directionX + directionY || 1e-9);
  }
  return (insideY - insideX) / (directionX - directionY || 1e-9);
}

/* How much of the light comes from the side, and how much from above. */
const HOUSE_LIGHT = 1.45;
const LIGHT_SIDE = 0.72;
const LIGHT_UP = 0.62;

/* Every triangle has one brightness, so its edges can be seen. */
function triangleBrightness({ slopeX, slopeY }: Triangle, { lightAngle }: SnowPalette): number {
  const length = Math.sqrt(slopeX * slopeX + slopeY * slopeY + 1);
  const towardsLight = -(slopeX * Math.cos(lightAngle) + slopeY * Math.sin(lightAngle));
  const facing = (towardsLight * LIGHT_SIDE + LIGHT_UP) / length;
  return BRIGHTNESS_BY_FACING[Math.max(0, Math.min(FACING_STEPS, (facing * FACING_STEPS) | 0))];
}

/* Powers are slow, and there are thousands of triangles in every picture. */
const FACING_STEPS = 1024;
const BRIGHTNESS_BY_FACING = Float32Array.from({ length: FACING_STEPS + 1 }, (_, step) => {
  return 0.34 + (step / FACING_STEPS) ** 1.3 * 1.15;
});

/* Fills the rows between the ground so far and the far edge of this triangle. */
function drawTriangle(
  view: SnowView,
  column: number,
  ray: Ray,
  from: number,
  to: number,
  bottom: number,
): number {
  const { camera, game, screen, light } = view;
  const near = Math.max(0.05, from);
  const far = Math.max(near + 0.001, to);
  const middle = (near + far) / 2;
  const triangle = triangleAt(game.level.terrain!, {
    x: camera.x + ray.directionX * middle,
    y: camera.y + ray.directionY * middle,
  });
  /* The height along the ray is base + rise * distance. */
  const rise = triangle.slopeX * ray.directionX + triangle.slopeY * ray.directionY;
  const base =
    triangle.start +
    (camera.x - ray.tileX) * triangle.slopeX +
    (camera.y - ray.tileY) * triangle.slopeY;
  const top = Math.max(0, Math.ceil(rowAtHeight(camera, base + rise * far, far) - 0.5));
  if (top >= bottom) return bottom;

  const palette = paletteOf(game);
  const { fog: air, shade } = palette;
  const brightness = triangleBrightness(triangle, palette);
  /* Only heaters are bright enough to colour the snow. */
  const warmth = Math.max(0, ray.roomLight - SNOW_FLOOR.moonlight);
  const snowColor = mixColor(SNOW, HEATER_LIGHT, Math.min(0.45, warmth * 1.4));
  const surface = game.level.surfaces[tileIndex(game.level, ray.tileX, ray.tileY)];
  const isSnow = surface !== "ice" && surface !== "road";
  const groundColor = (x: number, y: number) => {
    if (surface === "ice") return iceColor(x, y, game.snow?.iceCrack ?? 0, game.time);
    return surface === "road" ? roadColor(x, y) : snowColor;
  };
  for (let row = top; row < bottom; row++) {
    /* Where the line through this row meets the slope. */
    const exact = (base - camera.z) / (camera.slopes[row] - rise);
    const distance = Math.max(near, Math.min(far, exact));
    const cell = row * COLUMNS + column;
    const x = camera.x + ray.directionX * distance;
    const y = camera.y + ray.directionY * distance;
    const texture = distance < 9 && isSnow ? snowTexture(view, x, y, distance) : 1;
    const color = groundColor(x, y);
    /* Never brighter than white, or the shapes disappear. */
    const shine = Math.min(MAX_SHINE, light.at(cell, distance, ray.roomLight) * brightness);
    const lit = shine * texture;
    const fog = fogAt(distance, game);
    screen.fill(
      cell,
      (color[0] * lit + shade[0]) * (1 - fog) + air[0] * fog,
      (color[1] * lit + shade[1]) * (1 - fog) + air[1] * fog,
      (color[2] * lit + shade[2]) * (1 - fog) + air[2] * fog,
    );
    screen.depths[cell] = distance;
  }
  return top;
}

function mixColor(first: Color, second: Color, share: number): Color {
  return [
    first[0] + (second[0] - first[0]) * share,
    first[1] + (second[1] - first[1]) * share,
    first[2] + (second[2] - first[2]) * share,
  ];
}

const MAX_SHINE = 0.98;
const FOOTPRINT_SIZE = 12;

/* Footprints are made of squares of a twelfth of a tile. */
export function footprintKey(x: number, y: number): number {
  return Math.floor(y * FOOTPRINT_SIZE) * 4096 + Math.floor(x * FOOTPRINT_SIZE);
}

/* Footprints, and a bit of grain close to the player. */
function snowTexture(view: SnowView, x: number, y: number, distance: number): number {
  if (view.footprints.has(footprintKey(x, y))) return 0.66;
  if (distance > 5) return 1;
  const grain = hashTile(Math.floor(x * 16), Math.floor(y * 16)) % 100;
  if (grain === 0) return 1.35;
  return 0.96 + grain * 0.0008;
}

/* A rack or a wall that sticks out of the snow. There can be more hills behind it. */
function drawBlock(
  view: SnowView,
  column: number,
  ray: Ray,
  height: number,
  bottom: number,
): number {
  const { camera, game, screen, light } = view;
  if (ray.distance < 0.05) return bottom;
  const top = Math.max(0, Math.ceil(rowAtHeight(camera, height, ray.distance) - 0.5));
  const across = acrossTile(camera, ray);
  const side = ray.isVerticalSide ? 1 : 0;
  const fog = fogAt(ray.distance, game);
  const air = paletteOf(game).fog;
  const { tileX, tileY } = ray;
  const surface = game.level.surfaces[tileIndex(game.level, tileX, tileY)];
  const direction = { x: ray.directionX, y: ray.directionY };
  const face =
    surface === "house"
      ? faceOf(estateOf(game), { x: tileX, y: tileY }, direction, ray.isVerticalSide)
      : null;
  const isLitHouse = face !== null || surface === "kiosk";
  const openDoor = face?.isFront ? openEntrance(game, face) : null;
  const isKioskWindow = ray.isVerticalSide && ray.directionY > 0;
  const paintAt = (rowHeight: number, row: number) => {
    const belowTop = height - rowHeight;
    if (openDoor) {
      const doorway = { camera, row, distance: ray.distance, across, ...lookThrough(ray) };
      const paint = paintOpenEntrance(doorway, openDoor, height);
      if (paint) return paint;
    }
    if (face) return paintHouseFront(estateOf(game), face, across, belowTop, game.time);
    if (surface === "farHouse") return paintFarHouse(across, belowTop);
    if (surface === "kiosk") return paintKiosk(tileX, isKioskWindow, across, belowTop);
    if (surface === "concrete") return paintConcrete(across, belowTop, game.liftPowered);
    if (surface === "boiler") return paintBoilerHouse({ x: tileX, y: tileY }, across, belowTop, isPipeWarm(game));
    if (surface === "chimney") return paintChimney(across, belowTop);
    return paintWallAt(view, ray, side, across, rowHeight);
  };
  for (let row = top; row < bottom; row++) {
    const cell = row * COLUMNS + column;
    const rowHeight = heightAtRow(camera, row, ray.distance);
    const hasSnowOnTop = height - rowHeight < 0.12;
    const paint = paintAt(rowHeight, row);
    let lit = light.at(cell, ray.distance, ray.roomLight);
    if (paint.glows) lit = Math.max(lit, 0.6);
    screen.depths[cell] = ray.distance;
    if (hasSnowOnTop) {
      screen.draw(column, row, "█", mixWithFog(SNOW, 0.9 * lit, fog, air));
      continue;
    }
    const sideLight = ray.isVerticalSide ? 0.72 : 1;
    const brightness = paint.brightness * lit * (isLitHouse ? HOUSE_LIGHT : sideLight);
    /* Behind a full block there is no darker paper, or it would show around every snowflake. */
    const paper = paint.glyph === "█" ? 1 : 0.5;
    /* A light in a window can be seen from far away. */
    const fogInFront = isLitHouse && paint.glows ? fog * PANELKI.windowFog : fog;
    const color = mixWithFog(paint.color, brightness, fogInFront, air);
    screen.draw(column, row, paint.glyph, color, 1, paper);
  }
  return Math.min(bottom, top);
}

/* ---------- the sky ---------- */

const MOON: Color = [186, 192, 202];
const EYE_WHITE: Color = [232, 232, 236];
const IRIS: Color = [240, 116, 178];
const PUPIL: Color = [22, 10, 20];

function drawSkyColumn({ camera, game, screen, glassRows }: SnowView, column: number, horizonRow: number) {
  const { x: directionX, y: directionY } = columnDirection(camera, column);
  const length = Math.hypot(directionX, directionY);
  const angle = Math.atan2(directionY, directionX);
  const { fog: air, skyTop, moonAngle, sun } = paletteOf(game);
  const besideMoon = normalizeAngle(angle - moonAngle) / SNOW_FLOOR.moonSize;
  const besideSun = sun ? normalizeAngle(angle - sun.angle) : 0;
  const opening = moonOpening(game);
  const haze = hazeOf(game);
  const clearness = 1 - whiteoutOf(game);

  for (let row = glassRows?.tops[column] ?? 0; row < horizonRow; row++) {
    const elevation = camera.slopes[row] / length;
    const height = Math.max(0, Math.min(1, elevation / 0.9));
    const aboveMoon = (elevation - SNOW_FLOOR.moonHeight) / SNOW_FLOOR.moonSize;
    const fromMoon = Math.sqrt(besideMoon * besideMoon + aboveMoon * aboveMoon);
    const glow = Math.max(0, 1 - (fromMoon - 1) / 2.6) ** 2 * 0.35 * (1 - haze * 0.75) * clearness;
    const cell = row * COLUMNS + column;
    screen.depths[cell] = SKY_DEPTH;
    if (fromMoon < 1) {
      const [red, green, blue] = moonColor(besideMoon, aboveMoon, fromMoon, opening);
      const share = 1 - (1 - haze * 0.8) * clearness;
      screen.fill(
        cell,
        red + (air[0] - red) * share,
        green + (air[1] - green) * share,
        blue + (air[2] - blue) * share,
      );
      continue;
    }
    const clear = height * (1 - haze * 0.7) * clearness;
    const sky: Color = [
      air[0] + (skyTop[0] - air[0]) * clear,
      air[1] + (skyTop[1] - air[1]) * clear,
      air[2] + (skyTop[2] - air[2]) * clear,
    ];
    if (sun) {
      const fromSun = Math.hypot(besideSun, elevation - sun.height);
      const [red, green, blue] = mixColor(sky, sun.color, sunGlow(fromSun));
      screen.fill(cell, red, green, blue);
      continue;
    }
    screen.fill(
      cell,
      sky[0] + MOON[0] * glow,
      sky[1] + MOON[1] * glow,
      sky[2] + MOON[2] * glow,
    );
  }
}

const SUN_SIZE = 0.075;

/* 1 on the sun itself, and less and less around it. */
function sunGlow(distance: number): number {
  if (distance < SUN_SIZE) return 1;
  return Math.max(0, 1 - (distance - SUN_SIZE) / 0.7) ** 2 * 0.75;
}

/* beside and above run from -1 to 1. */
function moonColor(beside: number, above: number, fromCentre: number, opening: number): Color {
  const lid = opening * Math.sqrt(Math.max(0, 1 - beside * beside)) * 0.8;
  if (Math.abs(above) < lid) {
    if (fromCentre < 0.2) return PUPIL;
    if (fromCentre < 0.46) return IRIS;
    return EYE_WHITE;
  }
  const crater = hashTile(Math.floor(beside * 3 + 9), Math.floor(above * 3 + 9)) % 5;
  const shade = (crater === 0 ? 0.8 : 1) * (1 - fromCentre * 0.18);
  return [MOON[0] * shade, MOON[1] * shade, MOON[2] * shade];
}

/* ---------- falling snow ---------- */

const FLAKES = 2600;
const CALM_FLAKES = 220;
/* The flakes fill a box around the player, and come back in on the other side. */
const BOX = 13;
const BOX_HEIGHT = 7;
/* In a gust the flakes turn into lines, this many characters long at most. */
const LONGEST_STREAK = 5;

const wrap = (value: number, size: number) => value - Math.floor(value / size) * size;

function drawFallingSnow(view: SnowView) {
  const { camera, game, screen, isCalm } = view;
  if (!game.snow) return;
  const { time } = game;
  const { wind, shelter } = game.snow;
  const isStorm = game.special === "snow" || game.special === "panelki";
  const inStorm = Math.max(0.08 + wind.strength * 0.92, whiteoutOf(game));
  const share = isCalm || !isStorm ? CALM_FLAKES / FLAKES : inStorm;
  const count = Math.floor(FLAKES * share);
  /* How fast the snow crosses the screen from left to right. */
  const viewAngle = Math.atan2(camera.directionY, camera.directionX);
  const crossing = Math.sin(wind.angle - viewAngle) * wind.strength;
  const streak = isCalm ? 1 : 1 + Math.round(Math.abs(crossing) * LONGEST_STREAK);

  for (let index = 0; index < count; index++) {
    const seed = hashTile(index, 77);
    const swirl = Math.sin(time * 1.3 + index) * 0.3;
    const x = wrap((seed % 1000) / 77 + wind.driftX + swirl - camera.x, BOX) - BOX / 2;
    const y = wrap((seed >> 10) / 91 + wind.driftY - camera.y, BOX) - BOX / 2;
    const fall = 1.1 + (index % 5) * 0.12;
    const z = wrap((seed >> 6) / 53 - fall * time - camera.z, BOX_HEIGHT) - BOX_HEIGHT / 2;
    /* Out of the wind there is hardly any snow in the air right around the player. */
    if (shelter > 0.5 && Math.hypot(x, y) < 2.5 && !view.glass) continue;
    const { depth, column } = project(camera, { x: camera.x + x, y: camera.y + y });
    const nearest = view.glass?.[Math.floor(column)] ?? 0.4;
    if (depth < nearest) continue;
    const row = Math.floor(rowAtHeight(camera, camera.z + z, depth));
    const brightness = 1.05 - (depth / BOX) * 0.7;
    const color: Color = [SNOW[0] * brightness, SNOW[1] * brightness, SNOW[2] * brightness];
    const glyph = depth < 4.5 && streak < 3 ? "■" : "·";
    const length = depth < 6 ? streak : 1;
    for (let step = 0; step < length; step++) {
      const cellColumn = Math.floor(column) + step;
      if (cellColumn < 0 || row < 0 || cellColumn >= COLUMNS || row >= ROWS) break;
      if (depth > screen.depths[row * COLUMNS + cellColumn]) break;
      screen.drawOver(cellColumn, row, length > 2 ? "─" : glyph, color);
    }
  }
}
