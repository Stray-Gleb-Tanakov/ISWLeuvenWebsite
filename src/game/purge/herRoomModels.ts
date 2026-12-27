/* Where everything stands in ISW-Chan's room, and what it's doing right now. The rules are in herRoom.ts. */

import type { Mood } from "./chanScreen";
import { answersToday, howFarOut, isHerAgain, isHoldingPlug, LAPTOP, SOCKET } from "./herRoom";
import { BEANBAG, CAT } from "./herRoomRest";
import type { Model } from "./model";
import type { PlacedModel } from "./modelOf";
import {
  beanbag,
  catInBed,
  fairyLights,
  foldingTable,
  framedPoster,
  handAtPlug,
  herLaptop,
  pileOfAnswers,
  plugInWall,
  smallClock,
  TABLE_HEIGHT,
  type LaptopScreen,
} from "./modelsHerRoom";
import { cake, flowers, mug } from "./modelsOffice";
import { HER_ROOM } from "./specialConfig";
import type { Game, HerRoom } from "./types";

/* The way the front of something looks. The table is in the north, and the player comes from the south. */
const NORTH = -Math.PI / 2;
const SOUTH = Math.PI / 2;
const EAST = 0;
const WEST = Math.PI;

const TABLE = { x: 2.5, y: 1.2 };
const NAILS = 0.95;

/* When somebody pulls, she stops smiling. */
function moodOf({ plug, heldFor }: HerRoom, time: number): Mood {
  if (plug === "in" && heldFor > HER_ROOM.pullTime * 0.3) return "scared";
  if (plug === "in" && heldFor > 0) return "laughing";
  return time % 4.3 < 0.17 ? "blinking" : "watching";
}

function screenNow(game: Game, room: HerRoom): LaptopScreen {
  if (room.plug === "in" || isHerAgain(game)) return { shows: "her", mood: moodOf(room, game.time) };
  if (room.plug === "out") return { shows: "off" };
  const isStarting = game.time - room.changedAt < HER_ROOM.startTime;
  return isStarting ? { shows: "starting" } : { shows: "helper", answers: answersToday(game) };
}

/* It knows only that the power has been away. */
const clockNow = (game: Game, { plug }: HerRoom) => (plug === "in" || isHerAgain(game) ? "23:59" : "00:00");

export function placeHerRoom(game: Game): PlacedModel[] {
  const room = game.herRoom;
  if (!room) return [];
  const { time, player } = game;
  const isDark = room.plug === "out";
  const areLightsOn = room.plug === "in" || isHerAgain(game);
  const place = (x: number, y: number, bottom: number, angle: number, model: () => Model): PlacedModel => {
    return { x, y, bottom, angle, model };
  };
  const lights = (x: number, y: number, angle: number) => {
    return place(x, y, NAILS, angle, () => fairyLights(2.9, areLightsOn, game.time));
  };
  const placed = [
    { ...place(TABLE.x, TABLE.y, 0, SOUTH, foldingTable), isFurniture: true },
    { ...place(BEANBAG.x, BEANBAG.y, 0, -0.35, beanbag), isFurniture: true },
    place(LAPTOP.x, LAPTOP.y - 0.02, TABLE_HEIGHT, SOUTH, () => herLaptop(screenNow(game, room))),
    place(2.85, 1.19, TABLE_HEIGHT, SOUTH, () => cake(true)),
    place(2, 1.12, TABLE_HEIGHT, SOUTH, flowers),
    place(2.03, 1.31, TABLE_HEIGHT, 2.2, mug),
    place(2.16, 1.2, 0, 1.4, pileOfAnswers),
    place(SOCKET.x, SOCKET.y, SOCKET.z, SOUTH, () => plugInWall(howFarOut(room), isDark && !isHoldingPlug(game))),
    place(1.02, 2.15, 0.44, EAST, framedPoster),
    place(CAT.x, CAT.y, 0, 3.6, () => catInBed(time)),
    lights(2.5, 1.02, SOUTH),
    lights(1.02, 2.5, EAST),
    lights(3.98, 2.5, WEST),
  ];
  if (!isDark) placed.push(place(2.5, 1.03, 0.72, SOUTH, () => smallClock(clockNow(game, room))));
  if (isHoldingPlug(game)) {
    /* Once it's nearly out it doesn't want to stay where it is. */
    const shake = game.herRoom!.plug === "in" ? Math.sin(time * 7) * Math.min(1, room.heldFor / 6) : 0;
    const hand = () => handAtPlug(howFarOut(room), shake, player.hasSuit);
    placed.push({ ...place(SOCKET.x, SOCKET.y, SOCKET.z, NORTH, hand), minLight: isDark ? 0 : 0.2 });
  }
  return placed;
}
