/* Draws what the player sees: the level, everything standing in it, and the weapon in their hand. */

import { cameraOutsideBus, outsideOfBus } from "./busOutside";
import { drawHyperBeam } from "./beamView";
import { drawLooseCable } from "./cableView";
import {
  columnAtSide,
  createCamera,
  leanSideways,
  Light,
  MOONLIGHT,
  project,
  rowAtHeight,
  scaleAt,
  straightenPicture,
  type Camera,
} from "./camera";
import { seenFromStorey } from "./storeys";
import type { Effects, Particle } from "./effects";
import { castRay } from "./geometry";
import { drawDressing } from "./dressingView";
import { dyingView } from "./dying";
import { drawHiding } from "./hidingView";
import { drawWrap } from "./wrapView";
import { drawHouse } from "./houseRays";
import { modelsIn, type PlacedModel } from "./modelOf";
import { drawModel } from "./modelView";
import { drawPipes } from "./pipeView";
import { isInHouse } from "./indoors";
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
import { CELL_HEIGHT, CELL_WIDTH, COLUMNS, ROWS, type Color, type Screen } from "./screen";
import { closeEyes, rollScreen } from "./screenRoll";
import { drawShaking } from "./shakingView";
import { drawSwallowing } from "./swallowView";
import { tiltScreen } from "./screenTilt";
import { drawScreenTint } from "./screenTint";
import { glareOf, type Glare } from "./dayShiftLook";
import { paletteOf } from "./snowPalette";
import { fogAt, mixWithFog, drawSnowfield } from "./snowView";
import { LAYER_DISTANCE, layersBetween } from "./stairwell";
import type { Game, Point, Robot, Shot, ShotKind } from "./types";
import { ICE } from "./iceConfig";
import { howFrozen } from "./iceWall";
import { drawStuckHands } from "./stuckHands";
import { brightnessOf, drawHeldWeapon } from "./heldWeapons";
import { drawRope } from "./ropeView";
import { areLampsOff, roomLightAt } from "./torch";
import { cameraInYard, yardBelow } from "./windowBelowView";
import {
  drawWorld,
  findMetalDoors,
  findVentSides,
  findWatchedTiles,
  Glass,
  type WorldView,
} from "./world";
import { spreadOf } from "./guns";
import { isReady } from "./handling";
import { isGun } from "./handlingConfig";
import { BUS, HOUSE_SCALE } from "./specialConfig";

const NEAR_LIMIT = 0.25;
/* Most things don't stick out further than this. Then they can still be in the picture when their middle isn't. */
const MODEL_REACH = 1.7;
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
  else drawRooms(view);
  drawObjects(view);
}

function drawRooms(view: View) {
  drawWorld(view);
  drawPipes({ ...view, footprints: view.effects.footprints });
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
    isHurried: effects.isHurried,
  };
  if (game.level.terrain) drawSnowfield({ ...view, footprints: effects.footprints });
  else if (isInHouse(game)) {
    lookOutside(view, drawHouse(view));
    drawPipes({ ...view, footprints: effects.footprints });
  } else {
    const window = new Glass();
    drawRooms({ ...view, window });
    if (window.cells.length > 0) lookThroughWindow(view, window);
  }
  effects.frost.draw(screen, camera, game);
  drawObjects(view);
  straightenPicture(screen, camera);
  drawRushingLines(view);
  if (effects.beam) {
    const { end, timeLeft } = effects.beam;
    drawHyperBeam(screen, camera, end, timeLeft, effects.reducedMotion);
  }
  tiltScreen(screen, (leanSideways(game, effects) * CELL_WIDTH) / CELL_HEIGHT);
  const dying = dyingView(game, effects.isDyingCalmly(game));
  const isHeldTight = effects.shaken !== null;
  const hasPutWeaponAway = isHeldTight || ((isPeaceful(game) || dying !== null) && effects.weaponRaised === 0);
  /* Pulling something out takes both hands. */
  const areHandsBusy = game.pulledFor > 0;
  const isOnIce = game.stuckToIce !== null && (!dying || game.bodyFall?.isFrozen === true);
  if (isOnIce) drawOwnHands(view);
  else if (game.rope.hanging && !dying) drawRope(screen, camera, game.rope.hanging, brightnessOf(effects));
  else if (!hasPutWeaponAway && !areHandsBusy) drawHeldWeapon(screen, game, effects);
  if (effects.swallowed) drawSwallowing(screen, game, brightnessOf(effects));
  else if (effects.shaken) drawShaking(screen, effects.shaken, brightnessOf(effects));
  else if (dying) rollScreen(screen, dying.roll);
  else if (!game.hiding && !game.stuckToIce) drawCrosshair(view);
  drawScreenTint(screen, game, effects);
  closeEyes(screen, dying ? dying.eyelids : effects.eyelids);
  drawHiding(screen, game);
  drawWrap(screen, game, effects.reducedMotion);
  drawDressing(screen, game, effects.reducedMotion);
  drawPassage(screen, game);
}

/* Flat on the ICE. It's so cold that it shines a bit. */
const LIGHT_OF_ICE = 0.5;

function drawOwnHands({ screen, game, light }: View) {
  const middle = Math.floor(ROWS / 2) * COLUMNS + Math.floor(COLUMNS / 2);
  drawStuckHands(screen, {
    frozen: howFrozen(game),
    pull: game.stuckToIce!.tornFor / ICE.tearTime,
    time: game.time,
    brightness: Math.max(LIGHT_OF_ICE, light.at(middle, 0.4, roomLightAt(game, game.player)) * 0.85),
  });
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

/* Eyes get used to the dark, up there. */
const CLEAR_NIGHT = 1.5;

/* The same for the only window under the ground, and for the ones on the bus. */
function lookThroughWindow(view: View, glass: Glass) {
  const { cells, distances } = glass;
  const isOnBus = view.game.busRide !== null;
  const camera = isOnBus ? cameraOutsideBus(view.game, view.camera) : cameraInYard(view.game, view.camera);
  const outside: View = {
    ...view,
    camera,
    game: isOnBus ? outsideOfBus(view.game, camera) : yardBelow(view.game, camera),
    screen: screenOutside(),
    light: MOONLIGHT,
    isThroughGlass: true,
  };
  drawSnowfield({ ...outside, footprints: view.effects.footprints, glass: distances, glassRows: glass });
  drawObjects(outside);
  copyThroughGlass(outside.screen, view.screen, { cells }, isOnBus ? CLEAR_NIGHT : undefined);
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

/* Draws the furthest objects first, so that closer ones end up in front. */
function drawObjects(view: View) {
  const { game, effects } = view;
  const objects: SceneObject[] = [];
  const isInStairwell = isInHouse(game);
  /* Things on another storey are somewhere else on the map, but right above or below the player. */
  const placeOf = (point: Point): Point => {
    if (!isInStairwell) return seenFromStorey(game.level, view.camera, point);
    return { x: point.x, y: point.y + layersBetween(point, game.player) * LAYER_DISTANCE };
  };
  drawModels(view, placeOf);
  for (const cable of game.cables) {
    const { depth } = project(view.camera, cable);
    if (depth < NEAR_LIMIT || depth > FAR_LIMIT) continue;
    const draw = () => drawLooseCable(view, cable, depth, effects.reducedMotion);
    objects.push({ depth, draw });
  }
  for (const robot of game.robots) {
    if (robot.kind === "projector" && robot.windup > 0) addBeam(view, robot, objects);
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
  for (const robot of game.robots) {
    const glare = glareOf(game, robot);
    if (glare) drawGlare(view, glare);
  }
}

/* ---------- 3D models ---------- */

/* They know how far away every spot of them is, so it doesn't matter what is drawn first. But the closest one hides
   the most, and what is hidden costs nothing. */
function drawModels(view: View, placeOf: (point: Point) => Point) {
  const { game, camera, screen } = view;
  const isInRooms = !game.level.terrain;
  const farLimit = isInRooms ? FAR_LIMIT : FAR_LIMIT_OUTSIDE;
  const roomScale = isInHouse(game) ? HOUSE_SCALE : 1;
  const areLampsOut = areLampsOff(game);
  const air = isInRooms ? null : paletteOf(game).fog;

  const canBeInPicture = ({ placed, depth, side }: { placed: PlacedModel; depth: number; side: number }): boolean => {
    const { reach = MODEL_REACH, seenWithin = farLimit } = placed;
    const isBeside = Math.abs(side) - reach > Math.max(0, depth + reach) * camera.sideEdges[COLUMNS];
    return depth >= (view.nearLimit ?? -reach) && depth <= Math.min(farLimit, seenWithin) && !isBeside;
  };
  const visible = modelsIn(game)
    .map((placed) => {
      const place = placeOf({ x: placed.x, y: placed.y });
      return { placed, place, ...project(camera, place) };
    })
    .filter(canBeInPicture)
    .sort((first, second) => first.depth - second.depth);

  for (const { placed, place } of visible) {
    const { model, x, y, bottom, angle, hasOwnSize, minLight = 0, mostFog = 1, isFlashing, hasBattery } = placed;
    const roomLight = roomLightAt(game, { x, y });
    drawModel(screen, camera, model(), { ...place, z: bottom, angle, scale: hasOwnSize ? 1 : roomScale }, {
      areLampsOut: areLampsOut && !hasBattery,
      at: (cell, distance) => Math.max(minLight, view.light.at(cell, distance, roomLight)),
      finish: (color, brightness, distance, isLamp) => {
        const lit: Color = [color[0] * brightness, color[1] * brightness, color[2] * brightness];
        if (isFlashing) return mixColors(lit, FLASH);
        if (!air) return lit;
        const fog = Math.min(mostFog, fogAt(distance, game));
        return mixWithFog(color, brightness, isLamp ? fog * LAMP_FOG : fog, air);
      },
    });
  }
}

/* ---------- desk lamps ---------- */

const LAMP_LIGHT: Color = [255, 214, 140];
/* How far the light reaches in the picture, in rows: a part that gets smaller with the distance, and one that
   doesn't. */
const GLARE = { size: 30, always: 7, strength: 0.75 };

/* Somebody shines a lamp right into the player's eyes. */
function drawGlare(view: View, { x, y, z, angle, strength }: Glare) {
  const { camera, screen } = view;
  const { depth, side } = project(camera, { x, y });
  if (depth < NEAR_LIMIT || depth > FAR_LIMIT) return;
  const towards = Math.cos(angle - Math.atan2(camera.y - y, camera.x - x));
  if (towards <= 0) return;
  const middleColumn = columnAtSide(camera, side, depth);
  const middleRow = rowAtHeight(camera, z, depth);
  if (!isVisible(screen, Math.round(middleColumn), Math.round(middleRow), depth - 0.15)) return;
  const radius = GLARE.size / Math.max(0.8, depth) + GLARE.always;
  const wide = (radius * CELL_HEIGHT) / CELL_WIDTH;
  for (let row = Math.max(0, Math.floor(middleRow - radius)); row <= Math.min(ROWS - 1, middleRow + radius); row++) {
    const left = Math.max(0, Math.floor(middleColumn - wide));
    for (let column = left; column <= Math.min(COLUMNS - 1, middleColumn + wide); column++) {
      const fromMiddle = Math.hypot((column - middleColumn) / wide, (row - middleRow) / radius);
      if (fromMiddle >= 1) continue;
      const share = (1 - fromMiddle) ** 2 * towards * strength * GLARE.strength;
      screen.lighten(row * COLUMNS + column, LAMP_LIGHT, share);
    }
  }
}

/* ---------- colours ---------- */

/* What everything looks like for a moment after a hit. */
const FLASH: Color = [255, 210, 180];

/* Lamps shine through the fog. */
const LAMP_FOG = 0.4;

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

const RUSHING_LINE: Color = [200, 225, 235];
const RUSHING_LINES = 70;

/* Lines from the middle to the edges during a fall. */
function drawRushingLines({ screen, effects }: View) {
  if (effects.rush < 0.15 || effects.reducedMotion) return;
  for (let line = 0; line < RUSHING_LINES; line++) {
    const angle = Math.random() * Math.PI * 2;
    const start = 0.55 + Math.random() * 0.3;
    const length = 0.08 + effects.rush * 0.14;
    for (let part = 0; part < 1; part += 0.1) {
      const distance = start + part * length;
      const column = Math.round(COLUMNS / 2 + Math.cos(angle) * distance * COLUMNS * 0.6);
      const row = Math.round(ROWS / 2 + Math.sin(angle) * distance * ROWS * 0.6);
      screen.drawOver(column, row, "·", RUSHING_LINE);
    }
  }
}

const CROSSHAIR: Color = [225, 240, 230];
const CROSSHAIR_HIT: Color = [255, 120, 90];
const CROSSHAIR_STILL: Color = [255, 236, 170];
/* Only a dot, for finding things. With a gun up there are four marks, and they come closer together the longer
   it's held still: everything the gun can hit is between them. */
function drawCrosshair({ game, screen, effects }: View) {
  /* When everything is out, that's everything. */
  if (game.story.isDark) return;
  const column = COLUMNS / 2;
  const row = ROWS / 2;
  if (effects.hitMarker > 0) {
    screen.drawOver(column - 3, row - 2, "╲", CROSSHAIR_HIT);
    screen.drawOver(column + 3, row - 2, "╱", CROSSHAIR_HIT);
    screen.drawOver(column - 3, row + 2, "╱", CROSSHAIR_HIT);
    screen.drawOver(column + 3, row + 2, "╲", CROSSHAIR_HIT);
  }
  const { weapon, hands } = game.player;
  screen.drawOver(column, row, "·", CROSSHAIR);
  if (isPeaceful(game) || !isGun(weapon) || !isReady(game.player) || hands.work !== null) return;
  const apart = (spreadOf(game, weapon) / 2) * (COLUMNS / 1.9) + 2;
  const rowsApart = (apart * CELL_WIDTH) / CELL_HEIGHT;
  const color = hands.steady > 0.95 ? CROSSHAIR_STILL : CROSSHAIR;
  for (const side of [-1, 1]) {
    screen.drawOver(Math.round(column + side * apart), row, "─", color);
    screen.drawOver(column, Math.round(row + side * rowsApart), "│", color);
  }
}
