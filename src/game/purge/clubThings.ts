/* The club is somewhere in this building. On every floor there are a few posters, and arrows to the room, which
   happens to be where the lift goes. On the deeper floors some of the servers are the club's. They still
   answer. */

import { makeNoise } from "./awareness";
import { CLUB, POSTERS, PRINTER, PRINTS, SERVERS, type ClubServer } from "./clubConfig";
import { LOUDNESS } from "./config";
import { canReach, countStepsTo, createRandom, distanceBetween, followSteps, shuffle, stepsAt } from "./geometry";
import { hasTiles } from "./labView";
import { floorAt, isSolid, surfaceAt, tileIndex, type Level } from "./level";
import type { ArrowWay } from "./modelsClub";
import type { Game, Prop } from "./types";
import { hashOfWall, isRackAt } from "./walls";
import { hangOnWall, isFreeSpot, wallSpots, type WallSpot } from "./wallSpots";

/* ---------- where it all is ---------- */

/* With random numbers of its own, so nothing else on the floor changes. */
export function placeClubThings(game: Game) {
  const random = createRandom(game.levelSeed * 41 + game.floor * 977 + 5);
  const everywhere = shuffle(wallSpots(game.level), random);
  /* She doesn't like it when somebody hangs a poster over her face. */
  const spots = game.level.old ? everywhere : everywhere.filter((spot) => kindOfWall(game.level, spot) !== "panel");
  const posters = shuffle([...POSTERS.keys()], random);
  hang(game, spots, CLUB.posters, (spot, index) => {
    return { ...hangOnWall("poster", spot, 0.488), above: CLUB.posterHeight, look: posters[index % posters.length] };
  });
  hangArrows(game, spots);
  if (game.floor < CLUB.firstFloorWithServers) return;
  const servers = shuffle([...SERVERS.keys()], random);
  const onRacks = spots.filter((spot) => kindOfWall(game.level, spot) === "rack");
  hang(game, onRacks, CLUB.servers, (spot, index) => {
    return { ...hangOnWall("serverLabel", spot, 0.485), above: CLUB.labelHeight, look: servers[index] };
  });
  const roomy = spots.filter((spot) => hasRoomAround(game.level, spot));
  hang(game, roomy, 1, (spot) => {
    return { ...hangOnWall("printer3d", spot, PRINTER.toWall), look: Math.floor(random() * PRINTS.length) };
  });
}

/* Some walls are panels that have something on them already. */
type WallKind = "rack" | "tiles" | "panel";

function kindOfWall(level: Level, { x, y, wall }: WallSpot): WallKind {
  const height = floorAt(level, x, y) + CLUB.labelHeight;
  const side = wall.y === 0 ? 0 : 1;
  const hash = hashOfWall(Math.floor(x) + wall.x, Math.floor(y) + wall.y, side, height);
  if (level.lab && hasTiles(level.lab, tileIndex(level, x, y), hash)) return "tiles";
  return isRackAt(hash) ? "rack" : "panel";
}

/* Three tiles along the wall and two deep, all of it flat floor. It's never in the way in a doorway or a hall. */
function hasRoomAround(level: Level, { x, y, wall }: WallSpot): boolean {
  const height = floorAt(level, x, y);
  for (const along of [-1, 0, 1]) {
    for (const away of [0, 1]) {
      const placeX = x - wall.y * along - wall.x * away;
      const placeY = y + wall.x * along - wall.y * away;
      const isFloor = !isSolid(level, placeX, placeY) && surfaceAt(level, placeX, placeY) === "ground";
      if (!isFloor || floorAt(level, placeX, placeY) !== height) return false;
    }
  }
  return true;
}

type Hang = (spot: WallSpot, index: number) => Prop;

/* As many as there are places for. */
function hang(game: Game, spots: WallSpot[], count: number, make: Hang) {
  const hung: Prop[] = [];
  for (const spot of spots) {
    if (hung.length >= count) return;
    const isApart = hung.every((other) => distanceBetween(other, spot) > CLUB.apart);
    if (!isApart || !isFreeSpot(game, spot, CLUB.elbowRoom)) continue;
    const prop = make(spot, hung.length);
    hung.push(prop);
    game.props.push(prop);
  }
}

function hangArrows(game: Game, spots: WallSpot[]) {
  const lift = { x: game.exit.x + 0.5, y: game.exit.y + 0.5 };
  const steps = countStepsTo(game.level, lift);
  const reachable = spots.filter((spot) => stepsAt(game.level, steps, spot) > 3);
  hang(game, reachable, CLUB.arrows, (spot) => {
    const text = wayFrom(game.level, steps, spot);
    return { ...hangOnWall("arrowSign", spot, 0.488), above: CLUB.arrowHeight, text };
  });
}

/* As seen by somebody who stands in front of it. Down is for a hole, for the lift that never stops, and for right
   behind you. */
function wayFrom(level: Level, steps: Int16Array, spot: WallSpot): ArrowWay {
  const angle = followSteps(level, steps, spot, "closer");
  if (angle === null) return "down";
  const { wall } = spot;
  const toTheRight = Math.cos(angle) * -wall.y + Math.sin(angle) * wall.x;
  if (Math.abs(toTheRight) < 0.5) return "down";
  return toTheRight > 0 ? "right" : "left";
}

/* ---------- the servers ---------- */

export const isLevelWith = ({ level, player }: Game, prop: Prop): boolean => {
  return Math.abs(floorAt(level, prop.x, prop.y) - player.z) < 0.6;
};

export function findInReach(game: Game, kind: Prop["kind"]): Prop | null {
  const found = game.props.find((prop) => {
    return prop.kind === kind && isLevelWith(game, prop) && canReach(game.player, prop, CLUB.readsWithin);
  });
  return found ?? null;
}

export const serverOf = ({ look = 0 }: Prop): ClubServer => SERVERS[look % SERVERS.length];
export const serverInReach = (game: Game): Prop | null => findInReach(game, "serverLabel");

/* It remembers that it has said it before. */
export function askServer(game: Game, prop: Prop) {
  const { host, answer } = serverOf(prop);
  const isFirst = prop.openedAt === undefined;
  prop.openedAt = game.time;
  makeNoise(game, prop, LOUDNESS.typing);
  const line = `[${host}] ${isFirst ? answer : "still here."}`;
  game.events.push({ type: "serverAnswers", x: prop.x, y: prop.y, line });
  if (game.hasMetClubServer) return;
  game.hasMetClubServer = true;
  game.thinksOf = { line: "clubServers", until: game.time + CLUB.thinksAfter };
}
