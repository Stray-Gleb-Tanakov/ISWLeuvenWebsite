/* The map in a stairwell: the house as somebody would draw it, with nine floors on top of each other. It
   shows what can be seen from outside, and which doors the player has already tried.

   Yellow: a light. Crossed out: tried. Only a frame: open. Pink frame: the player's own door. */

import { DOORS_PER_STOREY, flatAt, houseOf } from "./flats";
import { HOUSE_COLORS } from "./houseFront";
import { currentStorey } from "./panelki";
import { isOnDigit } from "./pixelDigits";
import { COLUMNS, ROWS, type Color, type Screen } from "./screen";
import type { Flat, Game } from "./types";
import { PANELKI } from "./specialConfig";

const BACKGROUND: Color = [8, 12, 10];
const HERE: Color = [44, 60, 52];
const NUMBER: Color = [150, 158, 150];
const NUMBER_HERE: Color = [255, 255, 255];
const LIGHT: Color = [255, 206, 120];
const DARK: Color = [44, 54, 74];
const TRIED: Color = [168, 72, 64];
const OWN_DOOR: Color = [255, 110, 190];

const STOREY_ROWS = 12;
const DOOR = { width: 17, height: 8, distance: 25 };
const DIGIT = { width: 8, height: 7 };
const PANEL = { width: 98, margin: 5, roof: 3 };
const FRAME = 2;

export function drawHouseMap(screen: Screen, game: Game) {
  const panelki = game.panelki!;
  const stairwell = panelki.stairwell!;
  const left = Math.floor((COLUMNS - PANEL.width) / 2);
  const top = ROWS - PANELKI.storeys * STOREY_ROWS - 2;
  fill(screen, left, top - PANEL.roof, PANEL.width, PANEL.roof, HOUSE_COLORS[houseOf(stairwell)]);
  fill(screen, left, top, PANEL.width, ROWS, BACKGROUND);

  for (let storey = 0; storey < PANELKI.storeys; storey++) {
    const row = top + (PANELKI.storeys - 1 - storey) * STOREY_ROWS;
    const isHere = storey === currentStorey(game);
    if (isHere) fill(screen, left, row, PANEL.width, STOREY_ROWS, HERE);
    drawDigit(screen, left + PANEL.margin, row + 2, storey + 1, isHere ? NUMBER_HERE : NUMBER);
    for (let side = 0; side < DOORS_PER_STOREY; side++) {
      const flat = flatAt(panelki, stairwell, storey, side);
      const doorLeft = left + PANEL.margin + DIGIT.width + 8 + side * DOOR.distance;
      if (flat) drawDoor(screen, doorLeft, row + 2, flat, isHere ? HERE : BACKGROUND, isOwn(game, flat));
    }
  }
}

function isOwn({ isNewHere, panelki }: Game, flat: Flat): boolean {
  return flat.kind === "home" && !isNewHere && panelki!.hasSeenOwnDoor;
}

function drawDoor(
  screen: Screen,
  left: number,
  top: number,
  flat: Flat,
  behind: Color,
  isOwnDoor: boolean,
) {
  const { width, height } = DOOR;
  const color = flat.isLit ? LIGHT : DARK;
  fill(screen, left, top, width, height, isOwnDoor ? OWN_DOOR : color);
  const isFrameOnly = flat.door === "open";
  if (isOwnDoor || isFrameOnly) {
    const inside = isFrameOnly ? behind : color;
    fill(screen, left + FRAME, top + 1, width - FRAME * 2, height - 2, inside);
  }
  const isTried = flat.nextStep > 0 && !flat.isLit && !isFrameOnly;
  if (isTried) crossOut(screen, left, top);
}

function crossOut(screen: Screen, left: number, top: number) {
  const { width, height } = DOOR;
  for (let row = 0; row < height; row++) {
    const along = Math.round((row / (height - 1)) * (width - FRAME));
    fill(screen, left + along, top + row, FRAME, 1, TRIED);
    fill(screen, left + width - FRAME - along, top + row, FRAME, 1, TRIED);
  }
}

function drawDigit(screen: Screen, left: number, top: number, digit: number, color: Color) {
  for (let row = 0; row < DIGIT.height; row++) {
    for (let column = 0; column < DIGIT.width; column++) {
      const across = (column + 0.5) / DIGIT.width;
      const down = (row + 0.5) / DIGIT.height;
      if (isOnDigit(digit, across, down)) fill(screen, left + column, top + row, 1, 1, color);
    }
  }
}

function fill(screen: Screen, left: number, top: number, width: number, height: number, color: Color) {
  for (let row = Math.max(0, top); row < Math.min(ROWS, top + height); row++) {
    for (let column = left; column < left + width; column++) {
      screen.draw(column, row, "█", color, 1, 1);
    }
  }
}
