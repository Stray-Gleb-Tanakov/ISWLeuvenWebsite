/* Draws what the player sees: the level, everything standing in it, and the weapon in their hand. */

import { createCamera, Light, project, rowAtHeight } from "./camera";
import { CAMERA, ROBOTS } from "./config";
import type { Effects, Particle } from "./effects";
import { angleDifference, angleTo, castRay, normalizeAngle } from "./geometry";
import { floorAt } from "./level";
import { robotCentre } from "./robotBody";
import { COLUMNS, packColor, ROWS, unpackColor, type Color, type Screen } from "./screen";
import { isArena } from "./spawn";
import {
  BLADE_SPRITE,
  BROKEN_CAMERA_SPRITE,
  CAMERA_SPRITE,
  ITEM_SPRITES,
  LIFT_OPEN_SPRITE,
  LIFT_SHUT_SPRITE,
  LOCKER_OPEN_SPRITE,
  LOCKER_SHUT_SPRITE,
  NEXUS_LYING_SPRITE,
  ROBOT_SPRITES,
  WRECK_ROWS,
} from "./sprites";
import type {
  Game,
  Point,
  Robot,
  RobotKind,
  SecurityCamera,
  Shot,
  ShotKind,
} from "./types";
import { drawWeapon } from "./weaponView";
import { roomLightAt } from "./torch";
import { drawWorld, findVentSides, findWatchedTiles, type WorldView } from "./world";

const NEAR_LIMIT = 0.25;
const FAR_LIMIT = 34;
/* Something standing right at a wall or a step still counts as in front of it. */
const DEPTH_TOLERANCE = 0.06;

/* Everything the drawing functions below need. */
interface View extends WorldView {
  effects: Effects;
}

export function drawScene(screen: Screen, game: Game, effects: Effects) {
  const camera = createCamera(game, effects);
  const light = new Light(effects);
  const watchedTiles = findWatchedTiles(game);
  const vents = findVentSides(game);
  const view: View = { game, effects, screen, camera, light, watchedTiles, vents };
  drawWorld(view);
  drawObjects(view);
  drawDashLines(view);
  drawWeapon(screen, game, effects);
  drawCrosshair(view);
  drawScreenTint(view);
}

/* True if nothing of the level is in front of something this far away. */
function isVisible(screen: Screen, column: number, row: number, depth: number): boolean {
  if (column < 0 || row < 0 || column >= COLUMNS || row >= ROWS) return false;
  return depth < screen.depths[row * COLUMNS + column] + DEPTH_TOLERANCE;
}

/* ---------- things in the room ---------- */

interface SpriteOptions {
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
}

interface SceneObject {
  depth: number;
  draw: () => void;
}

/* Draws the furthest objects first, so that closer ones end up in front. */
function drawObjects(view: View) {
  const { game, effects } = view;
  const objects: SceneObject[] = [];
  const addSprite = (position: Point, options: SpriteOptions) => {
    const { depth, column } = project(view.camera, position);
    if (depth < NEAR_LIMIT || depth > FAR_LIMIT) return;
    const roomLight = roomLightAt(game, position);
    objects.push({ depth, draw: () => drawSprite(view, column, depth, { ...options, roomLight }) });
  };

  const onFloor = ({ x, y }: Point) => floorAt(game.level, x, y);

  if (!isArena(game)) {
    const sprite = game.liftPowered ? LIFT_OPEN_SPRITE : LIFT_SHUT_SPRITE;
    const position = { x: game.exit.x + 0.5, y: game.exit.y + 0.5 };
    const bottom = onFloor(position);
    addSprite(position, { ...sprite, rows: sprite.frames[0], lamps: 0.9, bottom });
  }
  for (const camera of game.cameras) addSprite(camera, cameraSprite(game, camera));
  for (const locker of game.lockers) {
    const sprite = locker.open ? LOCKER_OPEN_SPRITE : LOCKER_SHUT_SPRITE;
    addSprite(locker, { ...sprite, rows: sprite.frames[0], bottom: onFloor(locker) });
  }
  for (const wreck of game.wrecks) {
    const { color, width } = ROBOT_SPRITES[wreck.kind];
    const size = { width: width * 0.8, height: 0.16 };
    addSprite(wreck, { rows: WRECK_ROWS, color, ...size, bottom: onFloor(wreck) });
  }
  for (const item of game.items) {
    const sprite = ITEM_SPRITES[item.kind];
    const bottom = onFloor(item) + 0.08 + Math.sin(game.time * 3 + item.id) * 0.04;
    const isFuse = item.kind === "fuse";
    const minLight = isFuse ? 0.5 : 0.18;
    addSprite(item, { ...sprite, rows: sprite.frames[0], bottom, minLight, lamps: 0.9 });
  }
  for (const robot of game.robots) {
    addSprite(robot, robotSprite(game, robot));
    if (robot.kind === "projector" && robot.windup > 0) addBeam(view, robot, objects);
  }
  if (game.blade) {
    const frame = Math.floor(game.time * 22) % BLADE_SPRITE.frames.length;
    const rows = BLADE_SPRITE.frames[frame];
    addSprite(game.blade, { ...BLADE_SPRITE, rows, bottom: game.blade.z - 0.2, minLight: 0.4 });
  }

  for (const shot of game.shots) {
    const { depth, column } = project(view.camera, shot);
    if (depth < NEAR_LIMIT) continue;
    objects.push({ depth, draw: () => drawShot(view, column, depth, shot) });
  }
  for (const particle of effects.particles) {
    const { depth, column } = project(view.camera, particle);
    if (depth < NEAR_LIMIT || depth > FAR_LIMIT) continue;
    objects.push({ depth, draw: () => drawParticle(view, column, depth, particle) });
  }

  objects.sort((first, second) => second.depth - first.depth);
  for (const object of objects) object.draw();
}

/* From the front when it looks at the player, otherwise from the side. */
function cameraSprite(game: Game, camera: SecurityCamera): SpriteOptions {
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

function robotSprite(game: Game, robot: Robot): SpriteOptions {
  const isLying = robot.action === "down" || robot.action === "sit";
  const sprite = isLying ? NEXUS_LYING_SPRITE : ROBOT_SPRITES[robot.kind];
  const isLow = robot.action === "crouch" || robot.action === "dazed";
  const hover = robot.kind === "drone" ? Math.sin(robot.age * 2.4) * 0.05 : 0;
  return {
    rows: sprite.frames[robotFrame(game, robot, sprite.frames.length)],
    color: robot.isOverclocked ? OVERCLOCKED_COLOR : sprite.color,
    width: sprite.width,
    height: isLow ? sprite.height * 0.72 : sprite.height,
    bottom: robot.z + hover,
    lamps: robotLamps(robot),
    lampsGlow: doLampsGlow(robot),
    isFlashing: robot.hurtTime > 0,
  };
}

const FRAMES_PER_SECOND: Partial<Record<RobotKind, number>> = {
  drone: 18,
  walker: 2.6,
  crawler: 11,
  firewall: 3.5,
};

/* Most robots are dark, except for the moment before they attack. */
function doLampsGlow(robot: Robot): boolean {
  return ROBOTS[robot.kind].glows || robot.windup > 0;
}

function robotFrame(game: Game, robot: Robot, frameCount: number): number {
  if (frameCount === 1) return 0;
  if (robot.kind === "nexus") {
    return ["ring", "spray", "charge"].includes(robot.action) ? 1 : 0;
  }
  if (robot.kind === "printer") return robot.shotsLeft % 2;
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
  if (robot.action === "down" || robot.action === "sit") return 0.3;
  if (robot.awareness === "asleep") return robot.kind === "vending" ? 0.6 : 0.05;
  if (robot.awareness === "patrol") return 0.3 + robot.suspicion * 0.4;
  const isAboutToAttack = robot.windup > 0 || robot.action === "crouch";
  return isAboutToAttack ? 1.5 : 0.9;
}

/* ---------- sprites ---------- */

interface Material {
  glyph: string;
  /* Null uses the sprite's own colour. */
  color: Color | null;
  brightness: number;
  isLamp: boolean;
}

const lamp = (color: Color): Material => ({ glyph: "■", color, brightness: 1, isLamp: true });
const surface = (glyph: string, brightness: number, color: Color | null = null): Material => ({
  glyph,
  color,
  brightness,
  isLamp: false,
});

/* The letters used in sprites.ts. */
const MATERIALS: Record<string, Material> = {
  "#": surface("▓", 0.85),
  "%": surface("█", 1.25),
  "@": surface("▒", 0.5),
  k: surface("█", 1, [30, 30, 34]),
  w: surface("█", 1.05, [206, 214, 222]),
  r: lamp([255, 58, 48]),
  a: lamp([255, 186, 66]),
  g: lamp([96, 240, 130]),
  c: lamp([90, 226, 240]),
  p: lamp([255, 130, 200]),
};
const FLASH: Color = [255, 210, 180];

function drawSprite(view: View, centre: number, depth: number, options: SpriteOptions) {
  const { screen, camera } = view;
  const { rows, color, bottom } = options;
  const width = (options.width / depth) * camera.columnsPerTile;
  const height = (options.height / depth) * camera.rowsPerTile;
  const left = centre - width / 2;
  const top = rowAtHeight(camera, bottom, depth) - height;

  const firstColumn = Math.max(0, Math.ceil(left - 0.5));
  const lastColumn = Math.min(COLUMNS - 1, Math.ceil(left + width - 0.5) - 1);
  const firstRow = Math.max(0, Math.ceil(top - 0.5));
  const lastRow = Math.min(ROWS - 1, Math.ceil(top + height - 0.5) - 1);

  for (let column = firstColumn; column <= lastColumn; column++) {
    const spriteColumn = Math.floor(((column + 0.5 - left) / width) * rows[0].length);
    for (let row = firstRow; row <= lastRow; row++) {
      if (!isVisible(screen, column, row, depth)) continue;
      const spriteRow = Math.floor(((row + 0.5 - top) / height) * rows.length);
      const material = MATERIALS[rows[spriteRow]?.[spriteColumn]];
      if (!material) continue;
      const light = view.light.at(row * COLUMNS + column, depth, options.roomLight ?? 0);
      const brightness = materialBrightness(material, light, options);
      const baseColor = material.color ?? color;
      const isFlashing = options.isFlashing && !material.isLamp;
      const shownColor = isFlashing ? mixColors(baseColor, FLASH) : baseColor;
      screen.draw(column, row, material.glyph, shownColor, brightness, 0.62);
    }
  }
}

function materialBrightness(material: Material, light: number, options: SpriteOptions): number {
  if (material.isLamp) {
    const lamps = options.lamps ?? 0.6;
    const isGlowing = options.lampsGlow ?? true;
    return isGlowing ? Math.max(lamps, light * 0.3) : lamps * light;
  }
  const flash = options.isFlashing ? 0.3 : 0;
  return material.brightness * Math.max(light, options.minLight ?? 0) + flash;
}

function mixColors(first: Color, second: Color): Color {
  return [
    (first[0] + second[0]) / 2,
    (first[1] + second[1]) / 2,
    (first[2] + second[2]) / 2,
  ];
}

/* ---------- the projector's beam ---------- */

const BEAM_COLOR: Color = [120, 226, 255];
const BEAM_STEP = 0.12;

/* A thin line that gets brighter until it fires. */
function addBeam(view: View, robot: Robot, objects: SceneObject[]) {
  const lens = robotCentre(robot);
  const { chargeAngle, aimSlope } = robot;
  const { distance } = castRay(view.game.level, lens, chargeAngle, aimSlope, 24);
  const brightness = 0.55 + 0.45 * Math.max(0, 1 - robot.windup);
  for (let along = 0.3; along < distance; along += BEAM_STEP) {
    const point = {
      x: lens.x + Math.cos(chargeAngle) * along,
      y: lens.y + Math.sin(chargeAngle) * along,
    };
    const { depth, column } = project(view.camera, point);
    if (depth < NEAR_LIMIT) continue;
    const draw = () => {
      const row = Math.floor(rowAtHeight(view.camera, lens.z + aimSlope * along, depth));
      if (!isVisible(view.screen, Math.floor(column), row, depth)) return;
      view.screen.draw(Math.floor(column), row, "■", BEAM_COLOR, brightness, 0.35);
    };
    objects.push({ depth, draw });
  }
}

/* ---------- shots and particles ---------- */

/* Shots stop growing at this distance, so that one close by doesn't fill the screen. */
const SHOT_FULL_SIZE_DEPTH = 1.6;
const SHOT_COLORS: Record<ShotKind, Color> = {
  bolt: [255, 86, 70],
  paper: [236, 232, 220],
  slab: [255, 150, 60],
  ping: [90, 230, 240],
  bark: [255, 86, 70],
  can: [230, 40, 48],
};
const REFLECTED_COLOR: Color = [255, 240, 190];
const SHOT_CORE: Color = [255, 250, 236];

function drawShot(view: View, centreColumn: number, depth: number, shot: Shot) {
  const { screen, camera } = view;
  const isPaper = shot.kind === "paper";
  const isReflected = shot.fromPlayer && shot.kind !== "ping";
  const color = isReflected ? REFLECTED_COLOR : SHOT_COLORS[shot.kind];
  const size = (shot.radius * 1.3) / Math.max(SHOT_FULL_SIZE_DEPTH, depth);
  const radiusX = Math.max(0.8, size * camera.columnsPerTile);
  const radiusY = Math.max(0.6, size * camera.rowsPerTile * (isPaper ? 0.35 : 1));
  const centreRow = rowAtHeight(camera, shot.z, depth);

  for (let row = Math.floor(centreRow - radiusY); row <= centreRow + radiusY; row++) {
    for (let column = Math.floor(centreColumn - radiusX); column <= centreColumn + radiusX; column++) {
      if (!isVisible(screen, column, row, depth)) continue;
      const x = (column + 0.5 - centreColumn) / radiusX;
      const y = (row + 0.5 - centreRow) / radiusY;
      const fromCentre = Math.hypot(x, y);
      if (fromCentre > 1) continue;
      const isCore = fromCentre < 0.45;
      const glyph = isPaper || isCore ? "█" : "*";
      screen.draw(column, row, glyph, isCore && !isPaper ? SHOT_CORE : color, 1, 0.6);
    }
  }
}

function drawParticle(view: View, exactColumn: number, depth: number, particle: Particle) {
  const { screen, camera, light } = view;
  const column = Math.floor(exactColumn);
  const row = Math.floor(rowAtHeight(camera, particle.height, depth));
  if (!isVisible(screen, column, row, depth)) return;
  const fadeOut = Math.min(1, particle.timeLeft * 4);
  const brightness = particle.glows ? fadeOut : light.at(row * COLUMNS + column, depth, 0.1);
  screen.draw(column, row, particle.glyph, particle.color, brightness, 0.15);
}

/* ---------- on top of everything ---------- */

const DASH_LINE: Color = [200, 225, 235];
const DASH_LINES = 70;

/* Lines from the middle to the edges during a dash. */
function drawDashLines({ screen, effects }: View) {
  if (effects.dashBlur < 0.15 || effects.reducedMotion) return;
  for (let line = 0; line < DASH_LINES; line++) {
    const angle = Math.random() * Math.PI * 2;
    const start = 0.55 + Math.random() * 0.3;
    const length = 0.08 + effects.dashBlur * 0.14;
    for (let part = 0; part < 1; part += 0.1) {
      const distance = start + part * length;
      const column = Math.round(COLUMNS / 2 + Math.cos(angle) * distance * COLUMNS * 0.6);
      const row = Math.round(ROWS / 2 + Math.sin(angle) * distance * ROWS * 0.6);
      screen.drawOver(column, row, "·", DASH_LINE);
    }
  }
}

const CROSSHAIR: Color = [150, 170, 158];
const CROSSHAIR_HIT: Color = [255, 120, 90];

function drawCrosshair(view: View) {
  const { screen, effects } = view;
  const column = COLUMNS / 2;
  const row = ROWS / 2;
  if (effects.hitMarker <= 0) {
    screen.drawOver(column, row, "·", CROSSHAIR);
    return;
  }
  screen.drawOver(column - 3, row - 2, "╲", CROSSHAIR_HIT);
  screen.drawOver(column + 3, row - 2, "╱", CROSSHAIR_HIT);
  screen.drawOver(column - 3, row + 2, "╱", CROSSHAIR_HIT);
  screen.drawOver(column + 3, row + 2, "╲", CROSSHAIR_HIT);
}

const HURT_RED: Color = [150, 12, 14];
const SUDO_PINK: Color = [255, 190, 220];

/* Red edges when hurt, strongest on the side the hit came from, and one pink glow for sudo.
   Both only fade out, they never flicker. */
function drawScreenTint(view: View) {
  const { screen, effects } = view;
  if (effects.hurt === 0 && effects.sudoGlow === 0) return;
  const hurtSide = Math.sin(effects.hurtAngle);
  const glow = effects.sudoGlow ** 2 * 0.45;

  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      const x = (column / COLUMNS) * 2 - 1;
      const y = (row / ROWS) * 2 - 1;
      const edge = Math.max(0, Math.hypot(x * 0.85, y * 0.8) - 0.5) * 1.6;
      const red = Math.min(0.75, edge * (1 + x * hurtSide * 0.8) * effects.hurt);
      if (red < 0.02 && glow < 0.01) continue;
      const cell = row * COLUMNS + column;
      screen.ink[cell] = tint(screen.ink[cell], red, glow);
      screen.paper[cell] = tint(screen.paper[cell], red, glow);
    }
  }
}

function tint(packed: number, red: number, glow: number): number {
  const mixed = unpackColor(packed).map((value, channel) => {
    const withRed = value + (HURT_RED[channel] - value) * red;
    return withRed + (SUDO_PINK[channel] - withRed) * glow;
  });
  return packColor(mixed[0], mixed[1], mixed[2]);
}
