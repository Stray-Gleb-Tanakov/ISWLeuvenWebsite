/* ====================================================
   A bot plays the regular game, floor 1 to NEXUS, with
   every unlocked class: walks to the stairs (finding a
   keycard first if a locked door is in the way), fights
   what it bumps into, heals when low, solves terminals,
   picks perks. On every step it also draws the 3D view,
   and on every fight the enemy's picture, so a crash, a
   hard lock or a missing drawing anywhere fails here.
   ==================================================== */

import { describe, it, expect } from "vitest";
import { createInitialState, gameReducer } from "./engine";
import { CLASS_DATA, LOCKED_CLASSES } from "./data";
import { firstPersonView, turn, type Facing } from "./firstperson";
import { enemyArt } from "./combatart";
import type { ClassName, GameAction, GameState } from "./types";

type Pt = { x: number; y: number };

function path(s: GameState, goal: (x: number, y: number) => boolean): Pt[] | null {
  const p = s.player!;
  const map = s.maps[p.floor];
  const hasKey = p.hasKeycard;
  const guarded = s.enemies.some((e) => e.alive && e.isBoss && e.floor === p.floor && e.id.startsWith("miniboss-"));
  const blocked = (x: number, y: number) => {
    const c = map[y]?.[x];
    if (c === undefined || c === "#" || c === "▓") return true;
    if (c === ">" && guarded) return true; // with the mini-boss alive the stairs throw you back: walk round them
    if (c === "D") { const d = s.doors.find((o) => o.x === x && o.y === y && o.floor === p.floor); return !!d?.locked && !hasKey; }
    if (s.npcs.some((n) => n.floor === p.floor && n.x === x && n.y === y)) return true;
    if (s.merchants.some((m) => m.floor === p.floor && m.x === x && m.y === y)) return true;
    if (s.uplinks.some((u) => u.floor === p.floor && u.x === x && u.y === y)) return true;
    return false;
  };
  const key = (x: number, y: number) => y * 1000 + x;
  const prev = new Map<number, number>([[key(p.x, p.y), -1]]);
  const queue: Pt[] = [{ x: p.x, y: p.y }];
  while (queue.length) {
    const c = queue.shift()!;
    if (!(c.x === p.x && c.y === p.y) && goal(c.x, c.y)) {
      const out: Pt[] = [];
      for (let k = key(c.x, c.y); k !== key(p.x, p.y); k = prev.get(k)!) out.unshift({ x: k % 1000, y: Math.floor(k / 1000) });
      return out;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = { x: c.x + dx, y: c.y + dy };
      if (prev.has(key(n.x, n.y)) || (blocked(n.x, n.y) && !goal(n.x, n.y))) continue;
      prev.set(key(n.x, n.y), key(c.x, c.y));
      queue.push(n);
    }
  }
  return null;
}

interface Run { cls: ClassName; result: string; floor: number; actions: number; fought: Set<string>; problems: string[] }

function play(cls: ClassName, god = false, maxActions = 8000, rival = false, firstPerson = false): Run {
  let s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: cls, rival });
  if (firstPerson) s = gameReducer(s, { type: "SET_VIEW", firstPerson: true }); // fights happen on the map
  // god mode: can't die, hits hard. Tests that every floor can be walked, fought and drawn, not the balance.
  const buff = () => { if (god && s.player) s = { ...s, player: { ...s.player, stats: { ...s.player.stats, hp: 9999, maxHp: 9999, atk: 300 } } }; };
  buff();
  const run: Run = { cls, result: "", floor: 0, actions: 0, fought: new Set(), problems: [] };
  let facing: Facing = 2;
  let same = 0, last = "";
  const act = (a: GameAction) => { s = gameReducer(s, a); run.actions++; buff(); };
  const healIdx = () => s.player!.inventory.findIndex((i) => i.type === "heal");

  for (let i = 0; i < maxActions; i++) {
    if (s.mode === "WIN" || s.mode === "GAME_OVER") break;
    const p = s.player!;
    run.floor = Math.max(run.floor, p.floor);
    const sig = `${s.mode}|${p.floor}|${p.x},${p.y}|${p.stats.hp}|${s.currentEnemy?.stats.hp}|${s.log.length}|${s.log[s.log.length - 1]}`;
    same = sig === last ? same + 1 : 0;
    last = sig;
    if (same > 40) { run.problems.push(`stuck in ${s.mode} on floor ${p.floor + 1}: ${s.log.slice(-3).join(" / ")} @ me ${p.x},${p.y} her ${s.rival?.x},${s.rival?.y} ahead=${s.rival?.ahead}`); break; }

    switch (s.mode) {
      case "EXPLORE": {
        // draw the 3D view every step, facing a different way each time
        facing = turn(facing, 1);
        try { firstPersonView(s, facing, 64, 20, i, 0); } catch (e) { run.problems.push(`3D view crashed on floor ${p.floor + 1}: ${e}`); }
        if (p.stats.hp < p.stats.maxHp * 0.5 && healIdx() >= 0) { act({ type: "USE_ITEM", itemIndex: healIdx() }); break; }
        const last6 = p.floor === s.maps.length - 1;
        const bossHere = (x: number, y: number) => s.enemies.some((e) => e.alive && e.isBoss && e.floor === p.floor && e.x === x && e.y === y);
        // a mini-boss guards the stairs now: everyone has to find it (unkillable runs would anyway)
        const guarded = s.enemies.some((e) => e.alive && e.isBoss && e.floor === p.floor && !e.id.startsWith("boss-"));
        const route = (!last6 && (god || guarded) ? path(s, bossHere) : null)
          ?? path(s, (x, y) => last6 ? s.enemies.some((e) => e.alive && e.isBoss && e.floor === p.floor && e.x === x && e.y === y) : s.maps[p.floor][y]?.[x] === ">")
          ?? path(s, (x, y) => s.groundItems.some((g) => !g.picked && g.type === "keycard" && g.floor === p.floor && g.x === x && g.y === y))
          ?? path(s, (x, y) => s.puzzles.some((z) => !z.solved && z.floor === p.floor && z.x === x && z.y === y));
        if (!route) { run.problems.push(`no way to the stairs on floor ${p.floor + 1}`); i = maxActions; break; }
        act({ type: "MOVE", dx: route[0].x - p.x, dy: route[0].y - p.y });
        break;
      }
      case "COMBAT": {
        const e = s.currentEnemy!;
        if (!run.fought.has(e.name)) {
          run.fought.add(e.name);
          const art = enemyArt(e);
          if (art.art.length < 4 || art.color === "text-red-300") run.problems.push(`no proper picture for ${e.name}`);
        }
        // fights on the map: face what you're fighting first
        if (firstPerson && !s.arena) {
          const dirs = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
          const d = dirs.findIndex(([dx, dy]) => dx === Math.sign(e.x - p.x) && dy === Math.sign(e.y - p.y));
          if (d >= 0 && s.facing !== d) s = gameReducer(s, { type: "SET_FACING", facing: d });
        }
        // NEXUS: in first person, dodge his charges and face him before swinging
        if (s.arena && s.arena.charge === 1) { act({ type: "ARENA_DODGE" }); break; }
        if (s.arena && s.arena.facing !== s.arena.him) {
          act({ type: "ARENA_TURN", by: (((s.arena.him - s.arena.facing) % 8) + 8) % 8 <= 4 ? 1 : -1 });
          break;
        }
        if (p.stats.hp < p.stats.maxHp * 0.35 && healIdx() >= 0) act({ type: "USE_ITEM", itemIndex: healIdx() });
        else act({ type: "ATTACK" });
        break;
      }
      case "QTE": act({ type: "QTE_RESOLVE", result: "good", accuracy: 0.8, text: "" }); break;
      case "PUZZLE":
      case "LOCKDOWN":
        act({ type: "PUZZLE_SET", value: s.currentPuzzle!.plainText } as GameAction);
        act({ type: "PUZZLE_SUBMIT" } as GameAction);
        break;
      case "PERK": act({ type: "PICK_PERK", index: 0 }); break;
      case "QUIZ": act({ type: "QUIZ_ANSWER", index: s.quiz!.options.indexOf(s.quiz!.answer) }); break; // it studied
      case "DIALOGUE":
        act(s.dialogueChoices ? { type: "SELECT_DIALOGUE_CHOICE", choiceIndex: 0 } : { type: "ADVANCE_DIALOGUE" });
        break;
      case "INVENTORY": act({ type: "TOGGLE_INVENTORY" }); break;
      case "SHOP": act({ type: "SHOP_LEAVE" } as GameAction); break;
      case "UPLINK": act({ type: "PUZZLE_QUIT" } as GameAction); break;
      case "ENDING": act({ type: "ENDING_SAY", text: "goodbye" }); break;
      default: run.problems.push(`unhandled mode ${s.mode}`); i = maxActions;
    }
  }
  run.result = s.mode;
  return run;
}

describe("a bot plays the whole regular game", () => {
  const classes = (Object.keys(CLASS_DATA) as ClassName[]).filter((c) => c !== "Social Engineer" && !LOCKED_CLASSES[c]);

  it("every class can get through, and nothing crashes, locks up or goes undrawn on the way", () => {
    // the second unkillable run of each class races her fake runner (rival.ts)
    // the second unkillable run of each class plays in first person (fights on the map), the third races her
    const runs = classes.flatMap((c) => [play(c), play(c, true, 8000, false, true), play(c, true, 8000, true)]);
    const report = runs.map((r, i) => `${i % 3 === 0 ? "honest " : "god    "}${r.cls.padEnd(10)} ${r.result.padEnd(9)} floor ${r.floor + 1}  ${r.actions} actions  fought: ${[...r.fought].join(", ")}${r.problems.length ? `\n    PROBLEMS: ${r.problems.join(" | ")}` : ""}`);
    console.log(report.join("\n"));
    // the mini-bosses were met and drawn too
    const met = new Set(runs.flatMap((r) => [...r.fought]));
    for (const boss of ["HYDRA", "ORACLE", "PHANTOM", "NEXUS — Rogue AI"]) expect([...met].some((n) => n.includes(boss)), boss).toBe(true);
    expect(runs.flatMap((r) => r.problems)).toEqual([]);
    // every unkillable run walks every floor and wins
    expect(runs.filter((_, i) => i % 3 !== 0).every((r) => r.result === "WIN" || r.result === "ENDING")).toBe(true);
  }, 120_000);
});
