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
    ...base, player: { ...base.player!, x: 1, y: 2 }, doors: [], enemies: [], npcs: [], merchants: [], uplinks: [], puzzles: [],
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

import { peekSpot, chanSprite } from "./firstperson";

describe("ISW-Chan in the corridor", () => {
  const base = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Netrunner" });
  const f = base.player!.floor;
  const hall = ["##############", "#............#", "#............#", "#............#", "##############"];
  const inHall = { ...base, player: { ...base.player!, x: 1, y: 2 }, doors: [], enemies: [], npcs: [], maps: base.maps.map((m, i) => (i === f ? hall : m)) };

  it("stands a few tiles down the way you're looking, on open floor", () => {
    for (const roll of [0, 0.3, 0.7, 0.99]) {
      const spot = peekSpot(inHall, 2, roll)!;
      expect(spot.x - 1).toBeGreaterThanOrEqual(3);
      expect(hall[spot.y][spot.x]).toBe(".");
    }
    expect(peekSpot(inHall, 6, 0.5)).toBeNull(); // facing the wall right behind you: no room
  });

  it("is made from her portrait, and shows up pink in the view", () => {
    const sp = chanSprite(5, 2);
    expect(sp.color).toBe("pink");
    expect(sp.near!.length).toBeGreaterThan(sp.mid!.length);
    const view = firstPersonView(inHall, 2, 64, 20, 0, 0, [sp]);
    expect(view.flat().some((c) => c.cls === "rc-sprite-pink")).toBe(true);
  });

  it("floor 6 has her writing on it; other floors don't", () => {
    const six = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Netrunner" });
    const on6 = { ...six, player: { ...six.player!, floor: 5 } };
    expect(fpSprites(on6).filter((s) => s.color === "pink" && s.art[0] === "~~~").length).toBeGreaterThan(2);
    expect(fpSprites(six).some((s) => s.art[0] === "~~~")).toBe(false);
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
    expect(alertedEnemies(at(5), 7).has("foe")).toBe(true);
    expect(alertedEnemies(at(12), 7).has("foe")).toBe(false);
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
