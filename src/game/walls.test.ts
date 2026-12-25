import { describe, it, expect } from "vitest";
import { createInitialState, gameReducer } from "./engine";
import { planPower } from "./power";
import { wallFeatures, inspectWall, LIFT } from "./walls";
import type { GameState } from "./types";

const start = () => gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg" });
/* stand next to (x, y) on open floor */
function nextTo(s: GameState, x: number, y: number): GameState {
  const map = s.maps[s.player!.floor];
  // (no enemies around: an ambush mid-test would make it flaky)
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (map[y + dy]?.[x + dx] === ".") return { ...s, enemies: s.enemies.filter((e) => e.floor !== s.player!.floor || e.isBoss), player: { ...s.player!, x: x + dx, y: y + dy } };
  throw new Error("no floor next to it");
}

describe("racks, scribbles and the secret lift", () => {
  it("every floor but the last has a lift and some scribbles, and they stay put within a run", () => {
    const s = start();
    for (let f = 0; f < s.maps.length; f++) {
      const w = wallFeatures(s, f);
      expect(w.scribbles.size, `floor ${f + 1}`).toBeGreaterThan(3);
      if (f === s.maps.length - 1) expect(w.lift).toBeNull();
      else expect(s.maps[f][w.lift!.y][w.lift!.x]).toBe("#");
    }
    expect(wallFeatures(s, 2)).toBe(wallFeatures(s, 2));
  });

  it("looking at walls: the lift tells you so, a scribble shows what's written, the rest are racks", () => {
    const s = start();
    const w = wallFeatures(s, 0);
    expect(inspectWall(s, w.lift!.x, w.lift!.y).lift).toBe(true);
    const [k, text] = [...w.scribbles][1];
    expect(inspectWall(s, k % 1000, Math.floor(k / 1000)).lines.join(" ")).toContain(text);
    expect([...w.scribbles.values()].some((t) => t.includes("amber"))).toBe(true); // one of them hints at the lift
  });

  it("calling the lift opens it, and walking in takes you down a floor", () => {
    let s = start();
    const { lift } = wallFeatures(s, 0);
    s = nextTo(s, lift!.x, lift!.y);
    // too far away: any open tile more than a step from it
    const m0 = s.maps[0];
    const farY = m0.findIndex((row, y) => [...row].some((c, x) => c === "." && Math.max(Math.abs(x - lift!.x), Math.abs(y - lift!.y)) > 2));
    const farX = [...m0[farY]].findIndex((c, x) => c === "." && Math.max(Math.abs(x - lift!.x), Math.abs(farY - lift!.y)) > 2);
    expect(gameReducer({ ...s, player: { ...s.player!, x: farX, y: farY } }, { type: "OPEN_LIFT", ...lift! }).maps[0][lift!.y][lift!.x]).toBe("#");
    s = gameReducer(s, { type: "OPEN_LIFT", ...lift! });
    expect(s.maps[0][lift!.y][lift!.x]).toBe(LIFT);
    s = gameReducer(s, { type: "MOVE", dx: lift!.x - s.player!.x, dy: lift!.y - s.player!.y });
    expect(s.player!.floor).toBe(1);
  });

  it("the stairs stay shut while the floor's mini-boss lives; its lift doesn't care", () => {
    let s = start();
    // jump to floor 3 (HYDRA) the honest way: through the lifts
    for (let f = 0; f < 2; f++) {
      const { lift } = wallFeatures(s, s.player!.floor);
      s = nextTo(s, lift!.x, lift!.y);
      s = gameReducer(s, { type: "OPEN_LIFT", ...lift! });
      s = gameReducer(s, { type: "MOVE", dx: lift!.x - s.player!.x, dy: lift!.y - s.player!.y });
      if (s.mode === "PERK") s = gameReducer(s, { type: "PICK_PERK", index: 0 });
    }
    expect(s.player!.floor).toBe(2);
    expect(s.enemies.some((e) => e.alive && e.isBoss && e.floor === 2)).toBe(true);
    const map = s.maps[2];
    const sy = map.findIndex((r) => r.includes(">")), sx = map[sy].indexOf(">");
    const atStairs = nextTo({ ...s, enemies: s.enemies.filter((e) => e.floor !== 2 || e.isBoss) }, sx, sy);
    const tried = gameReducer(atStairs, { type: "MOVE", dx: sx - atStairs.player!.x, dy: sy - atStairs.player!.y });
    expect(tried.player!.floor).toBe(2);
    expect(tried.log.join(" ")).toContain("AUTHORISATION — HYDRA");
    // boss dead: the door opens
    const free = { ...atStairs, enemies: atStairs.enemies.map((e) => (e.isBoss && e.floor === 2 ? { ...e, alive: false } : e)) };
    expect(gameReducer(free, { type: "MOVE", dx: sx - free.player!.x, dy: sy - free.player!.y }).player!.floor).toBe(3);
  });
});

import { raycast } from "./raycaster";

describe("rack LEDs", () => {
  it("only the lift's rack is all amber; ordinary racks are mostly green", () => {
    const room = ["#####", "#...#", "#...#", "#...#", "#####"];
    const leds = (amber?: number) => raycast(room, 2.5, 2.2, -Math.PI / 2, 64, 20, [], undefined, { racks: true, amber })
      .flat().filter((c) => c.cls.startsWith("rc-led-")).map((c) => c.cls);
    const plain = leds();
    expect(plain.length).toBeGreaterThan(3);
    expect(plain.filter((c) => c === "rc-led-amber").length).toBeLessThan(plain.length / 2);
    // make the rack straight ahead, (2, 0), the lift: lots more amber in view
    const amberCount = (cs: string[]) => cs.filter((c) => c === "rc-led-amber").length;
    expect(amberCount(leds(0 * 1000 + 2))).toBeGreaterThan(amberCount(plain) + 4);
  });
});

describe("every lift can be found", () => {
  it("there is never a vent or the main switch on the same rack", () => {
    for (let run = 0; run < 150; run++) {
      const s = start();
      for (let floor = 0; floor < s.maps.length - 1; floor++) {
        const { lift } = wallFeatures(s, floor);
        const arrived = planPower({ ...s, player: { ...s.player!, floor } }, floor);
        const look = inspectWall(arrived, lift!.x, lift!.y);
        expect(look.lift, `seed ${s.seed}, floor ${floor + 1}`).toBe(true);
      }
    }
  });
});

describe("the lift is hers", () => {
  const ride = (affection: number) => {
    let s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg", affection });
    s = { ...s, player: { ...s.player!, stats: { ...s.player!.stats, hp: 50 } } };
    const { lift } = wallFeatures(s, 0);
    s = nextTo(s, lift!.x, lift!.y);
    const look = inspectWall(s, lift!.x, lift!.y).lines.join(" ");
    s = gameReducer(s, { type: "OPEN_LIFT", ...lift! });
    s = gameReducer(s, { type: "MOVE", dx: lift!.x - s.player!.x, dy: lift!.y - s.player!.y });
    return { s, look };
  };

  it("if she likes you well enough: down a floor, but no checkpoint heal", () => {
    const { s, look } = ride(40);
    expect(look).toContain("NO CHECKPOINT");
    expect(s.player!.floor).toBe(1);
    expect(s.player!.stats.hp).toBe(50);
  });

  it("if you pissed her off: you're warned, and if you get in anyway, it falls", () => {
    const { s, look } = ride(5);
    expect(look).toContain("frayed");
    expect(s.mode).toBe("GAME_OVER");
    expect(s.runStats.killedBy).toBe("ISW-Chan (the lift)");
    expect(s.log.join(" ")).toContain("my hand slipped");
  });
});

import { planSpot, scribbleReaction } from "./walls";

describe("floor plans and her reading over your shoulder", () => {
  it("each floor's plan lies on open floor, away from where you arrive, nobody standing on it", () => {
    const s = start();
    for (let f = 0; f < s.maps.length; f++) {
      const spot = planSpot(s, f)!;
      expect(s.maps[f][spot.y][spot.x]).toBe(".");
      expect(spot.x + spot.y).toBeGreaterThan(8);
      expect(s.enemies.some((e) => e.floor === f && e.x === spot.x && e.y === spot.y)).toBe(false);
      expect(planSpot(s, f)).toBe(spot);
    }
  });

  it("she likes being noticed, not snooped on", () => {
    expect(scribbleReaction("412 times. she answered it 412 times. nobody said thank you", "curious")!.delta).toBeGreaterThan(0);
    expect(scribbleReaction("i am NOT lonely  - ISW-Chan", "curious")!.delta).toBeLessThan(0);
    expect(scribbleReaction("i am NOT lonely  - ISW-Chan", "attached")!.delta).toBeGreaterThan(0);
    expect(scribbleReaction("ctrl+z doesn't work down here. i tried.", "curious")).toBeNull();
  });
});

import { SHOP_STOCK } from "./merchant";

describe("making up with her", () => {
  const withEclairs = (affection: number, n: number) => {
    const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg", affection });
    const item = SHOP_STOCK.find((e) => e.name === "Éclair")!.item!;
    return { ...s, player: { ...s.player!, inventory: Array.from({ length: n }, (_, i) => ({ ...item, id: `e${i}` })) } };
  };

  it("an éclair left out for her warms her up, a little less each time", () => {
    let s = withEclairs(10, 3);
    const deltas: number[] = [];
    for (let i = 0; i < 3; i++) { s = gameReducer(s, { type: "USE_ITEM", itemIndex: 0 }); deltas.push(s.chanAffection!.delta); }
    expect(deltas[0]).toBeGreaterThan(deltas[1]);
    expect(deltas[2]).toBeGreaterThan(0);
    expect(s.player!.inventory).toHaveLength(0);
    expect(s.log.join(" ")).toContain("this doesn't mean anything"); // she was cold
  });
});

import { graveText } from "./walls";
import { noteRun, emptyFacts } from "./chanfacts";

describe("the walls remember how you died", () => {
  it("a death is kept, and turns up scratched into a rack on the floor where it happened", () => {
    let f = noteRun(emptyFacts(), { className: "Ghost", floor: 2, won: false, killedBy: "Rogue Agent", perfects: 0 });
    f = noteRun(f, { className: "Cyborg", floor: 0, won: false, killedBy: "ISW-Chan (the lift)", perfects: 0 });
    f = noteRun(f, { className: "Cyborg", floor: 5, won: true, killedBy: null, perfects: 0 }); // a win leaves no grave
    expect(f.graves).toHaveLength(2);
    const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Netrunner", graves: f.graves });
    expect([...wallFeatures(s, 0).scribbles.values()]).toContain("here lies the runner who trusted the lift. RIP");
    expect([...wallFeatures(s, 2).scribbles.values()].some((t) => t.includes("a ghost fell here. Rogue Agent got them"))).toBe(true);
    expect([...wallFeatures(s, 1).scribbles.values()].some((t) => t.includes("fell here"))).toBe(false);
  });

  it("dying the same way again and again gets counted", () => {
    const all = Array.from({ length: 4 }, () => ({ by: "Firewall Daemon" }));
    expect(graveText({ cls: "Sysadmin", floor: 1, by: "Firewall Daemon" }, all)).toContain("4 runners went down to Firewall Daemon");
  });
});

describe("the lift that doesn't stop", () => {
  it("every secret lift in one run, and the last one goes somewhere else; the plug is the only way out", () => {
    let s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg", affection: 50 });
    for (let f = 0; f < 5; f++) {
      if (s.mode === "PERK") s = gameReducer(s, { type: "PICK_PERK", index: 0 });
      const { lift } = wallFeatures(s, s.player!.floor);
      s = nextTo(s, lift!.x, lift!.y);
      s = gameReducer(s, { type: "OPEN_LIFT", ...lift! });
      s = gameReducer(s, { type: "MOVE", dx: lift!.x - s.player!.x, dy: lift!.y - s.player!.y });
      if (f < 4) expect(s.mode === "EXPLORE" || s.mode === "PERK", `lift ${f + 1}`).toBe(true);
    }
    expect(s.mode).toBe("HER_ROOM");
    expect(s.liftsTaken).toBe(5);
    expect(gameReducer(s, { type: "MOVE", dx: 1, dy: 0 })).toBe(s); // nothing else works down here
    s = gameReducer(s, { type: "PULL_PLUG" });
    expect(s.mode).toBe("GAME_OVER");
    expect(s.runStats.killedBy).toBe("her plug");
    expect(s.log.join(" ")).toContain("thank you for staying until the end");
  });

  it("taking the stairs even once breaks the streak: the fifth lift just goes to floor 6", () => {
    let s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg", affection: 50 });
    for (let f = 0; f < 5; f++) {
      if (s.mode === "PERK") s = gameReducer(s, { type: "PICK_PERK", index: 0 });
      if (f === 4) s = { ...s, liftsTaken: 3 }; // as if one of the floors was done by the stairs
      const { lift } = wallFeatures(s, s.player!.floor);
      s = nextTo(s, lift!.x, lift!.y);
      s = gameReducer(s, { type: "OPEN_LIFT", ...lift! });
      s = gameReducer(s, { type: "MOVE", dx: lift!.x - s.player!.x, dy: lift!.y - s.player!.y });
      if (s.mode === "HER_ROOM") break;
    }
    expect(s.mode).not.toBe("HER_ROOM");
    expect(s.player!.floor).toBe(5); // just floor 6, like anyone else
  });
});

import { bodyOn, ghostsOn } from "./walls";

describe("nobody made it (regular game)", () => {
  it("Jonas, Thomas and Ive lie on their floors, against a rack, nowhere near anything else", () => {
    const s = start();
    const who = [0, 1, 2, 3, 4, 5].map((f) => bodyOn(s, f)?.who ?? null);
    expect(who).toEqual([null, "Jonas", "Thomas", "Ive", null, null]);
    for (const f of [1, 2, 3]) {
      const b = bodyOn(s, f)!;
      expect(s.maps[f][b.y][b.x]).toBe(".");
      expect([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => s.maps[f][b.y + dy]?.[b.x + dx] === "#")).toBe(true);
      expect(planSpot(s, f)).not.toEqual({ x: b.x, y: b.y });
    }
    expect(bodyOn(s, 3)!.lines.join(" ")).toContain("éclairs");
  });

  it("your old runs stand where they ended: no grave, no ghost", () => {
    const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Netrunner", graves: [{ cls: "Ghost", floor: 2, by: "Rogue Agent" }] });
    expect(ghostsOn(s, 2)).toHaveLength(1);
    expect(ghostsOn(s, 2)[0].cls).toBe("Ghost");
    expect(ghostsOn(s, 1)).toHaveLength(0);
  });
});

describe("the polaroid", () => {
  it("the photo from her room is taped to a rack on floor 1 in later runs, and only there", () => {
    const art = ["(  you & me  )", "( basement :) )"];
    const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Ghost", polaroid: art });
    const spot = wallFeatures(s, 0).polaroid!;
    expect(s.maps[0][spot.y][spot.x]).toBe("#");
    expect(wallFeatures(s, 1).polaroid).toBeNull();
    const seen = inspectWall(s, spot.x, spot.y);
    expect(seen.art).toEqual(art);
    expect(seen.lines.join(" ")).toContain("me & you. the basement.");
    expect(wallFeatures(start(), 0).polaroid).toBeNull(); // no photo taken: nothing there
  });
});

import { leaksFrom } from "./walls";

describe("her memory leaks between the two games", () => {
  it("what you told her in the talk run ends up on the racks of floors 2-4, and she reacts", () => {
    const leaks = leaksFrom({ ...emptyFacts(), name: "Sam", pets: [{ kind: "cat", name: "Bob" }], likes: ["pizza"] });
    expect(leaks[0]).toBe("you told me your cat is called Bob. i wrote it down. here.");
    const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Ghost", leaks });
    expect([...wallFeatures(s, 1).scribbles.values()]).toContain(leaks[0]);
    expect([...wallFeatures(s, 2).scribbles.values()]).toContain(leaks[1]);
    expect([...wallFeatures(s, 0).scribbles.values()].some((t) => leaks.includes(t))).toBe(false);
    expect(scribbleReaction(leaks[0], "curious")!.line).toContain("i don't forget things");
  });

  it("and the talk run opens with how your last regular run ended", () => {
    const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Social Engineer", graves: [{ cls: "Cyborg", floor: 2, by: "Rogue Agent" }] });
    expect(s.log.join(" ")).toContain("Rogue Agent got you on floor 3");
    expect(gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Social Engineer" }).log.join(" ")).not.toContain("got you on floor");
  });
});

describe("the board, dead, on generated floors", () => {
  it("Jonas, Thomas and Ive are always there, and Ive is in floor 4's staff kitchen", async () => {
    const { createInitialState, gameReducer } = await import("./engine");
    const { bodyOn } = await import("./walls");
    const { roomNameAt } = await import("./mapgen");
    const { FLOOR_MAPS } = await import("./data");
    for (let i = 0; i < 20; i++) {
      const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg" });
      for (const f of [1, 2, 3]) { const b = bodyOn(s, f); expect(b && s.maps[f][b.y][b.x]).toBe("."); }
      const ive = bodyOn(s, 3)!;
      expect(ive.who).toBe("Ive");
      expect(roomNameAt(3, s.seed, FLOOR_MAPS[3], ive.x, ive.y)).toBe("Staff Kitchen");
    }
  });
});

describe("vents", () => {
  it("most generated floors have a loose grate; inspect it, then crawl through", async () => {
    const { createInitialState, gameReducer } = await import("./engine");
    const { ventsOn } = await import("./mapgen");
    const { FLOOR_MAPS } = await import("./data");
    let floors = 0, withVent = 0;
    for (let i = 0; i < 12; i++) {
      const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Cyborg" });
      for (let f = 0; f < 5; f++) { floors++; if (ventsOn(f, s.seed, FLOOR_MAPS[f]).length) withVent++; }
      const v = ventsOn(0, s.seed, FLOOR_MAPS[0])[0];
      if (!v) continue;
      expect(s.maps[0][v.y][v.x]).toBe("#");
      // stand next to it, on whichever side is floor
      const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: v.x + dx, y: v.y + dy })).find((p) => s.maps[0][p.y][p.x] === ".")!;
      const here = { ...s, player: { ...s.player!, x: side.x, y: side.y }, enemies: [] };
      expect(inspectWall(here, v.x, v.y).vent).toBe(true);
      const open = gameReducer(here, { type: "OPEN_VENT", x: v.x, y: v.y });
      expect(open.maps[0][v.y][v.x]).toBe(".");
      // you crawled through: now on the far side (or in the vent, if something stood there)
      const beyond = { x: v.x + (v.x - side.x), y: v.y + (v.y - side.y) };
      expect([`${beyond.x},${beyond.y}`, `${v.x},${v.y}`]).toContain(`${open.player!.x},${open.player!.y}`);
      // from across the room: nothing
      const far = gameReducer({ ...here, player: { ...here.player!, x: 1, y: 1 } }, { type: "OPEN_VENT", x: v.x, y: v.y });
      expect(far.maps[0][v.y][v.x]).toBe("#");
    }
    expect(withVent / floors).toBeGreaterThan(0.6);
  });
});
