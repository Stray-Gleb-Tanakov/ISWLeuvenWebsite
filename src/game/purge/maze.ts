/* A maze without dead ends. It's a grid of cells with walls between them, and some of the cells belong
   together: those are rooms. Which holes are made in the walls is decided here, canteenPlan.ts builds the rest. */

import { shuffle } from "./geometry";

export interface Cell {
  column: number;
  row: number;
}

/* A room, in cells. */
export interface Block extends Cell {
  columns: number;
  rows: number;
}

/* In the wall between two cells. from is the one in the west or in the north. */
export interface Hole {
  from: Cell;
  to: Cell;
}

export const isInBlock = ({ column, row, columns, rows }: Block, cell: Cell): boolean => {
  const isInColumns = cell.column >= column && cell.column < column + columns;
  return isInColumns && cell.row >= row && cell.row < row + rows;
};

export class Maze {
  readonly holes: Hole[] = [];
  /* Every wall between two cells that aren't in the same room. */
  private readonly walls: Hole[] = [];

  constructor(
    private readonly columns: number,
    rows: number,
    private readonly rooms: Block[],
    private readonly random: () => number,
  ) {
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const from = { column, row };
        if (column + 1 < columns) this.addWall({ from, to: { column: column + 1, row } });
        if (row + 1 < rows) this.addWall({ from, to: { column, row: row + 1 } });
      }
    }
  }

  private addWall(wall: Hole) {
    if (this.placeOf(wall.from) !== this.placeOf(wall.to)) this.walls.push(wall);
  }

  /* All cells of a room are the same place. */
  placeOf(cell: Cell): number {
    const room = this.rooms.findIndex((block) => isInBlock(block, cell));
    return room >= 0 ? -1 - room : cell.row * this.columns + cell.column;
  }

  dig(shortcutChance: number) {
    this.reachEverything();
    this.openDeadEnds();
    for (const wall of this.walls) {
      if (!this.holes.includes(wall) && this.random() < shortcutChance) this.holes.push(wall);
    }
  }

  /* From place to place, back to the last one with a wall to break when there's nothing new next to it. That makes
     long corridors with many corners. */
  private reachEverything() {
    const route = [this.placeOf(this.rooms[0])];
    const reached = new Set(route);
    while (route.length > 0) {
      const place = route[route.length - 1];
      const next = shuffle(this.wallsOf(place), this.random).find((wall) => {
        return !reached.has(this.otherSide(wall, place));
      });
      if (!next) {
        route.pop();
        continue;
      }
      const added = this.otherSide(next, place);
      this.holes.push(next);
      reached.add(added);
      route.push(added);
    }
  }

  /* Whatever has only one way in gets another one, to somewhere else. */
  private openDeadEnds() {
    const places = new Set(this.walls.flatMap(({ from, to }) => [this.placeOf(from), this.placeOf(to)]));
    for (const place of places) {
      const open = this.holesOf(place);
      if (open.length > 1) continue;
      const known = open.map((hole) => this.otherSide(hole, place));
      const others = shuffle(this.wallsOf(place), this.random).filter((wall) => {
        return !known.includes(this.otherSide(wall, place));
      });
      /* Two dead ends next to each other solve each other's problem. */
      const best = others.find((wall) => this.holesOf(this.otherSide(wall, place)).length === 1);
      const wall = best ?? others[0];
      if (wall) this.holes.push(wall);
    }
  }

  private isBeside({ from, to }: Hole, place: number): boolean {
    return this.placeOf(from) === place || this.placeOf(to) === place;
  }

  private otherSide({ from, to }: Hole, place: number): number {
    return this.placeOf(from) === place ? this.placeOf(to) : this.placeOf(from);
  }

  private wallsOf = (place: number) => this.walls.filter((wall) => this.isBeside(wall, place));

  holesOf = (place: number) => this.holes.filter((hole) => this.isBeside(hole, place));
}
