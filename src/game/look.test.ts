import { describe, it, expect } from "vitest";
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

import { firstPersonView, fpSprites, solidMap, turn, FACING_STEP } from "./firstperson";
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

  it("turning goes all the way round, and stepping uses the way you face", () => {
    expect(turn(0, -1)).toBe(3);
    expect(turn(3, 1)).toBe(0);
    expect(turn(turn(turn(turn(1, 1), 1), 1), 1)).toBe(1);
    expect(FACING_STEP[1]).toEqual({ dx: 1, dy: 0 });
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
