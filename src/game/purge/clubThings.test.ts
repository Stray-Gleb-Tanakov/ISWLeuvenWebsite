/* What the club has left in the building: posters, arrows, servers that answer, and a 3D printer. */

import { describe, expect, it } from "vitest";
import { CLUB, POSTERS, PRINTER, PRINTS, SERVERS } from "./clubConfig";
import { askServer, serverInReach } from "./clubThings";
import { createGame } from "./game";
import { distanceBetween } from "./geometry";
import { isSolid } from "./level";
import type { Model, Part } from "./model";
import { arrowSign, poster, printer, serverLabel } from "./modelsClub";
import { printerInReach, printProgress } from "./printer3d";
import { createEmptyRoom, hold, press } from "./testRoom";
import type { Game, GameEvent, Prop } from "./types";
import { Voice } from "./voice";

const ofKind = (game: Game, kind: Prop["kind"]) => game.props.filter((prop) => prop.kind === kind);
const happened = (game: Game, type: GameEvent["type"]) => game.events.filter((event) => event.type === type);

/* On the wall in the west, with the player in front of it. */
function standBefore(kind: Prop["kind"], look = 0) {
  const game = createEmptyRoom();
  game.floor = 3;
  game.player.hasSuit = true;
  const prop: Prop = { kind, x: 1.5 - PRINTER.toWall, y: 5.5, angle: 0, look };
  game.props.push(prop);
  Object.assign(game.player, { x: 2.1, y: 5.5, angle: Math.PI });
  return { game, prop };
}

/* Every painter is asked about the whole front, so a letter that nobody has drawn is found here. */
function lookAt({ parts }: Model) {
  const painted = parts.filter((part): part is Part & Required<Pick<Part, "paint">> => Boolean(part.paint));
  for (const { paint } of painted) {
    for (let down = 0.01; down < 1; down += 0.02) {
      for (let across = 0.005; across < 1; across += 0.01) paint("front", across, down);
    }
  }
  return painted.length;
}

describe("where the club's things are", () => {
  it.each([0, 1, 2, 3, 4])("puts posters and arrows on floor %i, and servers and a printer further down", (floor) => {
    for (const seed of [1, 2, 3]) {
      const game = createGame(seed, floor);
      const isDeep = floor >= CLUB.firstFloorWithServers;
      expect(ofKind(game, "poster")).toHaveLength(CLUB.posters);
      expect(ofKind(game, "arrowSign").length).toBeGreaterThanOrEqual(3);
      expect(ofKind(game, "serverLabel")).toHaveLength(isDeep ? CLUB.servers : 0);
      expect(ofKind(game, "printer3d")).toHaveLength(isDeep ? 1 : 0);
    }
  });

  it("hangs them on walls, never the same poster or server twice", () => {
    const game = createGame(4, 3);
    for (const kind of ["poster", "arrowSign", "serverLabel", "printer3d"] as const) {
      for (const { x, y, angle = 0 } of ofKind(game, kind)) {
        expect(isSolid(game.level, x - Math.cos(angle) * 0.6, y - Math.sin(angle) * 0.6), kind).toBe(true);
        expect(isSolid(game.level, x + Math.cos(angle) * 0.3, y + Math.sin(angle) * 0.3), kind).toBe(false);
      }
    }
    for (const kind of ["poster", "serverLabel"] as const) {
      const looks = ofKind(game, kind).map(({ look }) => look);
      expect(new Set(looks).size).toBe(looks.length);
    }
  });

  it("has a letter for everything that is printed on them", () => {
    for (const which of POSTERS) expect(lookAt(poster(which, 1))).toBeGreaterThan(0);
    for (const { host } of SERVERS) expect(lookAt(serverLabel(host, 1, false))).toBeGreaterThan(0);
    for (const way of ["left", "right", "down"] as const) expect(lookAt(arrowSign(way, 1))).toBe(1);
  });
});

describe("the club's servers", () => {
  it("answer once, and after that they are only still there", () => {
    const { game, prop } = standBefore("serverLabel", 6);
    expect(serverInReach(game)).toBe(prop);
    press(game, { use: true });
    const [first] = happened(game, "serverAnswers");
    expect(first).toMatchObject({ line: "[helpdesk] tickets: 412. now serving: 37." });
    askServer(game, prop);
    expect(happened(game, "serverAnswers")[1]).toMatchObject({ line: "[helpdesk] still here." });
    expect(new Voice().react(game, first)).toBe("[helpdesk] tickets: 412. now serving: 37.");
  });

  it("make her say something, but only the first one does", () => {
    const { game, prop } = standBefore("serverLabel");
    askServer(game, prop);
    hold(game, {}, CLUB.thinksAfter + 0.1);
    expect(happened(game, "chanThinks")).toHaveLength(1);
    askServer(game, prop);
    hold(game, {}, CLUB.thinksAfter + 0.1);
    expect(happened(game, "chanThinks")).toHaveLength(1);
  });

  it("can't be asked from another floor of the room, or with your back to them", () => {
    const { game } = standBefore("serverLabel");
    game.player.angle = 0;
    expect(serverInReach(game)).toBeNull();
    game.player.angle = Math.PI;
    game.player.z = 1.5;
    expect(serverInReach(game)).toBeNull();
  });
});

describe("the 3D printer", () => {
  it.each([...PRINTS.keys()])("prints number %i in the queue once, in front of it", (look) => {
    const { game, prop } = standBefore("printer3d", look);
    Object.assign(game.player, { x: 2.2 });
    game.player.angle = Math.PI;
    expect(printerInReach(game)).toBe(prop);
    press(game, { use: true });
    expect(printerInReach(game)).toBeNull();
    Object.assign(game.player, { x: 12, y: 5.5 });
    hold(game, {}, CLUB.printTime / 2);
    expect(printProgress(game, prop)).toBeCloseTo(0.5, 1);
    expect(game.items).toHaveLength(0);
    hold(game, {}, CLUB.printTime / 2 + 0.1);
    expect(game.items.map(({ kind }) => kind)).toEqual([PRINTS[look]]);
    expect(distanceBetween(game.items[0], prop)).toBeCloseTo(PRINTER.dropsInFront);
    expect(happened(game, "printDone")).toHaveLength(1);
    hold(game, {}, CLUB.printTime + 1);
    expect(game.items).toHaveLength(1);
  });

  it("is really there: nobody walks through it", () => {
    const { game, prop } = standBefore("printer3d");
    hold(game, { forward: 1 }, 1.5);
    expect(game.player.x - prop.x).toBeCloseTo(PRINTER.toFront, 1);
    Object.assign(game.player, { x: 1.3, y: 3.5, angle: Math.PI / 2 });
    hold(game, { forward: 1 }, 0.6);
    const isBeside = Math.abs(game.player.y - prop.y) >= PRINTER.toSide - 0.02;
    const isInFront = game.player.x - prop.x >= PRINTER.toFront - 0.02;
    expect(isBeside || isInFront).toBe(true);
  });

  it("never stands in a doorway or a hall, and leaves the middle of its tile free", () => {
    for (let seed = 1; seed <= 12; seed++) {
      for (const floor of [2, 3, 4]) {
        const game = createGame(seed, floor);
        const [{ x, y, angle = 0 }] = ofKind(game, "printer3d");
        const [aheadX, aheadY] = [Math.round(Math.cos(angle)), Math.round(Math.sin(angle))];
        for (const along of [-1, 0, 1]) {
          const besideX = x - aheadY * along;
          const besideY = y + aheadX * along;
          expect(isSolid(game.level, besideX, besideY)).toBe(false);
          expect(isSolid(game.level, besideX + aheadX, besideY + aheadY)).toBe(false);
        }
      }
    }
    expect(PRINTER.toFront).toBeLessThan(PRINTER.toWall);
  });

  it("grows what it prints", () => {
    const heightOf = (progress: number | null) => printer(progress, 0).parts.length;
    expect(heightOf(0.5)).toBeGreaterThan(heightOf(null));
  });
});
