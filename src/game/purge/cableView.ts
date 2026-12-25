/* Draws everything that hangs on a cable: the loose ones on the ceiling, and the player's hook. */

import { project, rowAtHeight } from "./camera";
import { CABLE } from "./config";
import { ceilingAt, floorAt } from "./level";
import { COLUMNS, ROWS, type Color } from "./screen";
import type { Cable, Point3 } from "./types";
import type { WorldView } from "./world";

const RUBBER: Color = [58, 60, 68];
const COPPER: Color = [206, 124, 66];
const LIGHTNING: Color = [150, 225, 255];
const WARNING_SPARK: Color = [255, 196, 90];
const ETHERNET: Color = [96, 170, 255];
/* The end of a loose cable hangs this far above the floor. */
const END_HEIGHT = 0.35;
const NEAR_LIMIT = 0.25;
const DEPTH_TOLERANCE = 0.06;

function drawPoint(
  view: WorldView,
  point: Point3,
  glyph: string,
  color: Color,
  brightness: number,
) {
  const { depth, column } = project(view.camera, point);
  if (depth < NEAR_LIMIT) return;
  const row = Math.floor(rowAtHeight(view.camera, point.z, depth));
  const x = Math.floor(column);
  if (x < 0 || row < 0 || x >= COLUMNS || row >= ROWS) return;
  if (depth > view.screen.depths[row * COLUMNS + x] + DEPTH_TOLERANCE) return;
  view.screen.draw(x, row, glyph, color, brightness, 0.4);
}

/* A straight line between two places in the level. */
function drawSegment(view: WorldView, from: Point3, to: Point3, color: Color, brightness: number) {
  const start = project(view.camera, from);
  const end = project(view.camera, to);
  if (start.depth < NEAR_LIMIT || end.depth < NEAR_LIMIT) return;
  const columns = Math.abs(start.column - end.column);
  const startRow = rowAtHeight(view.camera, from.z, start.depth);
  const rows = Math.abs(startRow - rowAtHeight(view.camera, to.z, end.depth));
  const steps = Math.min(COLUMNS, Math.max(1, Math.ceil(Math.max(columns, rows))));
  for (let step = 0; step <= steps; step++) {
    const share = step / steps;
    const point = {
      x: from.x + (to.x - from.x) * share,
      y: from.y + (to.y - from.y) * share,
      z: from.z + (to.z - from.z) * share,
    };
    drawPoint(view, point, "█", color, brightness);
  }
}

/* Hangs down and swings a little. The bare copper at the end always shines a bit. */
export function drawLooseCable(view: WorldView, cable: Cable, depth: number, isCalm: boolean) {
  const { level, time } = view.game;
  const floor = floorAt(level, cable.x, cable.y);
  const top = Math.min(ceilingAt(level, cable.x, cable.y), floor + 4);
  const light = view.light.at((ROWS / 2) * COLUMNS + COLUMNS / 2, depth, 0.1);
  const hang = (z: number): Point3 => {
    const swing = Math.sin(time * 1.3 + cable.phase) * (top - z) * 0.05;
    return { x: cable.x + swing, y: cable.y + swing * 0.6, z };
  };

  const end = hang(floor + END_HEIGHT);
  drawSegment(view, hang(top), hang(floor + END_HEIGHT + 0.12), RUBBER, 0.45 + light);
  drawSegment(view, hang(floor + END_HEIGHT + 0.12), end, COPPER, 0.8);
  if (cable.state === "off") return;
  const isLive = cable.state === "live";
  drawPoint(view, end, "*", isLive ? LIGHTNING : WARNING_SPARK, 1);
  drawRing(view, cable, floor, isLive);
  if (isLive) drawLightning(view, end, floor, isCalm);
}

const RING_CORNERS = 20;

/* Everything inside this ring gets electrocuted. It is there from the first spark on. */
function drawRing(view: WorldView, cable: Cable, floor: number, isLive: boolean) {
  const corner = (index: number): Point3 => {
    const angle = (index / RING_CORNERS) * Math.PI * 2;
    const x = cable.x + Math.cos(angle) * CABLE.radius;
    const y = cable.y + Math.sin(angle) * CABLE.radius;
    return { x, y, z: floor + 0.02 };
  };
  const color = isLive ? LIGHTNING : WARNING_SPARK;
  for (let index = 0; index < RING_CORNERS; index++) {
    drawSegment(view, corner(index), corner(index + 1), color, isLive ? 0.9 : 0.55);
  }
}

const BOLTS = 6;
const CORNERS_PER_BOLT = 5;

/* Jagged lines from the end of the cable to the ring on the floor. */
function drawLightning(view: WorldView, end: Point3, floor: number, isCalm: boolean) {
  /* The bolts move a few times per second. Any faster and they would flicker. */
  const pose = isCalm ? 0 : Math.floor(view.game.time * 3);
  for (let bolt = 0; bolt < BOLTS; bolt++) {
    const angle = ((bolt + (pose % 3) / 3) / BOLTS) * Math.PI * 2;
    let from = end;
    for (let index = 1; index <= CORNERS_PER_BOLT; index++) {
      const share = index / CORNERS_PER_BOLT;
      const isLast = index === CORNERS_PER_BOLT;
      const jag = isLast ? 0 : Math.sin(index * 2.4 + bolt * 1.7 + pose) * 0.16;
      const to = {
        x: end.x + Math.cos(angle) * share * CABLE.radius - Math.sin(angle) * jag,
        y: end.y + Math.sin(angle) * share * CABLE.radius + Math.cos(angle) * jag,
        z: end.z + (floor + 0.03 - end.z) * share ** 0.6,
      };
      drawSegment(view, from, to, LIGHTNING, 1);
      from = to;
    }
  }
}

/* From the player's left hand to where the plug is stuck. */
export function drawHookCable({ screen, camera }: WorldView, end: Point3) {
  const { depth, column } = project(camera, end);
  if (depth < NEAR_LIMIT) return;
  const target = { x: column, y: rowAtHeight(camera, end.z, depth) };
  const hand = { x: COLUMNS * 0.3, y: ROWS + 2 };
  const length = Math.hypot(target.x - hand.x, target.y - hand.y);
  for (let index = 0; index < length; index++) {
    const share = index / length;
    const sag = Math.sin(share * Math.PI) * 2.5;
    const x = Math.round(hand.x + (target.x - hand.x) * share);
    const y = Math.round(hand.y + (target.y - hand.y) * share + sag);
    screen.drawOver(x, y, "█", ETHERNET);
    /* Closer to the hand it is thicker. */
    if (share < 0.35) screen.drawOver(x + 1, y, "█", ETHERNET);
  }
}
