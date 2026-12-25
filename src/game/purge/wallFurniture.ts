/* Furniture that is fixed to a wall: radiators and stoves. Everything else in the game is a flat picture that
   turns towards the player. These are boxes that stay where they are, so nobody can walk around them. */

import type { Panel } from "./houseRays";
import {
  paintRadiator,
  paintRadiatorTop,
  paintStove,
  paintStoveTop,
  RADIATOR_HEIGHT,
  STOVE_HEIGHT,
} from "./houseView";
import { floorAt, isSolid, type Level, type Obstacle } from "./level";
import type { Paint } from "./walls";
import type { Game, Point } from "./types";
import { HOUSE_SCALE } from "./specialConfig";

/* In tiles: along the wall, and from the wall into the room. */
const RADIATOR = { width: 0.94, depth: 0.14 };
export const STOVE = { width: 0.62, depth: 0.58 };

interface WallFurniture {
  place: Point;
  sides: Panel[];
}

const SIDES: Point[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

/* The way to the closest wall, as an offset. */
export function closestWall(level: Level, { x, y }: Point): Point {
  const distanceTo = (side: Point) => {
    const isWall = isSolid(level, Math.floor(x) + side.x, Math.floor(y) + side.y);
    if (!isWall) return Infinity;
    const inTile = side.x !== 0 ? x - Math.floor(x) : y - Math.floor(y);
    return side.x + side.y > 0 ? 1 - inTile : inTile;
  };
  return SIDES.reduce((best, side) => (distanceTo(side) < distanceTo(best) ? side : best));
}

/* The four corners of a box against the closest wall: two at the wall, and two in the room. */
function cornersAtWall(level: Level, place: Point, width: number, depth: number) {
  const wall = closestWall(level, place);
  const alongWall = { x: -wall.y, y: wall.x };
  const tile = { x: Math.floor(place.x), y: Math.floor(place.y) };
  const wallPoint = {
    x: wall.x === 0 ? place.x : tile.x + (wall.x > 0 ? 1 : 0),
    y: wall.y === 0 ? place.y : tile.y + (wall.y > 0 ? 1 : 0),
  };
  const corner = (side: number, fromWall: number): Point => ({
    x: wallPoint.x + alongWall.x * side * (width / 2) - wall.x * fromWall,
    y: wallPoint.y + alongWall.y * side * (width / 2) - wall.y * fromWall,
  });
  return {
    leftBack: corner(-1, 0),
    leftFront: corner(-1, depth),
    rightFront: corner(1, depth),
    rightBack: corner(1, 0),
  };
}

interface BoxLook {
  width: number;
  depth: number;
  height: number;
  paint: (across: number, aboveFloor: number, isFront: boolean) => Paint;
  /* Measured from its middle. */
  paintTop: (x: number, y: number) => Paint;
}

const RADIATOR_LOOK: BoxLook = {
  ...RADIATOR,
  height: RADIATOR_HEIGHT,
  paint: paintRadiator,
  paintTop: paintRadiatorTop,
};
const STOVE_LOOK: BoxLook = {
  ...STOVE,
  height: STOVE_HEIGHT,
  paint: paintStove,
  paintTop: paintStoveTop,
};

function createBox({ level }: Game, place: Point, look: BoxLook): WallFurniture {
  const { width, depth, height, paint, paintTop } = look;
  const { leftBack, leftFront, rightFront, rightBack } = cornersAtWall(level, place, width, depth);
  const middle = { x: (leftBack.x + rightFront.x) / 2, y: (leftBack.y + rightFront.y) / 2 };
  const floor = floorAt(level, place.x, place.y);
  const side = (from: Point, to: Point, isFront: boolean): Panel => ({
    from,
    to,
    topHeight: floor + height * HOUSE_SCALE,
    paint: (across, height) => paint(across, (height - floor) / HOUSE_SCALE, isFront),
    paintLid: (x, y) => paintTop(x - middle.x, y - middle.y),
  });
  const sides = [
    side(leftFront, rightFront, true),
    side(leftBack, leftFront, false),
    side(rightFront, rightBack, false),
  ];
  return { place, sides };
}

/* A robot that sleeps like a radiator is one too, as far as anybody can see. */
export function furnitureOnTheWalls(game: Game): WallFurniture[] {
  const sleeping = game.robots.filter(({ kind, awareness }) => kind === "radiator" && awareness === "asleep");
  const radiators = [...game.props.filter(({ kind }) => kind === "radiator"), ...sleeping];
  const stoves = game.props.filter(({ kind }) => kind === "stove");
  return [
    ...radiators.map((place) => createBox(game, place, RADIATOR_LOOK)),
    ...stoves.map((place) => createBox(game, place, STOVE_LOOK)),
  ];
}

/* What nobody can walk through: a box around this point. */
export function boxAround({ x, y }: Point, width: number, depth: number): Obstacle {
  return { left: x - width / 2, right: x + width / 2, top: y - depth / 2, bottom: y + depth / 2 };
}
