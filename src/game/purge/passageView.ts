/* Lift doors that close over the whole picture, and the dark in between two places. */

import { FLOOR_COUNT } from "./config";
import { liftDoorsShut, passageDarkness } from "./passage";
import { isOnDigit } from "./pixelDigits";
import { COLUMNS, dimScreen, ROWS, type Color, type Screen } from "./screen";
import type { Game } from "./types";
import { hashTile } from "./walls";

const STEEL: Color = [118, 126, 134];
const RUBBER: Color = [14, 15, 18];
const PAINT: Color = [206, 164, 60];
const HALF = COLUMNS / 2;
/* The number of the floor is painted over both doors, so it only fits together when they're shut. */
const NUMBER = { left: HALF - 24, width: 48, top: 30, height: 50 };
const STRIPES_FROM = ROWS - 9;

export function drawPassage(screen: Screen, game: Game) {
  const shut = liftDoorsShut(game);
  /* The one below the last floor doesn't have a number. */
  if (shut > 0) drawLiftDoors(screen, game.herRoom ? null : game.floor, shut);
  const darkness = passageDarkness(game);
  if (darkness > 0) dimScreen(screen, 1 - darkness);
}

function drawLiftDoors(screen: Screen, floor: number | null, shut: number) {
  const covered = Math.round(HALF * shut);
  for (let row = 0; row < ROWS; row++) {
    for (let step = 0; step < covered; step++) {
      /* Counted from the edge where the doors meet, so the picture moves along with them. */
      const fromEdge = covered - 1 - step;
      paintDoor(screen, row * COLUMNS + step, HALF - 1 - fromEdge, row, floor);
      paintDoor(screen, row * COLUMNS + COLUMNS - 1 - step, HALF + fromEdge, row, floor);
    }
  }
}

/* column is where this piece is when the doors are shut. */
function paintDoor(screen: Screen, cell: number, column: number, row: number, floor: number | null) {
  const [red, green, blue] = colorOfDoor(column, row, floor);
  screen.fill(cell, red, green, blue);
  screen.depths[cell] = 0;
}

function colorOfDoor(column: number, row: number, floor: number | null): Color {
  const fromEdge = column < HALF ? HALF - 1 - column : column - HALF;
  if (fromEdge < 2) return RUBBER;
  /* The lamp in the ceiling is on, and it isn't a strong one. */
  const light = 0.62 - (row / ROWS) * 0.28 - (fromEdge / HALF) * 0.16;
  const isStripe = row >= STRIPES_FROM && Math.floor((column + row * 1.6) / 9) % 2 === 0;
  if (isStripe) return shade(PAINT, light * 0.8);
  const isUnderStripes = row >= STRIPES_FROM;
  if (isUnderStripes) return shade(RUBBER, 1);

  const across = (column - NUMBER.left) / NUMBER.width;
  const down = (row - NUMBER.top) / NUMBER.height;
  const isNumber = floor !== null && isOnDigit(Math.min(FLOOR_COUNT, floor) + 1, across, down);
  const grain = (hashTile(Math.floor(column / 2), 5) % 100) / 100;
  /* Somebody with a trolley comes by here every day. */
  const isScratch = hashTile(Math.floor(column / 7), row) % 90 === 0;
  if (isNumber && !isScratch) return shade(PAINT, light * (0.86 + grain * 0.14));
  return shade(STEEL, light * (0.8 + grain * 0.2) * (isScratch ? 1.35 : 1));
}

const shade = ([red, green, blue]: Color, light: number): Color => [red * light, green * light, blue * light];
