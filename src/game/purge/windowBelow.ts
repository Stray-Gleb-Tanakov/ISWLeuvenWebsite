/* There is a window on the first floor, which is under the ground. It shows the courtyard, at night, and it's
   snowing. Paula from reception stands in front of it. She doesn't notice anybody, and she never hurts anybody
   either. */

import { PAULA } from "./colleagues";
import { WINDOW } from "./config";
import { angleDifference, angleTo, castRay, countStepsTo, distanceBetween, hasLineOfSight, stepsAt } from "./geometry";
import { floorAt, type WallSign } from "./level";
import { eyesOf } from "./player";
import { createRobot } from "./spawn";
import type { Game, Point } from "./types";
import type { TileArea } from "./voidRooms";
import { isFreeSpot, isOnCabinet, wallSpots, type WallSpot } from "./wallSpots";
import { putSignAbove } from "./wings";

export function putInWindow(game: Game, sealedRoom: TileArea | null) {
  const { level, player, random } = game;
  const steps = countStepsTo(level, player);
  const isInSealedRoom = ({ x, y }: Point) => {
    if (!sealedRoom) return false;
    const { left, top, right, bottom } = sealedRoom;
    return x >= left && x < right && y >= top && y < bottom;
  };
  /* Somebody should be able to see it from further away. */
  const viewFrom = ({ x, y, wall }: WallSpot) => {
    const z = floorAt(level, x, y) + 0.7;
    return castRay(level, { x, y, z }, Math.atan2(-wall.y, -wall.x), 0, WINDOW.seenFrom).distance;
  };
  const spots = wallSpots(level).filter((spot) => {
    const isReachable = stepsAt(level, steps, spot) > WINDOW.fromStart && !isInSealedRoom(spot);
    return isReachable && !isOnCabinet(level, spot) && isFreeSpot(game, spot, WINDOW.elbowRoom);
  });
  const good = spots.filter((spot) => viewFrom(spot) >= WINDOW.seenFrom * 0.9);
  const choice = good.length > 0 ? good : spots;
  const spot = choice[Math.floor(random() * choice.length)];
  if (!spot) return;
  putSignAbove(level, "window", spot);

  const { x, y, wall } = spot;
  const angle = Math.atan2(-wall.y, -wall.x);
  const beside = { x: -wall.y, y: wall.x };
  const onSill = { x: x + wall.x * 0.44 + beside.x * 0.2, y: y + wall.y * 0.44 + beside.y * 0.2 };
  game.props.push({ kind: "tea", ...onSill, above: WINDOW.sill, angle });
  const paula = createRobot(game, "dayshift", { x: x + wall.x * 0.1, y: y + wall.y * 0.1 }, "patrol");
  Object.assign(paula, { look: PAULA, facing: angle + Math.PI, restTime: Infinity, isAtWindow: true });
  game.robots.push(paula);
}

export function findWindow({ level }: Pick<Game, "level">): WallSign | null {
  return level.old?.signs.find(({ kind }) => kind === "window") ?? null;
}

/* The middle of the glass, on the side of the room, and the way into the room. */
export function placeOfWindow({ x, y, openX, openY }: WallSign): Point & { angle: number } {
  return {
    x: openX + 0.5 + (x - openX) * 0.5,
    y: openY + 0.5 + (y - openY) * 0.5,
    angle: Math.atan2(openY - y, openX - x),
  };
}

/* Called every step. ISW-Chan has an opinion about it. */
export function noticeWindow(game: Game) {
  if (game.hasSeenWindow || game.player.isOnGround === false) return;
  const sign = findWindow(game);
  if (!sign) return;
  const { player, level } = game;
  const place = placeOfWindow(sign);
  const isLooking = angleDifference(angleTo(player, place), player.angle) < 0.5;
  if (!isLooking || distanceBetween(player, place) > WINDOW.noticedFrom) return;
  const inFront = { x: sign.openX + 0.5, y: sign.openY + 0.5, z: eyesOf(player).z };
  if (!hasLineOfSight(level, eyesOf(player), inFront)) return;
  game.hasSeenWindow = true;
  game.events.push({ type: "windowSeen" });
}
