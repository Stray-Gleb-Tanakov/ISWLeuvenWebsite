/* The rooms of the fourth floor: three storeys around one big shaft with a balcony on every side, and bridges
   over it. The player comes in at the top, and the lift is at the bottom. Down goes quickly, through any hole.
   Up only goes with the air that comes out of some of them, or with the lift that never stops. Every storey has
   the same walls. */

import { createRandom, shuffle } from "./geometry";
import { createLevel, setTile, tileIndex, type Fan, type Level, type Surface } from "./level";
import type { GeneratedLevel } from "./levelGenerator";
import { ATTIC, CELLAR, SHAFTS, STOREYS } from "./storeyConfig";
import { linksThroughHoles } from "./storeys";
import type { Room, RoomSide } from "./rooms";
import { GARDEN, growEverywhere, ROOMS_OF_A_STOREY, type NamedRoom } from "./storeyGarden";
import type { Point, Prop } from "./types";

/* Tiles, seen from above, on the plan of one storey. */
interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

const HALL: Area = { x: 11, y: 6, width: 15, height: 13 };
const SHAFT: Area = { x: 14, y: 9, width: 9, height: 7 };
const CORNERS: Area[] = [
  { x: 1, y: 1, width: 9, height: 11 },
  { x: 27, y: 1, width: 9, height: 11 },
  { x: 1, y: 13, width: 9, height: 11 },
  { x: 27, y: 13, width: 9, height: 11 },
];
const SIDES: Area[] = [
  { x: 11, y: 1, width: 15, height: 4 },
  { x: 11, y: 21, width: 15, height: 3 },
];
/* From the hall into every room. */
const DOORS: Area[] = [
  { x: 10, y: 8, width: 1, height: 2 },
  { x: 26, y: 8, width: 1, height: 2 },
  { x: 10, y: 15, width: 1, height: 2 },
  { x: 26, y: 15, width: 1, height: 2 },
  { x: 17, y: 5, width: 2, height: 1 },
  { x: 23, y: 19, width: 2, height: 2 },
];
/* Between the rooms. Not all of them are there on every storey. */
const MORE_DOORS: Area[] = [
  { x: 4, y: 12, width: 2, height: 1 },
  { x: 31, y: 12, width: 2, height: 1 },
  { x: 10, y: 2, width: 1, height: 2 },
  { x: 26, y: 2, width: 1, height: 2 },
  { x: 10, y: 21, width: 1, height: 2 },
  { x: 26, y: 21, width: 1, height: 2 },
];
const DOOR_CHANCE = 0.62;
const CEILING = 2.6;
const TOP_CEILING = 3.3;
const TABLE = 0.45;
const CRATE = 0.5;
const HOLE_SIZE = 2;
/* Null is an empty place. */
const ON_THE_TABLES: (Prop["kind"] | null)[] = ["microscope", "glassware", "glassware", "deadLaptop", "mug", null];
const STOOL_CHANCE = 0.55;

export function generateStoreys(seed: number): GeneratedLevel {
  const random = createRandom(seed);
  const level = createLevel(STOREYS.width, STOREYS.pitch * (STOREYS.count + 1));
  level.storeys = { count: STOREYS.count, pitch: STOREYS.pitch, rise: STOREYS.rise };
  const builder = new StoreyBuilder(level, random);
  for (let storey = 0; storey < STOREYS.count; storey++) builder.build(storey);
  builder.digHoles();
  for (let storey = 0; storey < STOREYS.count; storey++) builder.furnish(storey);
  builder.buildPaternoster();
  level.links = [...linksThroughHoles(level), ...builder.links];

  const top = STOREYS.count - 1;
  const [startRoom, exitRoom] = random() < 0.5 ? [CORNERS[0], CORNERS[3]] : [CORNERS[1], CORNERS[2]];
  /* One room on every storey still has its lamps on. */
  for (let storey = 0; storey < top; storey++) builder.light(storey, shuffle([...CORNERS, ...SIDES], random)[0]);
  builder.light(top, startRoom);
  builder.lightGreenhouses();
  const plants = growEverywhere(level, builder.named, builder.benches, random);
  return {
    level,
    start: { x: startRoom.x + 1.5, y: top * STOREYS.pitch + startRoom.y + 1.5 },
    exit: { x: exitRoom.x + exitRoom.width - 1, y: exitRoom.y + exitRoom.height - 1 },
    treasures: builder.treasures,
    fans: builder.fans,
    sealedRoom: null,
    rooms: builder.rooms,
    props: [...builder.props, ...plants],
  };
}

const tilesOf = ({ x, y, width, height }: Area): Point[] => {
  return Array.from({ length: width * height }, (_, index) => {
    return { x: x + (index % width), y: y + Math.floor(index / width) };
  });
};

const isIn = ({ x, y, width, height }: Area, point: Point): boolean => {
  return point.x >= x && point.x < x + width && point.y >= y && point.y < y + height;
};

/* One tile bigger on every side. */
const around = ({ x, y, width, height }: Area): Area => ({ x: x - 1, y: y - 1, width: width + 2, height: height + 2 });

class StoreyBuilder {
  readonly treasures: Point[] = [];
  readonly fans: Fan[] = [];
  readonly rooms: Room[] = [];
  readonly props: Prop[] = [];
  readonly links: Level["links"] = [];
  readonly named: NamedRoom[] = [];
  readonly benches: Prop[] = [];
  /* On the plan. Nothing may stand there, on any storey. */
  private readonly kept: Area[] = [];

  constructor(
    private readonly level: Level,
    private readonly random: () => number,
  ) {}

  /* A tile of the plan, on this storey. */
  private index(storey: number, { x, y }: Point): number {
    return tileIndex(this.level, x, y + storey * STOREYS.pitch);
  }

  private open(storey: number, area: Area) {
    const isTop = storey === STOREYS.count - 1;
    const floor = storey * STOREYS.rise;
    for (const tile of tilesOf(area)) {
      setTile(this.level, tile.x, tile.y + storey * STOREYS.pitch, ".");
      const index = this.index(storey, tile);
      this.level.floors[index] = floor;
      this.level.ceilings[index] = floor + (isTop ? TOP_CEILING : CEILING);
    }
  }

  build(storey: number) {
    const { random } = this;
    for (const area of [HALL, ...CORNERS, ...SIDES]) {
      this.open(storey, area);
      const { x, y, width, height } = area;
      const place = { x, y: y + storey * STOREYS.pitch, width, height, base: storey * STOREYS.rise };
      this.rooms.push({ ...place, theme: "office", openings: new Set<RoomSide>(), isIsland: false });
    }
    for (const door of DOORS) this.open(storey, door);
    for (const door of MORE_DOORS) if (random() < DOOR_CHANCE) this.open(storey, door);
    /* A bit of light at the shaft, so people see it before they are in it. */
    this.light(storey, HALL);
    for (const tile of tilesOf(around(SHAFT))) this.level.light[this.index(storey, tile)] = STOREYS.shaftLight;
  }

  light(storey: number, room: Area) {
    for (const tile of tilesOf(room)) this.level.light[this.index(storey, tile)] = STOREYS.hallLight;
  }

  /* The lamps over the seedlings are the only ones that never went out. */
  lightGreenhouses() {
    for (const { room, kind } of this.named) {
      if (kind !== "greenhouse") continue;
      for (const { x, y } of tilesOf(room)) {
        const index = tileIndex(this.level, x, y);
        this.level.light[index] = Math.max(this.level.light[index], STOREYS.greenhouseLight);
      }
    }
  }

  /* ---------- holes ---------- */

  /* storey is the upper one. */
  private digHole(storey: number, area: Area, except: (tile: Point) => boolean = () => false) {
    const { level } = this;
    const upperCeiling = level.ceilings[this.index(storey, area)];
    for (const tile of tilesOf(area)) {
      if (except(tile)) continue;
      const above = this.index(storey, tile);
      const below = this.index(storey - 1, tile);
      level.surfaces[above] = "hole";
      level.floors[above] = (storey - 1) * STOREYS.rise;
      level.ceilings[below] = upperCeiling;
    }
    this.kept.push(around(area));
  }

  digHoles() {
    const middle = { x: SHAFT.x + Math.floor(SHAFT.width / 2), y: SHAFT.y + Math.floor(SHAFT.height / 2) };
    for (let storey = 1; storey < STOREYS.count; storey++) {
      /* The bridges cross each other. */
      const isBridge = ({ x, y }: Point) => (storey % 2 === 0 ? y === middle.y : x === middle.x);
      this.digHole(storey, SHAFT, isBridge);
      for (const tile of tilesOf(SHAFT)) {
        if (isBridge(tile)) this.level.surfaces[this.index(storey, tile)] = "bridge";
      }
      const [withAir, without] = shuffle([...CORNERS], this.random).map((room) => this.pickHole(room));
      this.digHole(storey, withAir);
      this.digHole(storey, without);
      this.blowThrough(storey, withAir);
    }
  }

  /* Never at the wall, where somebody could stand behind it and not get out. */
  private pickHole({ x, y, width, height }: Area): Area {
    const pick = (from: number, size: number) => from + 2 + Math.floor(this.random() * (size - 4 - HOLE_SIZE + 1));
    return { x: pick(x, width), y: pick(y, height), width: HOLE_SIZE, height: HOLE_SIZE };
  }

  /* Big ventilators on the storey below. Whoever steps on them comes out at the top. */
  private blowThrough(storey: number, area: Area) {
    const { level } = this;
    const maxHeight = storey * STOREYS.rise + STOREYS.blowsAbove;
    for (const from of [storey - 1, storey]) {
      const top = area.y + from * STOREYS.pitch;
      const place = { left: area.x, right: area.x + area.width, back: top, front: top + area.height };
      this.fans.push({ kind: "up", area: place, maxHeight });
    }
    const edge = tilesOf(around(area)).filter((tile) => !isIn(area, tile));
    for (const tile of tilesOf(around(area))) level.light[this.index(storey - 1, tile)] = STOREYS.shaftLight;
    for (const tile of tilesOf(area)) {
      const fan = this.index(storey - 1, tile);
      level.surfaces[fan] = "fan";
      for (const landing of edge) this.links.push({ from: fan, to: this.index(storey, landing), forRobots: false });
    }
  }

  /* ---------- furniture ---------- */

  /* Four rooms, and in every one of them somebody did something else. */
  furnish(storey: number) {
    const kinds = shuffle([...ROOMS_OF_A_STOREY], this.random);
    CORNERS.forEach((room, index) => {
      const kind = kinds[index];
      if (kind === "greenhouse" || kind === "laboratory") this.putTables(storey, room, kind);
      if (kind === "store") this.pileCrates(storey, room);
      if (kind === "archive") this.standRacks(storey, room);
      this.named.push({ room: this.inLevel(storey, room), kind });
    });
    for (const room of SIDES) {
      this.putBenches(storey, room);
      this.named.push({ room: this.inLevel(storey, room), kind: "laboratory" });
    }
    this.named.push({ room: this.inLevel(storey, HALL), kind: "hall" });
  }

  private inLevel(storey: number, area: Area): Area {
    return { ...area, y: area.y + storey * STOREYS.pitch };
  }

  private isFree(tile: Point): boolean {
    const isAtHole = this.kept.some((area) => isIn(area, tile));
    const isAtDoor = [...DOORS, ...MORE_DOORS].some((door) => isIn(around(door), tile));
    return !isAtHole && !isAtDoor;
  }

  private raise(storey: number, tile: Point, height: number, surface: Surface) {
    const index = this.index(storey, tile);
    this.level.floors[index] = storey * STOREYS.rise + height;
    this.level.surfaces[index] = surface;
  }

  private put(storey: number, kind: Prop["kind"], x: number, y: number, angle?: number) {
    this.props.push({ kind, x, y: y + storey * STOREYS.pitch, angle });
  }

  private putTables(storey: number, { x, y, width, height }: Area, kind: "greenhouse" | "laboratory") {
    for (let row = y + 2; row < y + height - 2; row += 3) {
      for (let column = x + 2; column < x + width - 3; column += 3) {
        const tiles = [{ x: column, y: row }, { x: column + 1, y: row }];
        if (!tiles.every((tile) => this.isFree(tile))) continue;
        for (const tile of tiles) this.raise(storey, tile, TABLE, "table");
        if (kind === "greenhouse") this.growSeedlings(storey, column + 1, row + 0.5);
        else this.leaveWork(storey, column, row);
      }
    }
  }

  private growSeedlings(storey: number, x: number, y: number) {
    this.put(storey, "growBench", x, y, Math.PI / 2);
    this.benches.push(this.props[this.props.length - 1]);
    this.benches[this.benches.length - 1].isEmpty = this.random() < GARDEN.brokenLamps;
  }

  /* On a table of two tiles, and next to it, on the side where somebody can sit. */
  private leaveWork(storey: number, x: number, y: number, hasWallBehind = false) {
    const { random } = this;
    const [left, right] = shuffle([...ON_THE_TABLES], random);
    if (left) this.put(storey, left, x + 0.35 + random() * 0.3, y + 0.35 + random() * 0.3);
    if (right) this.put(storey, right, x + 1.35 + random() * 0.3, y + 0.35 + random() * 0.3);
    const stoolY = hasWallBehind ? y - 0.3 : y + 1.3;
    if (random() < STOOL_CHANCE) this.put(storey, "stool", x + 0.4 + random() * 1.2, stoolY);
  }

  /* The rooms in between are narrow: only along the wall that has no door. */
  private putBenches(storey: number, { x, y, width, height }: Area) {
    const row = y < HALL.y ? y : y + height - 1;
    for (let column = x + 1; column < x + width - 2; column += 3) {
      const tiles = [{ x: column, y: row }, { x: column + 1, y: row }];
      if (!tiles.every((tile) => this.isFree(tile))) continue;
      for (const tile of tiles) this.raise(storey, tile, TABLE, "table");
      this.leaveWork(storey, column, row, row !== y);
    }
  }

  private pileCrates(storey: number, { x, y, width, height }: Area) {
    const corner = { x: x + width - 4, y: y + height - 4 };
    [[1, 2, 3], [1, 1, 2]].forEach((crates, row) => {
      crates.forEach((count, column) => {
        const tile = { x: corner.x + column, y: corner.y + row };
        if (!this.isFree(tile)) return;
        this.raise(storey, tile, count * CRATE, "crate");
        if (count === 3) this.treasures.push({ x: tile.x, y: tile.y + storey * STOREYS.pitch });
      });
    });
  }

  private standRacks(storey: number, { x, y, width, height }: Area) {
    for (let column = x + 2; column < x + width - 1; column += 3) {
      for (let row = y + 2; row < y + height - 2; row++) {
        const tile = { x: column, y: row };
        if (!this.isFree(tile) || row === y + Math.floor(height / 2)) continue;
        setTile(this.level, tile.x, tile.y + storey * STOREYS.pitch, "#");
        this.level.surfaces[this.index(storey, tile)] = "cabinet";
      }
    }
  }

  /* ---------- the lift that never stops ---------- */

  buildPaternoster() {
    const { level } = this;
    const openTile = (x: number, y: number, floor: number, light: number) => {
      setTile(level, x, y, ".");
      const index = tileIndex(level, x, y);
      level.floors[index] = floor;
      level.ceilings[index] = floor + SHAFTS.cabinHeight;
      level.light[index] = light;
      level.surfaces[index] = "cabin";
    };
    for (let storey = 0; storey < STOREYS.count; storey++) {
      for (const x of [SHAFTS.up, SHAFTS.down]) {
        openTile(x, SHAFTS.y + storey * STOREYS.pitch, storey * STOREYS.rise, SHAFTS.light);
      }
      if (storey === 0) continue;
      const inFront = (x: number, at: number) => this.index(at, { x, y: SHAFTS.y - 1 });
      this.links.push({ from: inFront(SHAFTS.up, storey - 1), to: inFront(SHAFTS.up, storey), forRobots: false });
      this.links.push({ from: inFront(SHAFTS.down, storey), to: inFront(SHAFTS.down, storey - 1), forRobots: false });
    }
    /* Over the top, and under the bottom. Both are behind the storeys on the map. */
    for (const { y, floor } of [ATTIC, CELLAR]) {
      for (let x = SHAFTS.up; x <= SHAFTS.down; x++) openTile(x, y, floor, ATTIC.light);
    }
    openTile(ATTIC.rider.x, ATTIC.rider.y, ATTIC.floor, ATTIC.light);
    this.props.push({ kind: "rider", x: ATTIC.rider.x + 0.5, y: ATTIC.rider.y + 0.62, angle: -Math.PI / 2 });
  }
}
