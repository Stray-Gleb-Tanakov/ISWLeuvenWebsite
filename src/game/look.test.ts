import { describe, it, expect } from "vitest";
import type { GameState } from "./types";
import { enemyArt } from "./combatart";
import { FLOOR_LOOKS, zoneName } from "./floorlook";
import { ENEMY_TEMPLATES, FLOOR_MAPS, makeLeech, parseFloor } from "./data";
import type { Enemy } from "./types";

// characters the self-hosted font covers on top of Latin (index.css): blocks, boxes, shapes, arrows
const drawable = (ch: string) => ch.charCodeAt(0) < 0x250 || (ch.charCodeAt(0) >= 0x2190 && ch.charCodeAt(0) <= 0x27bf);

describe("main game look", () => {
  it("every enemy has a picture, and no two regular-game-only enemies share the fallback", () => {
    const names = new Set(Object.values(ENEMY_TEMPLATES).flat().map((t) => t.name));
    for (let f = 0; f < 6; f++) parseFloor(f).enemies.forEach((e) => names.add(e.name));
    for (const name of names) {
      const art = enemyArt({ name } as Enemy);
      expect(art.art.length, name).toBeGreaterThan(3);
      expect(art.color, name).not.toBe("text-red-300"); // the fallback
    }
    expect(enemyArt(makeLeech(0, 0, 0, "l")).art.length).toBeGreaterThan(3);
  });

  it("each floor looks different and only uses characters the font has", () => {
    expect(FLOOR_LOOKS).toHaveLength(FLOOR_MAPS.length);
    expect(new Set(FLOOR_LOOKS.map((l) => l.wallCls)).size).toBe(FLOOR_LOOKS.length);
    for (const l of FLOOR_LOOKS) {
      expect([...l.wall]).toHaveLength(1);
      expect(drawable(l.wall) && drawable(l.floor)).toBe(true);
    }
  });

  it("names the part of the floor you're in", () => {
    expect(zoneName(0, 1, 1, 40, 17)).toBe("Rack Row A");
    expect(zoneName(5, 38, 18, 40, 20)).toBe("NEXUS");
  });
});

import { firstPersonView, fpSprites, solidMap, turn, canStep, FACING_STEP } from "./firstperson";
import { createInitialState, gameReducer } from "./engine";

describe("first person", () => {
  const start = () => gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Netrunner" });

  it("draws a full frame from where you stand, with things in it", () => {
    const s = start();
    for (const f of [0, 1, 2, 3] as const) {
      const view = firstPersonView(s, f, 72, 20);
      expect(view).toHaveLength(20);
      expect(view.every((r) => r.length === 72)).toBe(true);
    }
    // something on the floor (merchant, terminal, enemies...) shows up as a sprite
    expect(fpSprites(s).length).toBeGreaterThan(3);
    expect(fpSprites(s).some((sp) => Math.floor(sp.x) === s.player!.x && Math.floor(sp.y) === s.player!.y)).toBe(false);
  });

  it("turns in 45° steps all the way round, and stepping uses the way you face", () => {
    expect(turn(0, -1)).toBe(7);
    expect(turn(7, 1)).toBe(0);
    let f = turn(2, 1); for (let i = 0; i < 7; i++) f = turn(f, 1);
    expect(f).toBe(2);
    expect(FACING_STEP[2]).toEqual({ dx: 1, dy: 0 });
    expect(FACING_STEP[3]).toEqual({ dx: 1, dy: 1 });
  });

  it("a diagonal step never squeezes between two wall corners", () => {
    const s = start();
    const f = s.player!.floor;
    const grid = (rows: string[]) => ({ ...s, player: { ...s.player!, x: 1, y: 1 }, doors: [], maps: s.maps.map((m, i) => (i === f ? rows : m)) });
    const open = grid(["#####", "#...#", "#...#", "#####"]);
    const corner = grid(["#####", "#.#.#", "#...#", "#####"]);
    expect(canStep(open, 1, 1)).toBe(true);
    expect(canStep(corner, 1, 1)).toBe(false);
    expect(canStep(corner, 1, 0)).toBe(true); // straight steps are the engine's business
    for (const fc of [1, 3, 5, 7] as const) expect(firstPersonView(s, fc, 64, 20)).toHaveLength(20);
  });

  it("open doors are walkable in the view, locked ones and her worn wall are solid", () => {
    const s = start();
    const door = { x: 3, y: 3, floor: s.player!.floor, locked: false };
    const maps = s.maps.map((m) => [...m]);
    maps[s.player!.floor][3] = maps[s.player!.floor][3].slice(0, 3) + "D" + maps[s.player!.floor][3].slice(4);
    maps[s.player!.floor][4] = maps[s.player!.floor][4].slice(0, 3) + "▓" + maps[s.player!.floor][4].slice(4);
    const m = solidMap({ ...s, maps, doors: [...s.doors, door] });
    expect(m[3][3]).toBe(".");
    expect(m[4][3]).toBe("#");
    expect(solidMap({ ...s, maps, doors: [...s.doors, { ...door, locked: true }] })[3][3]).toBe("D");
  });
});

import { raycastText } from "./raycaster";

describe("first person: things grow as you get closer, and move", () => {
  const base = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Netrunner" });
  const f = base.player!.floor;
  const hall = ["##############", "#............#", "#............#", "#............#", "##############"];
  const medkitAt = (gap: number) => ({
    ...base, powerOut: undefined, player: { ...base.player!, x: 1, y: 2 }, doors: [], enemies: [], npcs: [], merchants: [], uplinks: [], puzzles: [],
    maps: base.maps.map((m, i) => (i === f ? hall : m)),
    groundItems: [{ id: "m", name: "NanoMed Kit", description: "", type: "heal" as const, value: 30, x: 1 + gap, y: 2, floor: f, picked: false }],
  });
  const text = (gap: number, time = 0) => firstPersonView(medkitAt(gap), 2, 64, 20, time).map((r) => r.map((c) => c.ch).join("")).join("\n");

  it("a medkit is a dot far away, then [+], then a box, then a big labelled box", () => {
    expect(text(10)).toContain("•");
    expect(text(4)).toContain("[+]");
    expect(text(2)).toContain("┌─────┐");
    expect(text(1)).toContain("MEDKIT");
  });

  it("frames change over time, and the talk run's view (no time) stays as it was", () => {
    expect(text(2, 0)).not.toBe(text(2, 1));
    expect(raycastText(hall, 1.5, 2.5, 0, 40, 12)).toEqual(raycastText(hall, 1.5, 2.5, 0, 40, 12, [], undefined, {}));
  });
});


import { alertedEnemies } from "./firstperson";

describe("enemies in the corridor", () => {
  const base = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Netrunner" });
  const f = base.player!.floor;
  const hall = ["##############", "#............#", "#............#", "#............#", "##############"];
  const foe = (x: number) => ({ ...base.enemies[0], id: "foe", x, y: 2, floor: f, alive: true });
  const at = (x: number) => ({ ...base, player: { ...base.player!, x: 1, y: 2 }, doors: [], npcs: [], merchants: [], uplinks: [], puzzles: [], groundItems: [], enemies: [foe(x)], maps: base.maps.map((m, i) => (i === f ? hall : m)) });

  it("only the ones in chase range have spotted you", () => {
    expect(alertedEnemies(at(5)).has("foe")).toBe(true);
    expect(alertedEnemies(at(12)).has("foe")).toBe(false);
  });

  it("a spotted enemy has a ! over it, and can be drawn mid-slide between tiles", () => {
    const sprite = (s: GameState, view = {}) => fpSprites(s, 0, view).find((sp) => sp.color === "red")!;
    expect(sprite(at(5), { alerted: new Set(["foe"]) }).art[0].trim()).toBe("!");
    expect(sprite(at(5)).art[0].trim()).not.toBe("!");
    expect(sprite(at(5), { pos: () => ({ x: 5.5, y: 2 }) }).x).toBe(6);
  });
});

import { bodySprite, ghostSprite } from "./firstperson";

describe("bodies and ghosts in the view", () => {
  const base = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Netrunner" });
  const f = base.player!.floor;
  const hall = ["##############", "#............#", "#............#", "#............#", "##############"];
  const inHall = { ...base, player: { ...base.player!, x: 1, y: 2 }, doors: [], enemies: [], npcs: [], merchants: [], uplinks: [], puzzles: [], groundItems: [], maps: base.maps.map((m, i) => (i === f ? hall : m)) };
  const cells = (extra: ReturnType<typeof bodySprite>[]) => firstPersonView(inHall, 2, 64, 20, 0, 0, extra).flat();

  it("a body lies on the floor in a dull colour; a ghost is pale and flickers between two frames", () => {
    expect(cells([bodySprite(2, 2)]).some((c) => c.cls === "rc-sprite-bone" && c.ch === "O")).toBe(true);
    const ghost = (t: number) => cells([ghostSprite(3, 2, t)]).filter((c) => c.cls === "rc-sprite-ghost").map((c) => c.ch).join("");
    expect(ghost(0).length).toBeGreaterThan(3);
    expect(ghost(0)).not.toBe(ghost(1));
  });
});

import { planLies } from "./walls";
import { raycast } from "./raycaster";

describe("when she's cold", () => {
  it("the lights can go out: past three tiles it's black, except for eyes", () => {
    const hall = ["##############", "#............#", "#............#", "#............#", "##############"];
    const foe = { x: 9.5, y: 2.5, art: ["/\\_/\\"], color: "red" as const };
    const lit = raycast(hall, 1.5, 2.5, 0, 64, 20, [foe], undefined, {});
    const dark = raycast(hall, 1.5, 2.5, 0, 64, 20, [foe], undefined, { dark: true });
    // straight down the hall, 11 tiles away: the end wall is there with the lights on, gone without
    const endWall = (v: typeof lit) => v.map((row) => row[20]).filter((c) => c.cls.startsWith("rc-wall")).length;
    expect(endWall(lit)).toBeGreaterThan(0);
    expect(endWall(dark)).toBe(0);
    expect(dark.flat().filter((c) => c.cls === "rc-sprite-red").map((c) => c.ch).join("")).toBe("••");
  });

  it("the floor plan lies: fake stairs far from the real ones, and a wall drawn as a doorway", () => {
    const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Netrunner" });
    for (let f = 0; f < s.maps.length - 1; f++) { // (floor 6 has no stairs to lie about)
      const l = planLies(s, f)!;
      expect(s.maps[f][l.realStairs.y][l.realStairs.x]).toBe(">");
      expect(s.maps[f][l.stairs.y][l.stairs.x]).toBe(".");
      expect(Math.abs(l.stairs.x - l.realStairs.x) + Math.abs(l.stairs.y - l.realStairs.y)).toBeGreaterThan(12);
      if (l.gap) expect(s.maps[f][l.gap.y][l.gap.x]).toBe("#");
    }
  });
});
