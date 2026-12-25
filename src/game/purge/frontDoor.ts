/* The front door of an apartment block while it opens: two leaves that swing away from the player, and what is
   behind them. Everything here is measured in the wall the door is in: across from left to right, and into
   the wall. */

import { heightAtRow, type Camera } from "./camera";
import type { Color } from "./screen";
import { plain, type Paint } from "./walls";

/* Its two sides, as shares of a tile. The leaves meet in the middle. */
export const FRONT_DOOR = { left: 0.2, right: 0.8 };
const LEAF = (FRONT_DOOR.right - FRONT_DOOR.left) / 2;
/* How far away the wall or the snow behind the door seems to be. */
const BEYOND = 1.3;

/* Where the player's look goes through the doorway. */
export interface DoorwayRay {
  camera: Camera;
  row: number;
  /* As far as the wall. */
  distance: number;
  across: number;
  /* How much the look moves to the right, and into the wall, with every tile. */
  sideways: number;
  inwards: number;
}

/* The same directions that acrossTile() in world.ts counts in. */
export function lookThrough(ray: { directionX: number; directionY: number; isVerticalSide: boolean }) {
  const { directionX, directionY, isVerticalSide } = ray;
  if (isVerticalSide) {
    const sideways = directionY > 0 ? -directionX : directionX;
    return { sideways, inwards: Math.abs(directionY) };
  }
  const sideways = directionX < 0 ? -directionY : directionY;
  return { sideways, inwards: Math.abs(directionX) };
}

interface DoorwayLook {
  angle: number;
  /* In the level. */
  floor: number;
  doorHeight: number;
  /* across is where this piece is when the door is shut. */
  paintLeaf: (across: number, aboveFloor: number) => Paint;
  paintBeyond: (aboveFloor: number) => Paint;
}

/* Null where there is no doorway, only the wall around it. */
export function paintDoorway(ray: DoorwayRay, look: DoorwayLook): Paint | null {
  const { camera, row, distance, across } = ray;
  const { angle, floor, doorHeight, paintLeaf, paintBeyond } = look;
  const heightAt = (tiles: number) => heightAtRow(camera, row, tiles) - floor;
  const isInDoorway = across > FRONT_DOOR.left && across < FRONT_DOOR.right && heightAt(distance) < doorHeight;
  if (!isInDoorway) return null;

  const leaf = findLeaf(ray, angle);
  if (leaf) {
    const height = heightAt(distance + leaf.behind);
    if (height > 0 && height < doorHeight) {
      const paint = paintLeaf(leaf.across, height);
      /* It turns out of the light. */
      return { ...paint, brightness: paint.brightness * (1 - Math.sin(angle) * 0.45) };
    }
  }
  return paintBeyond(heightAt(distance + BEYOND / Math.max(0.2, ray.inwards)));
}

/* Which leaf the look runs into, how far behind the wall, and where on the leaf. */
function findLeaf({ across, sideways, inwards }: DoorwayRay, angle: number) {
  const slope = (sideways / Math.max(0.01, inwards)) * Math.sin(angle);
  const onLeft = (across - FRONT_DOOR.left) / (Math.cos(angle) - slope);
  const onRight = (FRONT_DOOR.right - across) / (Math.cos(angle) + slope);
  const behind = (onLeaf: number) => (onLeaf * Math.sin(angle)) / Math.max(0.01, inwards);
  const hits = [
    { onLeaf: onLeft, across: FRONT_DOOR.left + onLeft },
    { onLeaf: onRight, across: FRONT_DOOR.right - onRight },
  ].filter(({ onLeaf }) => onLeaf >= 0 && onLeaf <= LEAF);
  if (hits.length === 0) return null;
  const [closest] = hits.sort((first, second) => first.onLeaf - second.onLeaf);
  return { across: closest.across, behind: behind(closest.onLeaf) };
}

/* ---------- what is behind it ---------- */

const PLASTER: Color = [176, 172, 158];
const FLOOR: Color = [70, 66, 62];

/* The painted wall of the stairs. */
export function paintHallBeyond(houseColor: Color, aboveFloor: number): Paint {
  if (aboveFloor < 0) return plain("█", FLOOR, 0.5);
  const isPainted = aboveFloor < 0.62;
  return plain("█", isPainted ? houseColor : PLASTER, isPainted ? 0.42 : 0.5);
}
