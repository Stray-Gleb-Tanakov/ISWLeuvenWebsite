/* Apartment blocks as they stand in a level: how big they are, where their front doors are, and putting
   them on the ground. Used for the courtyard, and for the walk home in the morning. */

import { setTile, tileIndex, type Level, type Surface } from "./level";
import type { House, Point } from "./types";
import { FLATS, PANELKI } from "./specialConfig";

/* One entrance with the apartments around it. */
export const SECTION_WIDTH = 7;
export const HOUSE_LENGTH = SECTION_WIDTH * PANELKI.entrances;
export const HOUSE_DEPTH = 4;

export type HousePlan = Pick<House, "number" | "left" | "top" | "front">;

export const isLengthways = (front: House["front"]) => front === "north" || front === "south";

/* How many tiles it covers from west to east, and from north to south. */
export function sizeOfHouse({ front }: Pick<House, "front">) {
  return isLengthways(front)
    ? { width: HOUSE_LENGTH, depth: HOUSE_DEPTH }
    : { width: HOUSE_DEPTH, depth: HOUSE_LENGTH };
}

/* The way somebody looks who comes out of the front door. */
export const FRONT_ANGLES: Record<House["front"], number> = {
  east: 0,
  south: Math.PI / 2,
  west: Math.PI,
  north: -Math.PI / 2,
};
/* How far in front of the door the player stands. */
const IN_FRONT = 0.6;

/* With its front doors, from the left to the right for somebody who looks at the house. */
export function createHouse(plan: HousePlan): House {
  const { left, top, front } = plan;
  const entrances = Array.from({ length: PANELKI.entrances }, (_, entrance): Point => {
    const fromLeft = (entrance + 0.5) * SECTION_WIDTH;
    switch (front) {
      case "south":
        return { x: left + fromLeft, y: top + HOUSE_DEPTH + IN_FRONT };
      case "north":
        return { x: left + HOUSE_LENGTH - fromLeft, y: top - IN_FRONT };
      case "west":
        return { x: left - IN_FRONT, y: top + fromLeft };
      case "east":
        return { x: left + HOUSE_DEPTH + IN_FRONT, y: top + HOUSE_LENGTH - fromLeft };
    }
  });
  return { ...plan, entrances };
}

/* The roof is straight, also where the ground isn't. */
export function buildHouse(level: Level, house: House) {
  const { left, top, entrances } = house;
  const [, middle] = entrances;
  const ground = level.floors[tileIndex(level, middle.x, middle.y)];
  const roof = ground + FLATS.floors * FLATS.floorHeight;
  buildBlock(level, { left, top, ...sizeOfHouse(house) }, roof, "house");
}

export interface Block {
  left: number;
  top: number;
  width: number;
  depth: number;
}

/* roof is its height in the level, not above the ground. */
export function buildBlock(level: Level, block: Block, roof: number, surface: Surface) {
  const { left, top, width, depth } = block;
  for (let y = top; y < top + depth; y++) {
    for (let x = left; x < left + width; x++) {
      const index = tileIndex(level, x, y);
      setTile(level, x, y, "#");
      level.floors[index] = roof;
      level.surfaces[index] = surface;
    }
  }
}
