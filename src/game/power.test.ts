import { describe, expect, it } from "vitest";
import { parseFloor } from "./data";
import { createInitialState, gameReducer } from "./engine";
import { flashlightOf, isDark, isTileLit } from "./flashlight";
import { distanceToWall, tileKey, walkingDistances } from "./grid";
import { missingFuses, planPower, powerDark, switchTile } from "./power";
import type { RunModifier } from "./modifiers";
import type { GameState } from "./types";
import { inspectWall } from "./walls";

const FUSES_PER_FLOOR = [0, 1, 1, 2, 2];

function startRun(modifier?: RunModifier): GameState {
  const action = { type: "SELECT_CLASS", className: "Cyborg", modifier } as const;
  return gameReducer(createInitialState(), action);
}

function suppliesOf(state: GameState, type: "fuse" | "battery") {
  const { floor } = state.player!;
  return state.groundItems.filter((item) => item.type === type && item.floor === floor);
}

/* Puts the player next to the main switch. */
function standAtSwitch(state: GameState): GameState {
  const { x, y, floor } = state.powerOut!;
  const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: x + dx, y: y + dy }));
  const side = sides.find((tile) => state.maps[floor][tile.y]?.[tile.x] === ".")!;
  return { ...state, player: { ...state.player!, ...side } };
}

describe("the lights", () => {
  it("are off on every floor, and everything needed to fix them can be reached on foot", () => {
    for (let run = 0; run < 6; run++) {
      const started = startRun();
      for (let floor = 0; floor < 5; floor++) {
        const { playerStart } = parseFloor(floor, started.seed);
        const player = { ...started.player!, ...playerStart, floor };
        const state = planPower({ ...started, player, groundItems: [] }, floor);
        const distances = walkingDistances(state.maps[floor], player);

        expect(isDark(state)).toBe(true);
        expect(distanceToWall(distances, state.powerOut!)).toBeGreaterThanOrEqual(20);
        const fuses = suppliesOf(state, "fuse");
        expect(fuses).toHaveLength(FUSES_PER_FLOOR[floor]);
        for (const item of [...fuses, ...suppliesOf(state, "battery")]) {
          expect(distances.has(tileKey(item.x, item.y))).toBe(true);
        }
      }
    }
  });

  it("only come on at the switch, with every fuse in place", () => {
    const started = startRun();
    const dark = standAtSwitch({
      ...started,
      powerOut: { ...started.powerOut!, fusesNeeded: 2 },
      fuses: 1,
    });
    const flip = { type: "RESTORE_POWER", x: dark.powerOut!.x, y: dark.powerOut!.y } as const;

    expect(missingFuses(dark)).toBe(1);
    expect(inspectWall(dark, flip.x, flip.y).lines.join(" ")).toContain("One fuse slot is empty");
    expect(powerDark(gameReducer(dark, flip))).toBe(true);

    const lit = gameReducer({ ...dark, fuses: 2 }, flip);
    expect(powerDark(lit)).toBe(false);
    expect(lit.log.join(" ")).toContain("lights come on");

    const farAway = { ...started, fuses: 2 };
    expect(powerDark(gameReducer(farAway, flip))).toBe(true);
  });

  it("follow the twist of the run", () => {
    expect(isDark(startRun("lightsOn"))).toBe(false);
    const blackout = startRun("blackout");
    expect(isDark(blackout)).toBe(true);
    expect(switchTile(blackout)).toBeNull();
    expect(suppliesOf(blackout, "battery").length).toBeGreaterThan(3);
    const enemiesIn = (state: GameState) => state.enemies.filter((enemy) => !enemy.isBoss).length;
    expect(enemiesIn(startRun("overtime"))).toBeGreaterThan(enemiesIn(startRun()));
    expect(startRun("hunted").huntedFloor).toBe(0);
  });
});

describe("the flashlight", () => {
  /* A long empty hall, dark, with the player at the left end looking east. */
  function hallway(battery: number, on = true): GameState {
    const started = startRun();
    const hall = ["#".repeat(30), "#" + ".".repeat(28) + "#", "#".repeat(30)];
    return {
      ...started,
      maps: started.maps.map((map, floor) => (floor === 0 ? hall : map)),
      enemies: [], npcs: [], puzzles: [], merchants: [], uplinks: [], traps: [], groundItems: [],
      floorEvent: undefined, sideJob: undefined, onMap: true, facing: 2,
      player: { ...started.player!, x: 2, y: 1 },
      flashlight: { on, battery },
    };
  }
  const walk = (state: GameState) => gameReducer(state, { type: "MOVE", dx: 1, dy: 0 });

  it("shows what it points at, and nothing behind the player", () => {
    const state = hallway(100);
    expect(isTileLit(state, { x: 7, y: 1 })).toBe(true);
    expect(isTileLit(state, { x: 20, y: 1 })).toBe(false);
    const turned = { ...state, facing: 6, player: { ...state.player!, x: 10 } };
    expect(isTileLit(turned, { x: 14, y: 1 })).toBe(false);
    expect(isTileLit(turned, { x: 6, y: 1 })).toBe(true);
    const off = gameReducer(state, { type: "TOGGLE_FLASHLIGHT" });
    expect(isTileLit(off, { x: 7, y: 1 })).toBe(false);
  });

  it("uses battery per step, dies when it's empty, and works again with a new battery", () => {
    expect(flashlightOf(walk(hallway(60))).battery).toBe(59);
    expect(flashlightOf(walk(hallway(60, false))).battery).toBe(60);

    const dead = walk(hallway(1));
    expect(flashlightOf(dead)).toEqual({ on: false, battery: 0 });
    expect(flashlightOf(gameReducer(dead, { type: "TOGGLE_FLASHLIGHT" })).on).toBe(false);

    const item = {
      id: "b", name: "Battery", description: "", type: "battery" as const, value: 35,
      x: dead.player!.x + 1, y: 1, floor: 0, picked: false,
    };
    const charged = flashlightOf(walk({ ...dead, groundItems: [item] }));
    expect(charged.on).toBe(true);
    expect(charged.battery).toBeGreaterThan(30);
  });

  it("charges while the floor's lights are on", () => {
    const lit = { ...hallway(50), powerOut: undefined };
    expect(flashlightOf(walk(lit)).battery).toBeGreaterThan(50);
  });
});
