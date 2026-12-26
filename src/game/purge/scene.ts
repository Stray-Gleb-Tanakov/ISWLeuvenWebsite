/* Draws what the player sees: the level, everything standing in it, and the weapon in their hand. */

import { mirrored } from "./busSprite";
import { drawHyperBeam } from "./beamView";
import { drawHookCable, drawLooseCable } from "./cableView";
import {
  columnAtSide,
  createCamera,
  heightAtRow,
  leanSideways,
  Light,
  MOONLIGHT,
  project,
  rowAtHeight,
  scaleAt,
  straightenPicture,
  type Camera,
} from "./camera";
import { PHONE } from "./config";
import type { Effects, Particle } from "./effects";
import { castRay } from "./geometry";
import { canHook } from "./hook";
import { dyingView } from "./dying";
import { drawHouse } from "./houseRays";
import { drawPipes } from "./pipeView";
import { isInHouse, isOutside } from "./indoors";
import { floorAt } from "./level";
import {
  cameraOutside,
  copyThroughGlass,
  courtyardOf,
  screenOutside,
  type Panes,
} from "./outsideView";
import { drawPassage } from "./passageView";
import { isPeaceful } from "./peace";
import { robotCentre } from "./robotBody";
import {
  busSprite,
  cameraSprite,
  dogSprite,
  exitSprite,
  internSprite,
  propSprite,
  robotSprite,
  ventilatorSprite,
  type SpriteOptions,
} from "./sceneSprites";
import { CELL_HEIGHT, CELL_WIDTH, COLUMNS, ROWS, type Color, type Screen } from "./screen";
import { closeEyes, rollScreen } from "./screenRoll";
import { tiltScreen } from "./screenTilt";
import { drawScreenTint } from "./screenTint";
import { isPointingRight } from "./snowman";
import { paletteOf } from "./snowPalette";
import { fogAt, mixWithFog, drawSnowfield } from "./snowView";
import { isArena } from "./spawn";
import { LAYER_DISTANCE, layersBetween } from "./stairwell";
import { carSprite } from "./streetView";
import {
  BLADE_SPRITE,
  ITEM_SPRITES,
  LOCKER_OPEN_SPRITE,
  LOCKER_SHUT_SPRITE,
  PHONE_SPRITE,
  PROP_SPRITES,
  ROBOT_SPRITES,
  ROOF_FACE_SPRITE,
  SNOWMAN_SPRITE,
  TERMINAL_SPRITE,
  WRECK_ROWS,
  type Sprite,
} from "./sprites";
import type { Debris, Game, Point, Robot, Shot, ShotKind } from "./types";
import { drawWeapon } from "./weaponView";
import { isLitByTorch, roomLightAt } from "./torch";
import {
  drawWorld,
  findMetalDoors,
  findVentSides,
  findWatchedTiles,
  type WorldView,
} from "./world";
import { BUS, HOUSE_SCALE, STUCK_LIFT } from "./specialConfig";

const NEAR_LIMIT = 0.25;
const FAR_LIMIT = 34;
/* Outside, masts and buses can be seen from far away. */
const FAR_LIMIT_OUTSIDE = BUS.sight;
/* Something standing right at a wall or a step still counts as in front of it. */
const DEPTH_TOLERANCE = 0.06;

/* Everything the drawing functions below need. */
interface View extends WorldView {
  effects: Effects;
  isThroughGlass?: boolean;
  /* Things closer than this aren't drawn. */
  nearLimit?: number;
}

/* Something in a doorway still counts as being in front of it. */
const DOORSTEP = 0.1;

/* A place without the player: no hands, no crosshair and no flashlight. glass is for somebody who looks in from
   outside, see WorldView. The picture still has to be straightened. */
export function drawPlace(
  screen: Screen,
  game: Game,
  camera: Camera,
  effects: Effects,
  glass?: Float32Array,
) {
  const view: View = {
    game,
    effects,
    screen,
    camera,
    light: new Light(effects, camera),
    watchedTiles: new Map(),
    vents: findVentSides(game),
    metalDoors: findMetalDoors(game),
    isCalm: effects.reducedMotion,
    glass,
    nearLimit: glass && Math.min(...glass) + DOORSTEP,
  };
  if (game.level.terrain) drawSnowfield({ ...view, footprints: effects.footprints });
  else drawWorld(view);
  drawObjects(view);
}

export function drawScene(screen: Screen, game: Game, effects: Effects) {
  const camera = createCamera(game, effects);
  const light = new Light(effects, camera);
  const watchedTiles = findWatchedTiles(game);
  const vents = findVentSides(game);
  const metalDoors = findMetalDoors(game);
  const view: View = {
    game,
    effects,
    screen,
    camera,
    light,
    watchedTiles,
    vents,
    metalDoors,
    isCalm: effects.reducedMotion,
  };
  if (game.level.terrain) drawSnowfield({ ...view, footprints: effects.footprints });
  else if (isInHouse(game)) {
    lookOutside(view, drawHouse(view));
    drawPipes({ ...view, footprints: effects.footprints });
  } else drawWorld(view);
  drawObjects(view);
  straightenPicture(screen, camera);
  const hookEnd = game.player.hook ?? effects.hookEnd;
  if (hookEnd) drawHookCable(view, hookEnd);
  drawDashLines(view);
  if (effects.beam) {
    const { end, timeLeft } = effects.beam;
    drawHyperBeam(screen, camera, end, timeLeft, effects.reducedMotion);
  }
  tiltScreen(screen, (leanSideways(game, effects) * CELL_WIDTH) / CELL_HEIGHT);
  const dying = dyingView(game, effects.reducedMotion);
  const hasPutWeaponAway = (isPeaceful(game) || dying !== null) && effects.weaponRaised === 0;
  if (!hasPutWeaponAway) drawWeapon(screen, game, effects);
  if (dying) rollScreen(screen, dying.roll);
  else drawCrosshair(view);
  drawScreenTint(screen, game, effects);
  if (dying) closeEyes(screen, dying.eyelids);
  drawPassage(screen, game);
}

/* Draws the courtyard behind every window in the picture. */
function lookOutside(view: View, panes: Panes) {
  const { game, screen } = view;
  for (const pane of panes.all) {
    const camera = cameraOutside(game, view.camera, pane);
    const outside: View = {
      ...view,
      camera,
      game: courtyardOf(game, camera),
      screen: screenOutside(),
      light: MOONLIGHT,
      isThroughGlass: true,
    };
    drawSnowfield({ ...outside, footprints: view.effects.footprints, glass: pane.distances });
    drawObjects(outside);
    copyThroughGlass(outside.screen, screen, pane);
  }
}

/* True if nothing of the level is in front of something this far away. */
function isVisible(screen: Screen, column: number, row: number, depth: number): boolean {
  if (column < 0 || row < 0 || column >= COLUMNS || row >= ROWS) return false;
  return depth < screen.depths[row * COLUMNS + column] + DEPTH_TOLERANCE;
}

/* ---------- things in the room ---------- */

interface SceneObject {
  depth: number;
  draw: () => void;
}

const DEBRIS_SPRITES: Record<Debris["kind"], Sprite> = {
  chair: PROP_SPRITES.chair,
  laptop: PROP_SPRITES.laptop,
  locker: LOCKER_SHUT_SPRITE,
  terminal: TERMINAL_SPRITE,
  phone: PHONE_SPRITE,
};
/* Draws the furthest objects first, so that closer ones end up in front. */
function drawObjects(view: View) {
  const { game, effects } = view;
  const objects: SceneObject[] = [];
  const nearLimit = view.nearLimit ?? NEAR_LIMIT;
  const isInStairwell = isInHouse(game);
  /* Things on another storey are somewhere else on the map, but right above or below the player. */
  const placeOf = (point: Point): Point => {
    if (!isInStairwell) return point;
    return { x: point.x, y: point.y + layersBetween(point, game.player) * LAYER_DISTANCE };
  };
  const addSprite = (position: Point, options: SpriteOptions) => {
    const { depth, side } = project(view.camera, placeOf(position));
    const farLimit = game.level.terrain ? FAR_LIMIT_OUTSIDE : FAR_LIMIT;
    if (depth < nearLimit || depth > farLimit) return;
    const roomLight = roomLightAt(game, position);
    objects.push({ depth, draw: () => drawSprite(view, side, depth, { ...options, roomLight }) });
  };

  /* For everything that doesn't know by itself how big it is in a stairwell. */
  const inRoomSize = <Options extends SpriteOptions>(options: Options): Options => {
    const scale = isInStairwell ? HOUSE_SCALE : 1;
    return { ...options, width: options.width * scale, height: options.height * scale };
  };
  const onFloor = ({ x, y }: Point) => floorAt(game.level, x, y);

  const hasExit = !isArena(game) || (game.wayUp !== null && game.liftPowered);
  /* The way out of the snow is the pipe. */
  if (hasExit && !game.stuckLift && game.special !== "snow") {
    const sprite = exitSprite(game);
    const position = { x: game.exit.x + 0.5, y: game.exit.y + 0.5 };
    const bottom = onFloor(position);
    addSprite(position, { ...sprite, rows: sprite.frames[0], lamps: 0.9, bottom });
  }
  for (const camera of game.cameras) addSprite(camera, cameraSprite(game, camera));
  for (const locker of game.lockers) {
    const sprite = locker.open ? LOCKER_OPEN_SPRITE : LOCKER_SHUT_SPRITE;
    addSprite(locker, { ...sprite, rows: sprite.frames[0], bottom: onFloor(locker) });
  }
  for (const terminal of game.terminals) {
    const frame = terminal.usesLeft > 0 ? 0 : 1;
    const rows = TERMINAL_SPRITE.frames[frame];
    addSprite(terminal, { ...TERMINAL_SPRITE, rows, lamps: 0.8, bottom: onFloor(terminal) });
  }
  for (const phone of game.phones) {
    const isRinging = phone.ringsFor > 0;
    /* The light goes on and off with the bell. */
    const isLightOn = isRinging && phone.ringsFor % PHONE.ringPause > PHONE.ringPause / 2;
    addSprite(phone, {
      ...PHONE_SPRITE,
      rows: PHONE_SPRITE.frames[phone.isDead ? 1 : 0],
      lamps: isLightOn ? 1.4 : 0.1,
      lampsGlow: isRinging,
      bottom: onFloor(phone),
    });
  }
  if (game.intern) addSprite(game.intern, inRoomSize(internSprite(game, game.intern)));
  if (game.wayUp?.dog) addSprite(game.wayUp.dog, dogSprite(game, game.wayUp.dog));
  for (const debris of game.shaft?.debris ?? []) {
    const sprite = DEBRIS_SPRITES[debris.kind];
    addSprite(debris, { ...sprite, rows: sprite.frames[0], lampsGlow: false, bottom: debris.z });
  }
  for (const prop of game.props) {
    if (isInStairwell && prop.kind === "radiator") continue;
    const bottom = onFloor(prop) + (prop.above ?? 0);
    addSprite(prop, inRoomSize({ ...propSprite(game, prop), bottom }));
  }
  if (game.stuckLift?.technician?.hasTorn) {
    const technician = game.robots.find((robot) => robot.kind === "roof" && robot.z > 0);
    const [rows] = ROOF_FACE_SPRITE.frames;
    const height = STUCK_LIFT.ceiling + 0.35;
    if (technician) addSprite(technician, { ...ROOF_FACE_SPRITE, rows, bottom: height, lamps: 1 });
  }
  if (game.snow?.snowman.isPlaced) {
    const { snowman } = game.snow;
    const [rows] = SNOWMAN_SPRITE.frames;
    const shownRows = isPointingRight(game) ? rows : mirrored(rows);
    addSprite(snowman, { ...SNOWMAN_SPRITE, rows: shownRows, bottom: onFloor(snowman) });
  }
  if (game.snow?.bus.isHere) addSprite(game.snow.bus, busSprite(game, game.snow));
  if (game.panelki && isOutside(game)) {
    for (const car of game.panelki.cars) addSprite(car, carSprite(game, car));
  }
  for (const fan of game.fans) {
    if (fan.kind === "side") addSprite(fan.machine, ventilatorSprite(game, fan));
  }
  for (const cable of game.cables) {
    const { depth } = project(view.camera, cable);
    if (depth < NEAR_LIMIT || depth > FAR_LIMIT) continue;
    const draw = () => drawLooseCable(view, cable, depth, effects.reducedMotion);
    objects.push({ depth, draw });
  }
  for (const wreck of game.wrecks) {
    const { color, width } = ROBOT_SPRITES[wreck.kind];
    const size = { width: width * 0.8, height: 0.16 };
    addSprite(wreck, inRoomSize({ rows: WRECK_ROWS, color, ...size, bottom: onFloor(wreck) }));
  }
  for (const item of game.items) {
    const sprite = ITEM_SPRITES[item.kind];
    const bottom = onFloor(item) + 0.08 + Math.sin(game.time * 3 + item.id) * 0.04;
    const isFuse = item.kind === "fuse";
    const minLight = isFuse ? 0.5 : 0.18;
    addSprite(item, { ...sprite, rows: sprite.frames[0], bottom, minLight, lamps: 0.9 });
  }
  for (const robot of game.robots) {
    /* OFF isn't there when there is light on it. */
    const isInLight = robot.kind === "off" && isLitByTorch(game, robotCentre(robot));
    const isOnRoof = robot.kind === "roof" && robot.z > 0;
    /* As long as it's asleep it hangs on the wall, see wallFurniture.ts. */
    const isOnWall = isInStairwell && robot.kind === "radiator" && robot.awareness === "asleep";
    const isGone = isInLight || isOnRoof || isOnWall;
    if (!isGone) addSprite(robot, robotSprite(game, robot));
    if (robot.kind === "projector" && robot.windup > 0) addBeam(view, robot, objects);
  }
  if (game.blade) {
    const frame = Math.floor(game.time * 22) % BLADE_SPRITE.frames.length;
    const rows = BLADE_SPRITE.frames[frame];
    addSprite(game.blade, { ...BLADE_SPRITE, rows, bottom: game.blade.z - 0.2, minLight: 0.4 });
  }

  for (const shot of game.shots) {
    const { depth, column } = project(view.camera, placeOf(shot));
    if (depth < NEAR_LIMIT) continue;
    objects.push({ depth, draw: () => drawShot(view, column, depth, shot) });
  }
  /* These fly around in the room. */
  const particles = view.isThroughGlass ? [] : effects.particles;
  for (const particle of particles) {
    const { depth, column } = project(view.camera, placeOf(particle));
    if (depth < NEAR_LIMIT || depth > FAR_LIMIT) continue;
    objects.push({ depth, draw: () => drawParticle(view, column, depth, particle) });
  }

  objects.sort((first, second) => second.depth - first.depth);
  for (const object of objects) object.draw();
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
  e: lamp([232, 236, 244]),
};
const FLASH: Color = [255, 210, 180];

/* Lamps shine through the fog. */
const LAMP_FOG = 0.4;

/* side is how far its middle is to the right. */
function drawSprite(view: View, side: number, depth: number, options: SpriteOptions) {
  const { screen, camera } = view;
  const { rows, color, bottom, width, height } = options;
  const left = side - width / 2;
  const top = bottom + height;
  const fogHere = view.game.level.terrain ? fogAt(depth, view.game) : 0;
  const fog = Math.min(fogHere, options.mostFog ?? 1);
  const air = paletteOf(view.game).fog;

  const firstColumn = Math.max(0, Math.ceil(columnAtSide(camera, left, depth) - 0.5));
  const lastEdge = columnAtSide(camera, left + width, depth);
  const lastColumn = Math.min(COLUMNS - 1, Math.ceil(lastEdge - 0.5) - 1);
  const firstRow = Math.max(0, Math.ceil(rowAtHeight(camera, top, depth) - 0.5));
  const lastRow = Math.min(ROWS - 1, Math.ceil(rowAtHeight(camera, bottom, depth) - 0.5) - 1);

  for (let column = firstColumn; column <= lastColumn; column++) {
    const fromLeft = camera.sides[column] * depth - left;
    const spriteColumn = Math.floor((fromLeft / width) * rows[0].length);
    for (let row = firstRow; row <= lastRow; row++) {
      if (!isVisible(screen, column, row, depth)) continue;
      const belowTop = top - heightAtRow(camera, row, depth);
      const spriteRow = Math.floor((belowTop / height) * rows.length);
      const material = MATERIALS[rows[spriteRow]?.[spriteColumn]];
      if (!material) continue;
      const light = view.light.at(row * COLUMNS + column, depth, options.roomLight ?? 0);
      const brightness = materialBrightness(material, light, options);
      const baseColor = material.color ?? color;
      const isFlashing = options.isFlashing && !material.isLamp;
      const shownColor = isFlashing ? mixColors(baseColor, FLASH) : baseColor;
      if (fog > 0) {
        const share = material.isLamp ? fog * LAMP_FOG : fog;
        const paper = 0.62 + 0.38 * fog;
        const mixed = mixWithFog(shownColor, brightness, share, air);
        screen.draw(column, row, material.glyph, mixed, 1, paper);
        continue;
      }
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
  staple: [214, 222, 230],
};
const REFLECTED_COLOR: Color = [255, 240, 190];
const SHOT_CORE: Color = [255, 250, 236];

function drawShot(view: View, centreColumn: number, depth: number, shot: Shot) {
  const { screen, camera } = view;
  const isPaper = shot.kind === "paper";
  const isReflected = shot.fromPlayer && shot.kind !== "ping";
  const color = isReflected ? REFLECTED_COLOR : SHOT_COLORS[shot.kind];
  const size = (shot.radius * 1.3) / Math.max(SHOT_FULL_SIZE_DEPTH, depth);
  const centreRow = rowAtHeight(camera, shot.z, depth);
  const scale = scaleAt(camera, centreColumn, centreRow);
  const radiusX = Math.max(0.8, size * scale.columns);
  const radiusY = Math.max(0.6, size * scale.rows * (isPaper ? 0.35 : 1));

  for (let row = Math.floor(centreRow - radiusY); row <= centreRow + radiusY; row++) {
    const firstColumn = Math.floor(centreColumn - radiusX);
    for (let column = firstColumn; column <= centreColumn + radiusX; column++) {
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
  if (view.game.level.terrain) {
    /* On white snow a dark background around every particle would show. */
    const [red, green, blue] = particle.color;
    const color: Color = [red * brightness, green * brightness, blue * brightness];
    screen.drawOver(column, row, particle.glyph, color);
    return;
  }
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

const CROSSHAIR: Color = [225, 240, 230];
const CROSSHAIR_HIT: Color = [255, 120, 90];
const HOOK_READY: Color = [130, 200, 255];
const HOOK_MARK_DISTANCE = 5;

/* The two blue marks appear when the hook has something to grab. */
function drawCrosshair(view: View) {
  const { game, screen, effects } = view;
  const column = COLUMNS / 2;
  const row = ROWS / 2;
  if (effects.hitMarker <= 0) {
    screen.drawOver(column, row, "+", CROSSHAIR);
    if (isPeaceful(game) || !canHook(game)) return;
    for (const side of [-HOOK_MARK_DISTANCE, HOOK_MARK_DISTANCE]) {
      screen.drawOver(column + side, row, "■", HOOK_READY);
    }
    return;
  }
  screen.drawOver(column - 3, row - 2, "╲", CROSSHAIR_HIT);
  screen.drawOver(column + 3, row - 2, "╱", CROSSHAIR_HIT);
  screen.drawOver(column - 3, row + 2, "╱", CROSSHAIR_HIT);
  screen.drawOver(column + 3, row + 2, "╲", CROSSHAIR_HIT);
}
