import { describe, expect, it } from "vitest";
import { Effects } from "./effects";
import { createGame, NO_INPUT as NOTHING, updateGame } from "./game";
import { countStepsFrom, countStepsTo, hasLineOfSight } from "./geometry";
import { floorAt, isSolid, isWalkingSurface, surfaceAt, type Level } from "./level";
import { mapMarkers, placeOnMap } from "./mapMarkers";
import { cabinOffset, findRider, howFarItLooks, isAtPaternoster } from "./paternoster";
import { drawScene } from "./scene";
import { COLUMNS, ROWS, Screen } from "./screen";
import { createRobot } from "./spawn";
import { ATTIC, SHAFTS, STOREY_FLOOR, STOREYS } from "./storeyConfig";
import { isHole, isUnderHole, storeyOf } from "./storeys";
import { TestPlayer } from "./testPlayer";
import { FRAME, hold } from "./testRoom";
import type { Game, Point } from "./types";
import { Voice } from "./voice";

/* The fourth floor without anybody on it. */
function enterStoreys(seed = 5): Game {
  const game = createGame(seed, STOREY_FLOOR);
  Object.assign(game, { robots: [], cables: [], vents: [], cameras: [], phones: [] });
  Object.assign(game, { nightShiftArrivesAt: Infinity, nextPatrolAt: Infinity, nextAmbushAt: Infinity });
  game.events = [];
  return game;
}

function putPlayer(game: Game, storey: number, place: Point) {
  const y = place.y + storey * STOREYS.pitch;
  Object.assign(game.player, { x: place.x, y, z: floorAt(game.level, place.x, y), speedZ: 0 });
}

/* The middle of one of the small holes, on the plan. storey is the upper one. */
function findSmallHole({ fans, level }: Game, storey: number, withAir: boolean): Point {
  const isAir = (x: number, y: number) =>
    fans.some(({ area }) => x === area.left && y === area.back);
  for (let y = storey * STOREYS.pitch; y < (storey + 1) * STOREYS.pitch; y++) {
    for (let x = 0; x < level.width; x++) {
      const isCorner = isHole(level, x, y) && !isHole(level, x - 1, y) && !isHole(level, x, y - 1);
      const isSmall = isCorner && !isHole(level, x + 2, y) && !isHole(level, x, y + 2);
      if (isSmall && isAir(x, y) === withAir) return { x: x + 1, y: y + 1 - storey * STOREYS.pitch };
    }
  }
  throw new Error("no such hole");
}

const planOf = ({ tiles }: Level, storey: number): string[] => {
  return tiles.slice(storey * STOREYS.pitch, (storey + 1) * STOREYS.pitch);
};

/* Waits for a cabin that is level with the floor, and puts the player in it. */
function stepIntoCabin(game: Game, way: "up" | "down", storey: number) {
  while (Math.abs(cabinOffset(game.time, way)) > 0.05) updateGame(game, NOTHING, FRAME);
  putPlayer(game, storey, { x: SHAFTS[way] + 0.5, y: SHAFTS.y + 0.55 });
}

describe("the plan", () => {
  it("has three storeys on top of each other, and everything on them can be reached", () => {
    for (let seed = 1; seed <= 25; seed++) {
      const { level, player, exit } = createGame(seed, STOREY_FLOOR);
      const there = countStepsFrom(level, player);
      const back = countStepsTo(level, player);
      expect(storeyOf(level, player)).toBe(STOREYS.count - 1);
      expect(storeyOf(level, exit)).toBe(0);
      for (let y = 0; y < STOREYS.count * STOREYS.pitch; y++) {
        for (let x = 0; x < level.width; x++) {
          if (isSolid(level, x, y) || !isWalkingSurface(surfaceAt(level, x, y))) continue;
          const index = y * level.width + x;
          expect(there[index], `seed ${seed}: to ${x},${y}`).toBeGreaterThanOrEqual(0);
          expect(back[index], `seed ${seed}: from ${x},${y}`).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it("has the shafts of the lift in the same place on every storey", () => {
    const { level } = enterStoreys();
    for (let storey = 0; storey < STOREYS.count; storey++) {
      const row = planOf(level, storey)[SHAFTS.y];
      expect(row[SHAFTS.up]).toBe(".");
      expect(row[SHAFTS.sign]).toBe("#");
      expect(row[SHAFTS.down]).toBe(".");
    }
  });
});

describe("what it looks like", () => {
  it("has a greenhouse on every storey, with light, moss and seedlings", () => {
    for (const seed of [2, 5, 9, 14]) {
      const { level, props } = createGame(seed, STOREY_FLOOR);
      const { moss, violet, tiled } = level.lab!;
      expect(violet.some((share) => share > 0.5)).toBe(true);
      expect(Math.max(...tiled)).toBe(1);
      for (let storey = 0; storey < STOREYS.count; storey++) {
        const isHere = ({ y }: Point) => Math.floor(y / STOREYS.pitch) === storey;
        const benches = props.filter((prop) => prop.kind === "growBench" && isHere(prop));
        expect(benches.length, `seed ${seed}, storey ${storey}`).toBeGreaterThan(1);
        for (const { x, y } of benches) expect(moss[Math.floor(y) * level.width + Math.floor(x)]).toBeGreaterThan(0.9);
      }
    }
  });

  it("has roots that hang down from the holes, and vines on the walls", () => {
    const { level, props } = createGame(5, STOREY_FLOOR);
    const roots = props.filter(({ kind }) => kind === "roots");
    expect(roots.length).toBeGreaterThan(8);
    for (const { x, y, above = 0 } of roots) {
      expect(isUnderHole(level, x, y)).toBe(true);
      expect((floorAt(level, x, y) + above) % STOREYS.rise).toBeCloseTo(0, 3);
    }
    expect(props.filter(({ kind }) => kind === "vines").length).toBeGreaterThan(20);
  });
});

describe("holes", () => {
  it("drop the player on the same spot of the storey below, and nobody gets hurt", () => {
    const game = enterStoreys();
    const hole = findSmallHole(game, 2, false);
    putPlayer(game, 2, hole);
    game.player.z = 2 * STOREYS.rise;
    hold(game, {}, 1.5);
    expect(storeyOf(game.level, game.player)).toBe(1);
    expect(game.player.x).toBeCloseTo(hole.x, 1);
    expect(game.player.y - STOREYS.pitch).toBeCloseTo(hole.y, 1);
    expect(game.player.z).toBeCloseTo(STOREYS.rise, 1);
    expect(game.player.health).toBe(100);
    expect(game.status).toBe("playing");
  });

  it("with air under them carry the player up", () => {
    const game = enterStoreys();
    putPlayer(game, 0, findSmallHole(game, 1, true));
    hold(game, {}, 2);
    expect(storeyOf(game.level, game.player)).toBe(1);
    expect(game.player.z).toBeGreaterThan(STOREYS.rise);
  });

  it("can be looked through and shot through, but floors can't", () => {
    const game = enterStoreys();
    const { level } = game;
    const { x, y } = findSmallHole(game, 1, false);
    const above = { x, y: y + STOREYS.pitch - 1.2, z: STOREYS.rise + 0.6 };
    const below = { x, y: y + 0.4, z: 0.4 };
    expect(hasLineOfSight(level, above, below)).toBe(true);
    expect(hasLineOfSight(level, below, above)).toBe(true);
    expect(hasLineOfSight(level, above, { ...below, y: y - 1.6 })).toBe(false);
  });

  it("show the storey below", () => {
    const game = enterStoreys();
    const { x, y } = findSmallHole(game, 1, false);
    putPlayer(game, 1, { x, y: y - 1.5 });
    Object.assign(game.player, { angle: Math.PI / 2, pitch: -1 });
    const depthOf = (surface: "hole" | "ground") => {
      for (const tile of [0, 1]) {
        for (const other of [0, 1]) {
          const index = (Math.floor(y) - 1 + other + STOREYS.pitch) * game.level.width + Math.floor(x) - 1 + tile;
          game.level.surfaces[index] = surface;
          if (surface === "ground") game.level.floors[index] = STOREYS.rise;
        }
      }
      const screen = new Screen();
      const effects = new Effects(true);
      effects.eyeHeight = game.player.z + 0.62;
      drawScene(screen, game, effects);
      return screen.depths[Math.floor(ROWS / 2) * COLUMNS + Math.floor(COLUMNS / 2)];
    };
    const throughHole = depthOf("hole");
    expect(throughHole).toBeGreaterThan(depthOf("ground") + 1);
  });

  it("are the way down for robots, but they never come up", () => {
    const game = enterStoreys();
    const hole = findSmallHole(game, 1, false);
    const robot = createRobot(game, "walker", { x: hole.x, y: hole.y + STOREYS.pitch - 1.7 }, "hunting");
    game.robots = [robot];
    putPlayer(game, 0, { x: hole.x, y: hole.y + 1.9 });
    for (let step = 0; step < 8 / FRAME && storeyOf(game.level, robot) === 1; step++) {
      game.player.health = 100;
      updateGame(game, NOTHING, FRAME);
    }
    expect(storeyOf(game.level, robot)).toBe(0);

    putPlayer(game, 1, { x: hole.x, y: hole.y - 1.9 });
    hold(game, {}, 6);
    expect(storeyOf(game.level, robot)).toBe(0);
  });
});

describe("the lift that never stops", () => {
  it("never jumps when one cabin takes over from the other", () => {
    const game = enterStoreys();
    const { floors, width } = game.level;
    const heights = (way: "up" | "down") =>
      [0, 1, 2].map((storey) => floors[(SHAFTS.y + storey * STOREYS.pitch) * width + SHAFTS[way]]);
    updateGame(game, NOTHING, FRAME);
    for (let step = 0; step < 5 / FRAME; step++) {
      const before = { up: heights("up"), down: heights("down") };
      updateGame(game, NOTHING, FRAME);
      for (const way of ["up", "down"] as const) {
        for (const height of heights(way)) {
          const isLastOne = way === "up" ? height < -STOREYS.rise / 2 + 0.05 : height > 7.4;
          const closest = Math.min(...before[way].map((other) => Math.abs(other - height)));
          if (!isLastOne) expect(closest).toBeLessThan(0.03);
        }
      }
    }
  });

  it("takes the player one storey up on one side, and one storey down on the other", () => {
    const game = enterStoreys();
    stepIntoCabin(game, "up", 0);
    hold(game, {}, STOREYS.rise / SHAFTS.speed);
    expect(storeyOf(game.level, game.player)).toBe(1);
    expect(game.player.z).toBeCloseTo(STOREYS.rise, 0);
    stepIntoCabin(game, "down", 2);
    hold(game, {}, STOREYS.rise / SHAFTS.speed);
    expect(storeyOf(game.level, game.player)).toBe(1);
  });

  it("leaves somebody behind who still has a foot on the floor", () => {
    const game = enterStoreys();
    putPlayer(game, 1, { x: SHAFTS.down + 0.5, y: SHAFTS.y + 0.12 });
    game.player.z = STOREYS.rise;
    hold(game, {}, 8);
    expect(storeyOf(game.level, game.player)).toBe(1);
    expect(game.player.z).toBeCloseTo(STOREYS.rise, 1);
  });

  it("has somebody at the top who looks around and lets go of a fuse, once", () => {
    const game = enterStoreys();
    expect(findRider(game)).not.toBeNull();
    stepIntoCabin(game, "up", STOREYS.count - 1);
    hold(game, {}, STOREYS.rise / SHAFTS.speed / 2 + 0.2);
    expect(game.ride?.isOverTheTop).toBe(true);
    expect(howFarItLooks(game)).toBe(0);
    hold(game, {}, ATTIC.time / 2);
    expect(howFarItLooks(game)).toBeGreaterThan(0.7);
    const before = game.fusesFound;
    hold(game, { use: true }, 0.1);
    expect(game.fusesFound).toBe(before + 1);
    hold(game, {}, ATTIC.time / 2 + 0.3);
    expect(game.ride).toBeNull();
    expect(findRider(game)).toBeNull();
    expect(storeyOf(game.level, game.player)).toBe(STOREYS.count - 1);
  });

  it("also goes around under the floor", () => {
    const game = enterStoreys();
    stepIntoCabin(game, "down", 0);
    hold(game, {}, STOREYS.rise / SHAFTS.speed / 2 + 0.2);
    expect(game.ride?.isOverTheTop).toBe(false);
    hold(game, {}, STOREYS.rise / SHAFTS.speed + 0.3);
    expect(game.ride).toBeNull();
    expect(Math.floor(game.player.x)).toBe(SHAFTS.up);
    expect(storeyOf(game.level, game.player)).toBe(0);
  });
});

describe("finding the way", () => {
  it("shows only the storey the player is on, with the ways to the others", () => {
    const game = enterStoreys();
    const { width, height } = game.level;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) game.seenTiles.add(y * 1000 + x);
    putPlayer(game, 1, { x: SHAFTS.sign + 0.5, y: SHAFTS.y - 1 });
    expect(isAtPaternoster(game)).toBe(true);
    const signs = mapMarkers(game).map(({ sign }) => sign);
    for (const sign of ["▲", "▼", "↑", "↓"]) expect(signs).toContain(sign);
    expect(signs).not.toContain("◆");
    const { top } = placeOnMap(game, game.player);
    expect(top).toBeGreaterThan(0);
    expect(top).toBeLessThan(1);
  });

  it("lets her say where the last fuse is", () => {
    const game = enterStoreys();
    game.fusesFound = game.fusesNeeded - 1;
    hold(game, {}, STOREYS.hintAfter + 1);
    expect(game.riderHints).toBe(1);
    const said = new Voice(() => 0).react(game, { type: "chanThinks", line: "riderHasIt" });
    expect(said).toContain("lift");
  });

  it("isn't too hard to find for the test player", () => {
    for (const seed of [21, 46]) {
      const game = createGame(seed, STOREY_FLOOR);
      const player = new TestPlayer();
      const isHere = () => game.status === "playing" && game.floor === STOREY_FLOOR && !game.special;
      for (let time = 0; time < 240 && isHere(); time += FRAME) {
        game.player.health = 1000;
        updateGame(game, player.play(game, FRAME), FRAME);
        game.events = [];
      }
      expect(game.fusesFound).toBe(game.fusesNeeded);
      expect(isHere()).toBe(false);
    }
  }, 60_000);
});
