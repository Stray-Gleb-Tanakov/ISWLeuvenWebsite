/* Wherever the ICE goes, everything around it freezes over: the carpet, and the walls up to where it reaches.
   It stays white for a while, so the player can see where it has been. */

import { columnDirection, type Camera } from "./camera";
import { grainAt, iceGrain } from "./iceGrain";
import { theIce } from "./iceWall";
import { floorAt } from "./level";
import { COLUMNS, packColor, ROWS, unpackColor, type Color, type Screen } from "./screen";
import type { Game } from "./types";

const PER_TILE = 4;
const REACHES = 1.75;
/* In seconds. */
const STAYS = 45;
const FADES_EVERY = 0.25;
/* Nobody sees it from further away. */
const FURTHEST = 9;
const HIGHEST = 1.35;
const FROST: Color = [168, 184, 194];
/* It's never as white as paper: the light still has to come from somewhere. */
const STRONGEST = 0.62;

export class CreepingFrost {
  private cold = new Float32Array(0);
  private width = 0;
  private level: Game["level"] | null = null;
  private sinceFading = 0;
  private isAnywhere = false;

  update(game: Game, seconds: number) {
    const ice = theIce(game);
    if (this.level !== game.level) {
      this.level = game.level;
      this.isAnywhere = false;
      this.width = game.level.width * PER_TILE;
      this.cold = new Float32Array(ice ? this.width * game.level.height * PER_TILE : 0);
    }
    if (ice) this.freezeAround(game, ice.x, ice.y);
    if (!this.isAnywhere) return;
    this.sinceFading += seconds;
    if (this.sinceFading < FADES_EVERY) return;
    const lost = this.sinceFading / STAYS;
    this.sinceFading = 0;
    for (let spot = 0; spot < this.cold.length; spot++) this.cold[spot] = Math.max(0, this.cold[spot] - lost);
  }

  private freezeAround({ level }: Game, x: number, y: number) {
    if (this.cold.length === 0) this.cold = new Float32Array(this.width * level.height * PER_TILE);
    this.isAnywhere = true;
    const reach = REACHES * PER_TILE;
    const middleX = x * PER_TILE;
    const middleY = y * PER_TILE;
    const last = level.height * PER_TILE - 1;
    for (let row = Math.max(0, Math.floor(middleY - reach)); row <= Math.min(last, middleY + reach); row++) {
      for (let column = Math.max(0, Math.floor(middleX - reach)); column <= middleX + reach; column++) {
        if (column >= this.width) break;
        const away = Math.hypot(column + 0.5 - middleX, row + 0.5 - middleY) / reach;
        const spot = row * this.width + column;
        if (away < 1) this.cold[spot] = Math.max(this.cold[spot], Math.min(1, (1 - away) * 1.7));
      }
    }
  }

  /* On top of the rooms, before anything is put into them. */
  draw(screen: Screen, camera: Camera, game: Game) {
    if (!this.isAnywhere || this.level !== game.level) return;
    const { clouds, cracks } = iceGrain();
    for (let column = 0; column < COLUMNS; column++) {
      const { x: directionX, y: directionY } = columnDirection(camera, column);
      for (let row = 0; row < ROWS; row++) {
        const cell = row * COLUMNS + column;
        const depth = screen.depths[cell];
        if (depth > FURTHEST) continue;
        /* A bit back, so that walls count as a part of the room in front of them. */
        const x = camera.x + directionX * (depth - 0.03);
        const y = camera.y + directionY * (depth - 0.03);
        const cold = this.cold[((y * PER_TILE) | 0) * this.width + ((x * PER_TILE) | 0)];
        if (!(cold > 0)) continue;
        const height = camera.z + camera.slopes[row] * depth - floorAt(game.level, x, y);
        if (height > HIGHEST) continue;
        const isFloor = height < 0.03;
        const along = isFloor ? x * 0.8 : (x + y) * 0.8;
        const across = isFloor ? y * 0.8 : height * 0.9 + 0.1;
        const [placeX, placeZ] = [along - 2 * Math.floor(along / 2) - 1, across - 2 * Math.floor(across / 2)];
        const higherUp = isFloor ? 1 : 1 - (height / HIGHEST) * 0.75;
        const grown = cold * higherUp + grainAt(clouds, placeX, placeZ) * 0.5 - 0.42;
        const crystals = grainAt(cracks, placeX, placeZ) * 0.25;
        const share = Math.min(STRONGEST, Math.max(0, grown + (grown > -0.12 ? crystals : 0)));
        if (share <= 0) continue;
        screen.ink[cell] = whiter(screen.ink[cell], share);
        screen.paper[cell] = whiter(screen.paper[cell], share);
      }
    }
  }
}

/* As bright as before, only less of its own colour, and a bit more light comes back from it. */
function whiter(packed: number, share: number): number {
  const [red, green, blue] = unpackColor(packed);
  const light = Math.min(1, (Math.max(red, green, blue) / 255) * 1.35 + 0.008);
  const mix = (from: number, to: number) => from + (to * light - from) * share;
  return packColor(mix(red, FROST[0]), mix(green, FROST[1]), mix(blue, FROST[2]));
}
