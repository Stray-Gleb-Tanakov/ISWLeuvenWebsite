/* Sets up the second floor when its rooms are there: what the Lunch Breaks have swallowed, the copiers, the stack of
   servers in the middle of its room, and the cables between them. */

import { CANTEEN_FLOOR, COPIER } from "./canteenConfig";
import { countStepsTo, shuffle, stepsAt } from "./geometry";
import { isSolid } from "./level";
import type { GeneratedLevel } from "./levelGenerator";
import { stackIn } from "./canteenPlan";
import type { Room } from "./rooms";
import type { Belly, Game, Point, Prop } from "./types";
import { hangOnWall, isFreeSpot, wallSpots } from "./wallSpots";

export const isCanteen = (floor: number): boolean => floor === CANTEEN_FLOOR;

/* Before anything else, because it takes up most of its room. */
export function putUpStack(game: Game, generated: GeneratedLevel) {
  game.props.push({ kind: "serverStack", ...middleOfStack(generated), angle: 0 });
}

export function furnishCanteen(game: Game, generated: GeneratedLevel) {
  const { rooms } = generated;
  const stack = middleOfStack(generated);
  for (const room of rooms.filter(({ theme }) => theme === "copyRoom")) placeCopier(game, room);
  fillBellies(game);
  layCables(game, stack);
}

function middleOfStack({ rooms }: GeneratedLevel): Point {
  const { x, y, width, height } = stackIn(rooms.find(({ theme }) => theme === "servers")!);
  return { x: x + width / 2, y: y + height / 2 };
}

/* ---------- what they have swallowed ---------- */

/* The fuses first. */
const SWALLOWED: Belly[] = ["fuse", "fuse", "shredder", "leftovers"];

function fillBellies(game: Game) {
  const guests = shuffle(game.robots.filter(({ kind }) => kind === "lunch"), game.random);
  guests.forEach((robot, index) => {
    robot.belly = SWALLOWED[Math.min(index, SWALLOWED.length - 1)];
  });
  game.fusesNeeded = guests.filter(({ belly }) => belly === "fuse").length;
}

/* ---------- copiers ---------- */

function placeCopier(game: Game, { x, y, width, height }: Room) {
  const { level, random, time, props } = game;
  const isInRoom = (spot: Point) => spot.x > x && spot.x < x + width && spot.y > y && spot.y < y + height;
  const inRoom = wallSpots(level).filter(isInRoom);
  const free = inRoom.filter((spot) => isFreeSpot(game, spot, COPIER.elbowRoom));
  const choices = free.length > 0 ? free : inRoom;
  const spot = choices[Math.floor(random() * choices.length)];
  if (!spot) return;
  const printsAt = time + COPIER.first + random() * COPIER.pauseSpread;
  props.push({ ...hangOnWall("copier", spot, COPIER.toWall), printsAt });
}

/* ---------- cables ---------- */

const WAYS: Point[] = [
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 0, y: -1 },
];

/* From every copier back to the servers, along the shortest way. Whoever follows one always gets somewhere. */
function layCables(game: Game, stack: Point) {
  const { level, props } = game;
  const besideStack = [
    { x: stack.x - 1.5, y: stack.y - 0.5 },
    { x: stack.x + 1.5, y: stack.y + 0.5 },
    { x: stack.x - 0.5, y: stack.y + 1.5 },
  ];
  const covered = new Set<string>();
  props
    .filter(({ kind }) => kind === "copier")
    .forEach((copier, index) => {
      const steps = countStepsTo(level, besideStack[index % besideStack.length]);
      const route = followDown(copier, (place) => stepsAt(level, steps, place), game);
      for (const [step, tile] of route.entries()) {
        const name = `${tile.x},${tile.y}`;
        if (covered.has(name)) break;
        covered.add(name);
        props.push(cableOn(tile, route[step - 1], route[step + 1]));
      }
    });
}

/* Tile by tile, always to one that is closer. */
function followDown(from: Point, stepsFrom: (place: Point) => number, { level }: Game): Point[] {
  const route = [{ x: Math.floor(from.x) + 0.5, y: Math.floor(from.y) + 0.5 }];
  for (;;) {
    const here = route[route.length - 1];
    const next = WAYS.map((way) => ({ x: here.x + way.x, y: here.y + way.y })).find((place) => {
      const steps = stepsFrom(place);
      return !isSolid(level, place.x, place.y) && steps >= 0 && steps < stepsFrom(here);
    });
    if (!next) return route;
    route.push(next);
  }
}

/* It comes in from the tile before, and goes out to the next one. */
function cableOn(tile: Point, before: Point | undefined, after: Point | undefined): Prop {
  const from = before ?? tile;
  const came = before ? Math.atan2(tile.y - from.y, tile.x - from.x) : null;
  const goes = after ? Math.atan2(after.y - tile.y, after.x - tile.x) : null;
  const angle = came ?? goes ?? 0;
  const isEnd = came === null || goes === null;
  if (isEnd) return { kind: "floorCable", ...tile, angle: goes ?? angle + Math.PI, bend: "end" };
  const turn = Math.round(((goes - angle + Math.PI * 3) % (Math.PI * 2)) / (Math.PI / 2)) - 2;
  const bend = turn === 0 ? "straight" : turn > 0 ? "right" : "left";
  return { kind: "floorCable", ...tile, angle, bend };
}

/* Everybody that is still walking around with a fuse. */
export function whoHasFuses({ robots, wrecks }: Pick<Game, "robots" | "wrecks">): Point[] {
  const walking = robots.filter(({ belly, health }) => belly === "fuse" && health > 0);
  const lying = wrecks.filter(({ fed }) => fed?.belly === "fuse");
  return [...walking, ...lying];
}
