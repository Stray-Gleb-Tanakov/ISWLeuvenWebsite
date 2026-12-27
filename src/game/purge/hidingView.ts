/* What somebody sees who hides in a locker: the inside of a steel door, and the room through five slits. */

import { angleTo, distanceBetween, normalizeAngle } from "./geometry";
import { lockerDoorShut, lookInLocker } from "./hiding";
import { glareOf } from "./dayShiftLook";
import { COLUMNS, ROWS, type Color, type Screen } from "./screen";
import type { Game } from "./types";
import { hashTile } from "./walls";

/* In cells, around the middle of the door. */
const SLITS = { count: 5, first: -36, apart: 17, height: 8, halfWidth: 92 };
const EDGE = 2;
/* When the player turns their head, the door stays where it is. */
const COLUMNS_PER_RADIAN = 150;
const ROWS_PER_SLOPE = 62;
const STEEL: Color = [84, 104, 112];
const LAMP: Color = [255, 208, 134];
const DARK = 0.045;
/* How far the light of a lamp gets along the door, in rows. */
const LAMP_REACH = 95;

/* 0 in a slit, up to 1 on its edge, and more than 1 on the door. */
function fromSlit(column: number, row: number): number {
  const slit = Math.round((row - SLITS.first) / SLITS.apart);
  if (slit < 0 || slit >= SLITS.count) return 9;
  const down = Math.abs(row - SLITS.first - slit * SLITS.apart) - SLITS.height / 2;
  const beside = Math.abs(column) - SLITS.halfWidth;
  return Math.max(0, down, beside * 0.62) / EDGE;
}

export function drawHiding(screen: Screen, game: Game) {
  const shut = lockerDoorShut(game);
  if (shut <= 0) return;
  const { turn, pitch } = lookInLocker(game);
  const middleColumn = COLUMNS / 2 - turn * COLUMNS_PER_RADIAN;
  const middleRow = ROWS / 2 + pitch * ROWS_PER_SLOPE;
  /* The lamp outside lights up the edges of the slits. */
  const lamp = brightestLamp(game);
  const lampColumn = COLUMNS / 2 + lamp.turn * COLUMNS_PER_RADIAN;
  /* It swings shut from one side. */
  const covered = shut * COLUMNS;
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < covered; column++) {
      const cell = row * COLUMNS + column;
      const distance = fromSlit(column - middleColumn, row - middleRow);
      if (distance <= 0) continue;
      const nearEdge = Math.max(0, 1 - distance / 4);
      const grain = 0.85 + (hashTile(column >> 1, 3) % 30) / 100;
      const light = (DARK + nearEdge * 0.12) * grain;
      const beside = Math.min(1, Math.hypot((column - lampColumn) * 0.62, row - middleRow) / LAMP_REACH);
      const glow = lamp.strength * nearEdge * nearEdge * (1 - beside) ** 1.5;
      const colorAt = (index: 0 | 1 | 2) => STEEL[index] * light + LAMP[index] * glow;
      screen.fill(cell, colorAt(0), colorAt(1), colorAt(2));
    }
  }
}

/* turn: how far to the right of the middle of the picture it is, in radians. */
function brightestLamp(game: Game): { strength: number; turn: number } {
  let brightest = { strength: 0, turn: 0 };
  const { player } = game;
  for (const robot of game.robots) {
    const glare = glareOf(game, robot);
    if (!glare) continue;
    const strength = glare.strength * Math.max(0, 1 - distanceBetween(glare, player) / 4);
    if (strength <= brightest.strength) continue;
    brightest = { strength, turn: normalizeAngle(angleTo(player, glare) - player.angle) };
  }
  return brightest;
}
