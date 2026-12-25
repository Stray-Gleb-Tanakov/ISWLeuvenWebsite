/* ====================================================
   CYBERPUNK TERMINAL RPG — Game Terminal Component
   ASCII renderer + keyboard input + mobile controls
   ==================================================== */

import { useReducer, useEffect, useRef, useCallback, useState } from "react";
import { MIN_FIGHT_LOG_HEIGHT, MIN_LOG_HEIGHT, useViewRows } from "@/hooks/use-view-rows";
import { gameReducer, createInitialState } from "@/game/engine";
import { flashlightOf, isDark, isTileLit } from "@/game/flashlight";
import { hasClearLine } from "@/game/grid";
import { groupRepeats } from "@/game/logLines";
import { MODIFIER_ORDER, MODIFIERS, type RunModifier } from "@/game/modifiers";
import MapCorner from "@/components/MapCorner";
import PhotosensitivityWarning from "@/components/PhotosensitivityWarning";
import { applyCalm, prefersCalm } from "@/lib/calm";
import { CLASS_DATA, FLOOR_NAMES, LOCKED_CLASSES, FLOOR_MAPS } from "@/game/data";
import { roomNameAt, roomLightAt, roomsOn, GEN_W, GEN_H } from "@/game/mapgen";
import { TALK_FLOOR_TITLES } from "@/game/talk";
import { computeScore } from "@/game/score";
import type { ClassName, GameState, DialogueChoice } from "@/game/types";
import ScoreSubmit from "@/components/ScoreSubmit";
import StayEnding from "@/components/StayEnding";
import IntroScreen, { introSeen, rememberPlugPulled } from "@/components/IntroScreen";
import { useDescent } from "@/hooks/use-descent";
import { descentFrame, WAY_DOWN } from "@/game/descent";
import { floorLook, zoneName } from "@/game/floorlook";
import { RIVAL_CHANCE } from "@/game/rival";
import { specialDay, clockLine, isNight, runsToday, countRun, EXAM_RUN_LIMIT } from "@/game/calendar";
import { askQuestion } from "@/game/exam";
import { narrate, NARRATED_CHANCE } from "@/game/narrator";
import { inspectWall, LIFT, planSpot, wallFeatures, scribbleReaction, bodyOn, ghostsOn, ghostLines, loadSeenDead, noteSeenDead, loadPolaroid, leaksFrom, planLies, type WallFeatures, type Lies } from "@/game/walls";
import { moodOf } from "@/game/iswchan";
import { firstPersonView, turn, canStep, planSprite, lostSprite, bodySprite, ghostSprite, alertedEnemies, solidMap, FACING_STEP, FACING_ARROW, FACING_NAME, type Facing } from "@/game/firstperson";
import { PORTRAITS } from "@/game/portraits";
import type { Cell } from "@/game/raycaster";
import QtePanel from "@/components/QtePanel";
import VentCrawl from "@/components/VentCrawl";
import { loadRun, clearRun, autosave, resume, type SavedRun } from "@/game/save";
import { breakerAt, missingFuses, powerDark } from "@/game/power";
import { camerasOn, cameraOff, cameraSees, cameraAt, spottedBy } from "@/game/cameras";
import CombatPanel from "@/components/CombatPanel";
import BossIntro from "@/components/BossIntro";
import LiftRide from "@/components/LiftRide";
import HerRoom from "@/components/HerRoom";
import ShrineRoom from "@/components/ShrineRoom";
import TerminalPanel from "@/components/TerminalPanel";
import { isClickPuzzle, ciphersOff, setCiphersOff } from "@/game/terminals";
import { eventActive } from "@/game/events";
import { jobLine } from "@/game/sidejobs";
import ShopPanel from "@/components/ShopPanel";
import LockdownPanel from "@/components/LockdownPanel";
import UplinkPanel from "@/components/UplinkPanel";
import PerkPanel from "@/components/PerkPanel";
import TalkPanel from "@/components/TalkPanel";
import CosmeticsPicker from "@/components/CosmeticsPicker";
import IswChanMemoryPanel from "@/components/IswChanMemoryPanel";
import IswChanCam from "@/components/IswChanCam";
import EndingPanel from "@/components/EndingPanel";
import { loadMemory, recordRun, saveMemory, adjustAffection } from "@/game/memory";
import { loadFacts, noteRun, saveFacts } from "@/game/chanfacts";
import type { HiddenFlag } from "@/game/flags";
import { ICONS, DEATH_TEXTS } from "@/game/cosmetics";
import { PERKS, PARANOIA_WARNINGS, hasPerk } from "@/game/perks";
import { ISW_CHAN_TAG } from "@/game/iswchan";
import { addStrike, KICKED_BY } from "@/game/chanban";
import { useCosmetics } from "@/hooks/UseCosmetics";
import { play, isMuted, setMuted, setAmbience, typing as typingSound } from "@/lib/sfx";
import { askChan } from "@/lib/chan";
import { startRun } from "@/lib/scores";

const VIEWPORT = { wide: { w: 50, h: 22 }, narrow: { w: 34, h: 17 } };
const FOG_RADIUS = 10;
const STATUS_ICONS: Record<string, string> = { poison: "☠", burn: "🔥", stun: "💫", slow: "🐌", bleed: "🩸", exposed: "🎯" };

/* Phones get a smaller map viewport so it fits in portrait */
function useNarrow(): boolean {
  const query = "(max-width: 639px)";
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setNarrow(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return narrow;
}

/* ----- Render ASCII map viewport around player -----
   Each floor has its own walls / floor / colours (floorlook.ts). Things that are switched on hum,
   the fog thins out instead of stopping dead, places you've already seen stay faintly drawn,
   and your last few steps leave footprints. */
interface MapCell { ch: string; cls: string; delay?: number }
const HUMS = new Set(["T", "U", "$", ">"]);
const STEP_FADE = ["opacity-90", "opacity-75", "opacity-60", "opacity-50", "opacity-40", "opacity-30"];

function renderMap(
  state: GameState, viewW: number, viewH: number, fake: { x: number; y: number } | null = null,
  seen?: Set<number>, trail: { x: number; y: number }[] = [],
  plan?: WallFeatures, // the floor plan: the whole layout, with the scribbled racks and the lift marked
  planAt?: { x: number; y: number } | null, // where this floor's plan is lying, if nobody has picked it up
  dark = false,                             // the lights are off: only what your flashlight hits
  lies?: Lies | null,                       // she's cold: the plan has been edited
  labelRooms = !!plan,                      // you have this floor's plan: write the rooms' names on the map
): MapCell[][] {
  if (!state.player) return [];
  const { player, maps, enemies, npcs, groundItems, doors, puzzles, merchants, uplinks } = state;
  const map = maps[player.floor];
  const look = floorLook(player.floor);
  const width = map[0]?.length ?? 0;
  const rows: MapCell[][] = [];

  const startX = Math.max(0, Math.min(player.x - Math.floor(viewW / 2), width - viewW));
  const startY = Math.max(0, player.y - Math.floor(viewH / 2));
  // wall deep inside solid rock (no floor anywhere around it) is drawn as nothing: otherwise solid slots and
  // thick walls read as giant blocks, and you can't see the rooms and corridors for the wall
  const buried = (x: number, y: number) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const c = map[y + dy]?.[x + dx];
      if (c !== undefined && c !== "#") return false;
    }
    return true;
  };
  const terrain = (ch: string, x = -1, y = -1): MapCell =>
    lies && lies.stairs.x === x && lies.stairs.y === y ? { ch: ">", cls: look.accent }
    : lies && lies.realStairs.x === x && lies.realStairs.y === y ? { ch: look.floor, cls: look.floorCls }
    : lies?.gap && lies.gap.x === x && lies.gap.y === y ? { ch: look.floor, cls: look.floorCls }
    : ch === "#" && plan?.lift && plan.lift.x === x && plan.lift.y === y ? { ch: "▓", cls: "text-amber-300" }
    : ch === "#" && plan?.scribbles.has(y * 1000 + x) ? { ch: "~", cls: "text-zinc-100" }
    : ch === "#" && x >= 0 && buried(x, y) ? { ch: " ", cls: "" }
    : ch === "#" ? { ch: look.wall, cls: look.wallCls }
    : ch === "▓" ? { ch: "▓", cls: look.wallCls } // ISW-Chan's worn wall: same colour, different texture
    : ch === "." ? { ch: look.floor, cls: look.floorCls }
    : ch === ">" ? { ch: ">", cls: look.accent }
    : ch === LIFT ? { ch: "▼", cls: "text-amber-300 font-bold" } // an opened secret lift
    : { ch, cls: charColor(ch) };

  // security cameras: where they are, and what each one sees right now (a red tint on the floor)
  const cams = camerasOn(state, player.floor).filter((c) => !cameraOff(state, c));
  const spotter = spottedBy(state);
  const watched = (x: number, y: number) => cams.some((c) => cameraSees(state, c, x, y));
  // with the floor plan: every room's name, written along its top row (one label per room)
  const labels = new Map<number, string>();
  if (labelRooms && !state.talk && map.length === GEN_H && width === GEN_W) {
    // the parts of one tall or L room sit next to each other with the same name: label it once
    const done: { x: number; y: number; name: string }[] = [];
    for (const r of roomsOn(player.floor, state.seed, FLOOR_MAPS[player.floor])) {
      const partOfLabelled = done.some((d) => d.name === r.name && ((d.x === r.x && Math.abs(d.y - r.y) === 10) || (d.y === r.y && Math.abs(d.x - r.x) === 14)));
      done.push(r);
      if (partOfLabelled) continue;
      [...r.name.slice(0, r.w - 2)].forEach((ch, i) => labels.set(r.y * 1000 + r.x + 1 + i, ch));
    }
  }

  for (let vy = 0; vy < viewH; vy++) {
    const my = startY + vy;
    const row: MapCell[] = [];
    for (let vx = 0; vx < viewW; vx++) {
      const mx = startX + vx;
      if (my >= map.length || mx >= (map[my]?.length ?? 0)) { row.push({ ch: " ", cls: "" }); continue; }
      const dist = Math.sqrt((mx - player.x) ** 2 + (my - player.y) ** 2);
      const key = my * 1000 + mx;
      // a power cut: the breaker's little amber light shows through any dark
      if (state.powerOut && !state.powerOut.on && state.powerOut.floor === player.floor && state.powerOut.x === mx && state.powerOut.y === my) { row.push({ ch: "▪", cls: "text-amber-300 animate-pulse" }); continue; }
      const visible = dark ? isTileLit(state, { x: mx, y: my }) : dist <= FOG_RADIUS;
      if (!visible) {
        // glowing things: a camera's red light, and fuses you have a clear line to
        if (dark && map[my][mx] === "." && watched(mx, my)) { row.push({ ch: look.floor, cls: "text-red-400 bg-red-500/20" }); continue; }
        const fuse = dark && dist < 12 && groundItems.find((i) => i.type === "fuse" && !i.picked && i.floor === player.floor && i.x === mx && i.y === my);
        if (fuse && hasClearLine(map, player, fuse)) { row.push({ ch: "▪", cls: "text-amber-300 font-bold" }); continue; }
        // been there: the walls and floor stay, dimmed; never been: fog
        if (labels.has(key)) { row.push({ ch: labels.get(key)!, cls: "text-amber-200/60" }); continue; }
        if (seen?.has(key) || plan) { const t = terrain(map[my][mx], mx, my); row.push({ ch: t.ch, cls: `${t.cls} ${plan ? "opacity-50" : "opacity-30"}` }); }
        else row.push({ ch: "░", cls: "text-muted-foreground/10" });
        continue;
      }
      seen?.add(key);
      const edge = !dark && dist > FOG_RADIUS - 3 ? (dist > FOG_RADIUS - 1.5 ? " opacity-55" : " opacity-80") : "";
      const put = (ch: string, cls?: string) => {
        const hum = HUMS.has(ch);
        row.push({ ch, cls: (cls ?? charColor(ch)) + edge + (hum ? " map-hum" : ""), delay: hum ? ((mx * 7 + my * 3) % 10) * 0.23 : undefined });
      };
      if (fake && fake.x === mx && fake.y === my) { put("E"); continue; } // Paranoia: it's not really there
      if (mx === player.x && my === player.y) { put("@"); continue; }
      if (state.rival && !state.rival.over && state.rival.floor === player.floor && state.rival.x === mx && state.rival.y === my) { put("R", "text-pink-400 font-bold"); continue; } // the race
      const enemy = enemies.find((e) => e.x === mx && e.y === my && e.floor === player.floor && e.alive);
      if (enemy) { put(enemy.isBoss ? "B" : "E"); continue; }
      const npc = npcs.find((n) => n.x === mx && n.y === my && n.floor === player.floor);
      if (npc) { put("N"); continue; }
      if (merchants.some((m) => m.x === mx && m.y === my && m.floor === player.floor)) { put("$"); continue; }
      if (uplinks.some((u) => u.x === mx && u.y === my && u.floor === player.floor)) { put("U"); continue; }
      const puzzle = puzzles.find((p) => p.x === mx && p.y === my && p.floor === player.floor && !p.solved);
      if (puzzle) { put("T"); continue; }
      const gItem = groundItems.find((i) => i.x === mx && i.y === my && i.floor === player.floor && !i.picked);
      if (gItem) { if (gItem.type === "fuse" || gItem.type === "battery") { put(gItem.type === "fuse" ? "▪" : "=", gItem.type === "fuse" ? "text-amber-300 font-bold" : "text-cyan-300 font-bold"); continue; } put(gItem.type === "stash" ? "◊" : gItem.type === "diary" ? "?" : gItem.type === "keycard" ? "K" : gItem.type === "weapon" ? "W" : gItem.type === "armor" ? "A" : "+"); continue; }
      if (planAt && planAt.x === mx && planAt.y === my) { put("◫", "text-cyan-300 font-bold"); continue; }
      const door = doors.find((d) => d.x === mx && d.y === my && d.floor === player.floor);
      if (door?.locked) { put("D"); continue; }
      const ch = map[my]?.[mx] ?? " ";
      const step = ch === "." ? trail.findIndex((t) => t.x === mx && t.y === my) : -1;
      if (step >= 0) { put(look.floor === "·" ? "·" : look.floor, `${look.accent} ${STEP_FADE[Math.min(step, STEP_FADE.length - 1)]}`); continue; }
      const cam = cams.find((c) => c.x === mx && c.y === my);
      if (cam) { put("◉", spotter === cam ? "text-red-400 font-bold" : "text-amber-300"); continue; }
      const label = labels.get(key);
      if (label) { put(label, "text-amber-200/80"); continue; }
      const t = terrain(ch, mx, my);
      put(t.ch, ch === "." && watched(mx, my) ? `${t.cls} bg-red-500/20` : t.cls);
    }
    rows.push(row);
  }
  return rows;
}

/* What she says after she's gone. Nicer the more she likes you (her memory of you, across runs). */
const PEEK_WHISPERS = {
  soft: ["hi :)", "...i wasn't following you. i was walking. near you.", "you walk funny. it's cute. don't tell anyone i said that.", "i fixed the lights in here. for no reason.", "don't get hurt. it's annoying when you get hurt."],
  cold: ["don't look at me.", "i was never here.", "boo.", "you're in MY hallway.", "...stop staring.", "keep walking, runner."],
};
const LOW_HP_WHISPER = "you're leaking. sit down. ...please.";

/* consecutive cells of one class become one span */
function runs(row: Cell[]): { cls: string; text: string }[] {
  const out: { cls: string; text: string }[] = [];
  for (const cell of row) {
    const last = out[out.length - 1];
    if (last && last.cls === cell.cls) last.text += cell.ch;
    else out.push({ cls: cell.cls, text: cell.ch });
  }
  return out;
}

/* ----- HUD status bar ----- */
function renderHUD(state: GameState): string[] {
  if (!state.player) return [];
  const p = state.player;
  const ac = 10 + Math.floor(p.stats.def / 2) + Math.floor(p.stats.spd / 6);
  // A Social Engineer never fights: show what matters in a conversation instead of combat stats
  if (state.talk) {
    const t = state.talk;
    const won = t.flags.filter((f) => f.endsWith("_convinced")).length;
    const worst = Math.max(0, ...Object.values(t.suspicion));
    const gifts = p.inventory.filter((i) => i.type === "heal").length;
    return [
      `[${p.className}] 💰${p.credits} · ${gifts} gift${gifts === 1 ? "" : "s"} · ${t.flags.includes("keycard") ? "🔑 keycard · " : ""}talked down: ${won}`,
      (TALK_FLOOR_TITLES[p.floor] ?? FLOOR_NAMES[p.floor]),
      `highest suspicion: ${worst}%${worst >= 60 ? " ⚠" : ""} · SCORE:${computeScore(state).total}`,
    ];
  }
  const lines = [
    `[${p.className}] LV:${p.level} HP:${p.stats.hp}/${p.stats.maxHp} MP:${p.stats.mp}/${p.stats.maxMp} AC:${ac} 💰${p.credits}`,
    FLOOR_NAMES[p.floor],
    `ATK:${p.stats.atk} DEF:${p.stats.def} XP:${p.xp}/${p.xpToNext} SCORE:${computeScore(state).total}${p.stealthMode ? ` 🕶${p.stealth}` : ""}${p.comboCount > 0 ? ` ⚡x${p.comboCount}` : ""}${p.statusEffects.length > 0 ? " " + p.statusEffects.map(e => STATUS_ICONS[e.type] || "?").join("") : ""}${p.drone ? ` 🤖${p.drone.hp}/${p.drone.maxHp}` : ""}`,
  ];
  if (p.perks.length > 0) lines.push(`PERKS: ${p.perks.map((id) => PERKS[id].name).join(" · ")}`);
  if (p.floor < state.maps.length - 1) {
    const { on, battery } = flashlightOf(state);
    const light = `FLASHLIGHT: ${"█".repeat(Math.ceil(battery / 10)).padEnd(10, "░")} ${battery}%${on ? "" : " (off)"}`;
    const fuses = state.powerOut?.fusesNeeded ? ` · FUSES: ${state.fuses ?? 0}/${state.powerOut.fusesNeeded}` : "";
    lines.push(powerDark(state) ? `${light}${fuses}` : `${light} · lights on`);
  }
  const job = jobLine(state.sideJob, p.floor);
  if (job) lines.push(job);
  return lines;
}

/* ----- Class selection screen ----- */
function ClassSelect({ onSelect, flagsFound, forced, modifier, onModifier }: {
  onSelect: (c: ClassName) => void; flagsFound: number; forced?: ClassName | null;
  modifier: RunModifier; onModifier: (modifier: RunModifier) => void;
}) {
  const [noCiphers, setNoCiphers] = useState(ciphersOff);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-primary text-glow text-sm">Select your class:</p>
        <label className="flex items-center gap-2 text-[11px] text-muted-foreground cursor-pointer select-none" title="Every terminal is a click puzzle instead; a boss lockdown is just a word typed backwards">
          <input type="checkbox" checked={noCiphers} onChange={(e) => { setCiphersOff(e.target.checked); setNoCiphers(e.target.checked); }} className="accent-primary" />
          No ciphers (puzzles only)
        </label>
      </div>
      <fieldset className="space-y-1 text-xs">
        <legend className="text-muted-foreground">Pick a twist for this run:</legend>
        <div className="flex flex-wrap gap-2">
          {MODIFIER_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={modifier === id}
              onClick={() => onModifier(id)}
              className={`border px-3 py-1 ${modifier === id ? "border-primary text-primary" : "border-border text-muted-foreground hover:border-primary"}`}
            >
              {MODIFIERS[id].name}
            </button>
          ))}
        </div>
        <p className="text-foreground/70">{MODIFIERS[modifier].description}</p>
      </fieldset>
      {forced && (
        <p className="text-pink-300 text-xs isw-glitch">[ISW-Chan] don't bother. i picked for you. it's the {forced}. click anything.</p>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {(Object.keys(CLASS_DATA) as ClassName[]).map((cls) => {
          const data = CLASS_DATA[cls];
          const s = data.stats;
          const lock = LOCKED_CLASSES[cls];
          const locked = !!lock && !lock.unlocked(flagsFound);
          if (locked) {
            return (
              <div key={cls} className="text-left p-3 border border-border/50 font-mono text-xs opacity-50">
                <span className="text-sm font-bold">🔒 {cls}</span>
                <br />
                <span className="text-muted-foreground">{lock!.hint}</span>
              </div>
            );
          }
          return (
            <button
              key={cls}
              onClick={() => onSelect(cls)}
              className={`text-left p-3 border font-mono text-xs transition-colors group ${forced ? (cls === forced ? "border-pink-400 shadow-[0_0_8px_hsl(330_100%_70%/0.5)]" : "border-border opacity-40 isw-glitch") : "border-border hover:border-primary"}`}
            >
              <span className="text-primary group-hover:text-glow text-sm font-bold">{cls}</span>
              <br />
              <span className="text-muted-foreground">{data.desc}</span>
              <br />
              <span className="text-foreground/70">
                HP:{s.maxHp} MP:{s.maxMp} ATK:{s.atk} DEF:{s.def} SPD:{s.spd} INT:{s.int}
              </span>
              <br />
              <span className="text-primary/60">★ {data.special}</span>
              <br />
              <span className="text-muted-foreground/80">
                Skills: {data.skills.map(sk => `${sk.name}(${sk.mpCost}MP)`).join(", ")}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ----- Legend ----- */
function Legend() {
  return (
    <div className="text-[10px] text-muted-foreground font-mono leading-tight mt-2 text-center">
      <span className="text-primary">@</span>=You{" "}
      <span className="text-destructive">E</span>=Enemy{" "}
      <span className="text-yellow-400">N</span>=NPC{" "}
      <span className="text-cyan-400">K</span>=Key{" "}
      <span className="text-green-400">+</span>=Heal{" "}
      <span className="text-orange-400">W</span>=Weapon{" "}
      <span className="text-blue-400">A</span>=Armor{" "}
      <span className="text-red-400">D</span>=Door{" "}
      <span className="text-primary">&gt;</span>=Stairs{" "}
      <span className="text-amber-300">▼</span>=Lift{" "}
      <span className="text-purple-400">B</span>=Boss{" "}
      <span className="text-amber-300">T</span>=Terminal{" "}
      <span className="text-yellow-400">$</span>=Shop{" "}
      <span className="text-cyan-300">U</span>=Uplink{" "}
      <span className="text-pink-400">?</span>=Diary{" "}
      <span className="text-cyan-300">◫</span>=Floor plan{" "}
      <span className="text-pink-400">R</span>=Another runner?
    </div>
  );
}

/* ----- Dialogue choices UI ----- */
function DialogueChoicesUI({ choices, dispatch }: { choices: DialogueChoice[]; dispatch: React.Dispatch<any> }) {
  return (
    <div className="space-y-1 mt-1">
      {choices.map((choice, i) => (
        <button
          key={i}
          onClick={() => dispatch({ type: "SELECT_DIALOGUE_CHOICE", choiceIndex: i })}
          className="block w-full text-left font-mono text-xs px-2 py-1.5 border border-border hover:border-primary hover:text-primary transition-colors"
        >
          <span className="text-primary">[{i + 1}]</span> {choice.label}
        </button>
      ))}
    </div>
  );
}

/* ----- Mobile D-pad & action buttons ----- */
function MobileControls({ state, dispatch, onSubmitTyped, fp }: {
  state: GameState; dispatch: React.Dispatch<any>; onSubmitTyped: () => void;
  fp?: { step: (dir: 1 | -1) => void; turn: (by: 1 | -1) => void }; // first person: ▲▼ step, ◄► turn
}) {
  const btn = "w-12 h-12 flex items-center justify-center border border-border bg-card/80 active:bg-primary/20 active:border-primary font-mono text-sm text-foreground select-none touch-manipulation";
  const actionBtn = "h-10 flex items-center justify-center border border-border bg-card/80 active:bg-primary/20 active:border-primary font-mono text-[10px] text-foreground select-none touch-manipulation px-3";

  const { mode, dialogueChoices } = state;

  if (mode === "CLASS_SELECT") return null;

  return (
    <div className="flex flex-col gap-3 md:hidden">
      {(mode === "EXPLORE" || mode === "INVENTORY") && (
        <div className="flex items-center justify-between">
          <div className="grid grid-cols-3 gap-1 w-fit">
            <div />
            <button className={btn} onTouchStart={(e) => { e.preventDefault(); if (fp) fp.step(1); else dispatch({ type: "MOVE", dx: 0, dy: -1 }); }}>▲</button>
            <div />
            <button className={btn} onTouchStart={(e) => { e.preventDefault(); if (fp) fp.turn(-1); else dispatch({ type: "MOVE", dx: -1, dy: 0 }); }}>◄</button>
            <div className="w-12 h-12" />
            <button className={btn} onTouchStart={(e) => { e.preventDefault(); if (fp) fp.turn(1); else dispatch({ type: "MOVE", dx: 1, dy: 0 }); }}>►</button>
            <div />
            <button className={btn} onTouchStart={(e) => { e.preventDefault(); if (fp) fp.step(-1); else dispatch({ type: "MOVE", dx: 0, dy: 1 }); }}>▼</button>
            <div />
          </div>
          <div className="flex flex-col gap-2">
            <button className={actionBtn} onTouchStart={(e) => { e.preventDefault(); dispatch({ type: "TOGGLE_INVENTORY" }); }}>
              {mode === "INVENTORY" ? "CLOSE" : "INV"}
            </button>
            <button className={actionBtn} onTouchStart={(e) => { e.preventDefault(); dispatch({ type: "TOGGLE_STEALTH" }); }}>
              {state.player?.stealthMode ? "🕶 ON" : "SNEAK"}
            </button>
            <button className={actionBtn} onTouchStart={(e) => { e.preventDefault(); dispatch({ type: "TOGGLE_FLASHLIGHT" }); }}>
              LIGHT {flashlightOf(state).on ? "ON" : "OFF"}
            </button>
          </div>
        </div>
      )}

      {mode === "COMBAT" && (
        <div className="flex gap-2 flex-wrap">
          <button className={actionBtn} onTouchStart={(e) => { e.preventDefault(); dispatch({ type: "ATTACK" }); }}>⚔ ATK</button>
          <button className={actionBtn} onTouchStart={(e) => { e.preventDefault(); dispatch({ type: "SPECIAL" }); }}>★ Q</button>
          {state.player?.skills.slice(1).map((sk, i) => (
            <button key={i} className={actionBtn} onTouchStart={(e) => { e.preventDefault(); dispatch({ type: "SKILL", skillIndex: i + 1 }); }}>
              {sk.name.substring(0, 4)}
            </button>
          ))}
          <button className={actionBtn} onTouchStart={(e) => { e.preventDefault(); dispatch({ type: "FLEE" }); }}>🏃 FLEE</button>
        </div>
      )}

      {mode === "COMBAT" && state.arena && (
        <div className="flex gap-2 flex-wrap">
          <button className={actionBtn} onTouchStart={(e) => { e.preventDefault(); dispatch({ type: "ARENA_TURN", by: -1 }); }}>◄ TURN</button>
          <button className={actionBtn} onTouchStart={(e) => { e.preventDefault(); dispatch({ type: "ARENA_TURN", by: 1 }); }}>TURN ►</button>
          <button className={actionBtn} onTouchStart={(e) => { e.preventDefault(); dispatch({ type: "ARENA_DODGE" }); }}>▼ DODGE</button>
          <button className={actionBtn} onTouchStart={(e) => { e.preventDefault(); dispatch({ type: "ARENA_SIT" }); }}>"SIT."</button>
        </div>
      )}

      {(mode === "COMBAT" || mode === "INVENTORY") && state.player && state.player.inventory.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {state.player.inventory.map((item, i) => (
            <button key={item.id + i} className={actionBtn} onTouchStart={(e) => { e.preventDefault(); dispatch({ type: "USE_ITEM", itemIndex: i }); }}>
              {item.name.replace("NanoMed Kit", "Med").replace(" Patch", "").replace(" Cell", "")}
            </button>
          ))}
        </div>
      )}

      {mode === "DIALOGUE" && !dialogueChoices && (
        <button className={actionBtn + " w-full"} onTouchStart={(e) => { e.preventDefault(); dispatch({ type: "ADVANCE_DIALOGUE" }); }}>
          ▶ CLOSE
        </button>
      )}

      {mode === "DIALOGUE" && dialogueChoices && (
        <div className="flex gap-2 flex-wrap">
          {dialogueChoices.map((_, i) => (
            <button key={i} className={actionBtn} onTouchStart={(e) => { e.preventDefault(); dispatch({ type: "SELECT_DIALOGUE_CHOICE", choiceIndex: i }); }}>
              [{i + 1}]
            </button>
          ))}
        </div>
      )}

      {((mode === "PUZZLE" && !isClickPuzzle(state.currentPuzzle)) || mode === "LOCKDOWN" || mode === "UPLINK" || (mode === "SHOP" && state.haggle)) && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); onSubmitTyped(); }}>
          {/* A real input so phones open their keyboard */}
          <input
            value={state.puzzleInput}
            onChange={(e) => dispatch({ type: "PUZZLE_SET", value: e.target.value })}
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            placeholder="answer"
            aria-label="Answer"
            className="flex-1 min-w-0 bg-background border border-border px-2 h-10 font-mono text-sm text-foreground focus:border-primary outline-none"
          />
          <button type="submit" className={actionBtn}>SUBMIT</button>
          {(mode === "PUZZLE" || mode === "UPLINK") && (
            <button type="button" className={actionBtn} onTouchStart={(e) => { e.preventDefault(); dispatch({ type: "PUZZLE_QUIT" }); }}>ESC</button>
          )}
        </form>
      )}

      {(mode === "GAME_OVER" || mode === "WIN") && (
        <button className={actionBtn + " w-full"} onTouchStart={(e) => { e.preventDefault(); dispatch({ type: "RESTART" }); }}>
          ↻ RESTART
        </button>
      )}
    </div>
  );
}

/* ----- Map character coloring ----- */
function charColor(ch: string): string {
  if (ch === "@") return "text-primary text-glow";
  if (ch === "E") return "text-destructive";
  if (ch === "B") return "text-purple-400 font-bold";
  if (ch === "N") return "text-yellow-400";
  if (ch === "K") return "text-cyan-400";
  if (ch === "+") return "text-green-400";
  if (ch === "W") return "text-orange-400";
  if (ch === "A") return "text-blue-400";
  if (ch === "D") return "text-red-400";
  if (ch === "T") return "text-amber-300";
  if (ch === "$") return "text-yellow-400 font-bold";
  if (ch === "U") return "text-cyan-300 font-bold";
  if (ch === "?") return "text-pink-400 font-bold";
  if (ch === "◊") return "text-amber-200";
  if (ch === ">") return "text-primary";
  if (ch === "█") return "text-border";
  if (ch === "▓") return "text-border"; // ISW-Chan's hollow wall: same colour, different texture
  if (ch === "░") return "text-muted-foreground/20";
  return "text-muted-foreground/40";
}

/* ----- Main component ----- */
interface GameTerminalProps {
  /* hidden site flags found so far (id -> flag), uploaded at U terminals and sent along with the score */
  found: Record<string, string>;
  onSubmitFlag: (input: string) => Promise<HiddenFlag | null>;
  onScoreSubmitted: () => void;
  onPurge?: () => void; // the shooter (Purge.tsx), from the class screen
}

const GameTerminal = ({ found, onSubmitFlag, onScoreSubmitted, onPurge }: GameTerminalProps) => {
  const [takeoverSeen, setTakeoverSeen] = useState(false);
  const [introDone, setIntroDone] = useState(introSeen); // the story first, once per browser session
  const flags = Object.values(found);
  const [state, dispatch] = useReducer(gameReducer, null, createInitialState);
  // Taking the stairs: the same ladder / lift / stairs animation as the talk run, then the floor's name
  // (talk runs play it in their own panel)
  const { descent: trip, skip: skipTrip } = useDescent(state.player?.floor ?? 0);
  const descending = !state.talk && trip;
  const narrow = useNarrow();
  // what you've already seen on each floor, and your last few steps (a new run forgets both)
  const seenRef = useRef<{ run: unknown; floors: Map<number, Set<number>> }>({ run: null, floors: new Map() });
  const runId = state.seed; // (not the maps: they change mid-run when a door or a lift opens)
  if (seenRef.current.run !== runId) seenRef.current = { run: runId, floors: new Map() };
  const floorNow = state.player?.floor ?? 0;
  if (!seenRef.current.floors.has(floorNow)) seenRef.current.floors.set(floorNow, new Set());
  const [trail, setTrail] = useState<{ x: number; y: number; floor: number }[]>([]);
  useEffect(() => {
    const p = state.player;
    if (!p) { setTrail([]); return; }
    setTrail((t) => {
      if (t[0] && t[0].x === p.x && t[0].y === p.y && t[0].floor === p.floor) return t;
      const prev = t[0] && t[0].floor === p.floor ? [t[0], ...t.slice(1)] : [];
      return [{ x: p.x, y: p.y, floor: p.floor }, ...prev].slice(0, 7);
    });
  }, [state.player?.x, state.player?.y, state.player?.floor]); // eslint-disable-line react-hooks/exhaustive-deps
  // First person (desktop) or the classic map from above: V switches, and it's remembered
  const [fpPref, setFpPref] = useState(() => { try { return localStorage.getItem("mainframe_view") !== "map"; } catch { return true; } });
  const firstPerson = fpPref && !narrow;
  const [facing, setFacing] = useState<Facing>(2);
  // she's cold and a door slammed behind you
  useEffect(() => { if (state.slammed) play("slam"); }, [state.slammed?.at, state.slammed?.x, state.slammed?.y]); // eslint-disable-line react-hooks/exhaustive-deps
  // the game needs to know which way you look and whether you're in first person (fights on the map)
  useEffect(() => { if (state.player) dispatch({ type: "SET_FACING", facing }); }, [facing, firstPerson, !!state.player, state.player?.floor]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (state.player) dispatch({ type: "SET_VIEW", firstPerson }); }, [firstPerson, !!state.player]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleView = useCallback(() => setFpPref((v) => {
    try { localStorage.setItem("mainframe_view", v ? "map" : "3d"); } catch { /* fine */ }
    return !v;
  }), []);
  // the 3D view breathes a little: things on the floor flip frames, lights blink (a slow 0.6s clock),
  // and every step dips the view for a moment
  const [fpTime, setFpTime] = useState(0);
  const [stepBob, setStepBob] = useState(0);
  const calm = useRef(prefersCalm());
  useEffect(() => applyCalm(), []);
  useEffect(() => { calm.current = prefersCalm(); }, [state.mode]); // the switch is on the class screen
  useEffect(() => {
    if (!firstPerson || calm.current) return;
    const id = window.setInterval(() => setFpTime((t) => t + 1), 600);
    return () => window.clearInterval(id);
  }, [firstPerson]);
  useEffect(() => {
    if (!firstPerson || !state.player) return;
    if (state.mode === "EXPLORE") play("step");
    if (calm.current) return;
    setStepBob(1);
    const id = window.setTimeout(() => setStepBob(0), 130);
    return () => window.clearTimeout(id);
  }, [state.player?.x, state.player?.y]); // eslint-disable-line react-hooks/exhaustive-deps
  // ISW-Chan in the corridor: now and then she stands a few tiles ahead. Walk up to her and she
  // glitches out (one of her three pictures, for under half a second) and leaves a whisper.
  const [glitchOut, setGlitchOut] = useState<{ key: string; n: number } | null>(null);
  const [whisper, setWhisper] = useState<{ text: string; n: number } | null>(null);
  const stepsSincePeek = useRef(0);
  // Riding her secret lift: a few seconds inside the car (or, if she's angry, the fall)
  const [ride, setRide] = useState<{ n: number; from: number; to: number; crash: boolean; deep: boolean } | null>(null);
  const lastRide = useRef(state.liftRide ?? 0);
  useEffect(() => {
    const n = state.liftRide ?? 0;
    if (n === lastRide.current) return;
    lastRide.current = n;
    if (narrow || !state.player) return; // phones just get the usual way down
    const crash = state.mode === "GAME_OVER";
    setRide({ n, from: crash ? state.player.floor : state.player.floor - 1, to: crash ? state.player.floor + 1 : state.player.floor, crash, deep: state.mode === "HER_ROOM" });
  }, [state.liftRide]); // eslint-disable-line react-hooks/exhaustive-deps
  const readScribbles = useRef<{ run: unknown; ids: Set<string> }>({ run: null, ids: new Set() });
  // ghosts of your earlier runs: get close and they're gone (once per run)
  const metGhosts = useRef<{ run: unknown; ids: Set<string> }>({ run: null, ids: new Set() });
  if (metGhosts.current.run !== state.seed) metGhosts.current = { run: state.seed, ids: new Set() };
  if (readScribbles.current.run !== state.seed) readScribbles.current = { run: state.seed, ids: new Set() };
  // Floor plans (first person): no map until you find the one lying on this floor
  const plans = useRef<{ run: unknown; floors: Set<number> }>({ run: null, floors: new Set() });
  if (plans.current.run !== state.seed) plans.current = { run: state.seed, floors: new Set() };
  const [notice, setNotice] = useState<{ text: string; n: number } | null>(null);
  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(id);
  }, [notice]);
  useEffect(() => {
    const p = state.player;
    if (!p || state.talk || plans.current.floors.has(p.floor)) return;
    const spot = planSpot(state, p.floor);
    if (spot && spot.x === p.x && spot.y === p.y) {
      plans.current.floors.add(p.floor);
      play("cue");
      setNotice((n) => ({ text: "You pick up this floor's FLOOR PLAN. The map is yours.", n: (n?.n ?? 0) + 1 }));
    }
  }, [state.player?.x, state.player?.y, state.player?.floor]); // eslint-disable-line react-hooks/exhaustive-deps
  // E: look at the rack in front of you
  const contentRef = useRef<HTMLDivElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  /* During a run the terminal is exactly one screen tall on a computer. */
  const oneScreen = !!state.player && state.mode !== "GAME_OVER" && state.mode !== "WIN";
  // fights on the map (first person): the fight happens in this view, the combat panel goes compact below it
  const fightOnMap = firstPerson && !!state.currentEnemy && (state.mode === "COMBAT" || state.mode === "QTE") && !state.arena && !state.talk;
  const qteOnMap = fightOnMap && state.mode === "QTE" && !!state.qte;
  const minLogHeight = fightOnMap ? MIN_FIGHT_LOG_HEIGHT : MIN_LOG_HEIGHT;
  const viewRows = useViewRows(contentRef, logRef, oneScreen, minLogHeight);
  const [crawling, setCrawling] = useState(0); // the vent crawl scene is playing (VentCrawl)
  const [inspecting, setInspecting] = useState<{ x: number; y: number; lines: string[]; lift: boolean; art?: string[]; shrine?: boolean; vent?: boolean; breaker?: boolean } | null>(null);
  useEffect(() => setInspecting(null), [state.player?.x, state.player?.y, state.player?.floor, facing, state.mode]);
  useEffect(() => {
    const p = state.player;
    if (!p || state.talk || !firstPerson || state.mode !== "EXPLORE") return;
    const g = ghostsOn(state, p.floor).find((o) => !metGhosts.current.ids.has(o.id) && Math.max(Math.abs(o.x - p.x), Math.abs(o.y - p.y)) <= 1);
    if (!g) return;
    metGhosts.current.ids.add(g.id);
    play("scream");
    setInspecting({ x: g.x, y: g.y, lines: ghostLines(g), lift: false });
    window.setTimeout(() => setWhisper((w) => ({ text: "that one was you. i kept them. all of them.", n: (w?.n ?? 0) + 1 })), 1600);
  }, [state.player?.x, state.player?.y, state.player?.floor]); // eslint-disable-line react-hooks/exhaustive-deps
  // A boss gets an entrance, once per run
  const bossesMet = useRef<{ run: unknown; ids: Set<string> }>({ run: null, ids: new Set() });
  const [bossIntro, setBossIntro] = useState<GameState["currentEnemy"]>(null);
  useEffect(() => {
    if (bossesMet.current.run !== state.seed) bossesMet.current = { run: state.seed, ids: new Set() };
    const e = state.currentEnemy;
    if (state.mode !== "COMBAT" || !e?.isBoss || bossesMet.current.ids.has(e.id)) return;
    bossesMet.current.ids.add(e.id);
    setBossIntro(e);
  }, [state.mode, state.currentEnemy?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // Enemies slide from tile to tile in 3D instead of jumping (a fifth of a second)
  const SLIDE_MS = 200;
  const lastEnemies = useRef(state.enemies);
  const [slide, setSlide] = useState<{ from: Record<string, { x: number; y: number }>; at: number; now: number } | null>(null);
  useEffect(() => {
    const before = lastEnemies.current;
    lastEnemies.current = state.enemies;
    if (!firstPerson || calm.current || before === state.enemies) return;
    const from: Record<string, { x: number; y: number }> = {};
    for (const e of state.enemies) {
      const was = before.find((b) => b.id === e.id);
      if (was && e.alive && was.floor === e.floor && Math.abs(was.x - e.x) + Math.abs(was.y - e.y) <= 2 && (was.x !== e.x || was.y !== e.y)) from[e.id] = { x: was.x, y: was.y };
    }
    if (Object.keys(from).length === 0) return;
    const at = Date.now();
    setSlide({ from, at, now: at });
    const id = window.setInterval(() => setSlide((sl) => (sl ? { ...sl, now: Date.now() } : sl)), 30);
    const stop = window.setTimeout(() => { window.clearInterval(id); setSlide(null); }, SLIDE_MS + 30);
    return () => { window.clearInterval(id); window.clearTimeout(stop); };
  }, [state.enemies]); // eslint-disable-line react-hooks/exhaustive-deps
  const lowHpWarned = useRef(false);
  // A fresh QtePanel for every QTE, even two of the same kind in a row
  const qteKey = useRef<{ qte: GameState["qte"]; n: number }>({ qte: null, n: 0 });
  if (qteKey.current.qte !== state.qte) qteKey.current = { qte: state.qte, n: qteKey.current.n + 1 };
  const containerRef = useRef<HTMLDivElement>(null);
  const { cosmetics, update: updateCosmetics } = useCosmetics(found);
  const [muted, setMutedState] = useState(isMuted);

  // Leaderboard upload key: asked for the moment a run starts (class picked), so the server knows
  // when it began. Picking a class again after R asks for a new one.
  const inRun = state.mode !== "CLASS_SELECT";
  const [runToken, setRunToken] = useState<Promise<string | null> | null>(null);
  const resumeToken = useRef<string | null | undefined>(undefined); // a continued run keeps its key
  const tokenNow = useRef<string | null>(null);
  useEffect(() => {
    const t = !inRun ? null : resumeToken.current !== undefined ? Promise.resolve(resumeToken.current) : startRun();
    resumeToken.current = undefined;
    tokenNow.current = null;
    t?.then((v) => { tokenNow.current = v; });
    setRunToken(t);
  }, [inRun]);

  // save and continue (save.ts): saved while you explore, offered on the class screen
  const [saved, setSaved] = useState<SavedRun | null>(loadRun);
  useEffect(() => { autosave(state, tokenNow.current); }, [state]);
  useEffect(() => { if (state.mode === "CLASS_SELECT") setSaved(loadRun()); }, [state.mode]);
  const continueRun = () => {
    if (!saved) return;
    resumeToken.current = saved.token;
    dispatch({ type: "LOAD_RUN", state: resume(saved) });
  };

  // ISW-Chan remembers every finished run (once per run)
  const [memory, setMemory] = useState(loadMemory);
  // the class screen: sometimes she's already picked for you; in exam season she might send you off to study
  const [chanPick, setChanPick] = useState<ClassName | null>(null);
  const [examBlocked, setExamBlocked] = useState(false);
  const [quizzed, setQuizzed] = useState(false); // passed her exam-season question
  // "i studied" -> she checks: one programming question (exam.ts)
  const [quiz, setQuiz] = useState<ReturnType<typeof askQuestion> | null>(null);
  const [quizResult, setQuizResult] = useState<{ right: boolean; answer: string } | null>(null);
  useEffect(() => {
    if (state.mode !== "CLASS_SELECT") return;
    const now = new Date();
    const pool = (Object.keys(CLASS_DATA) as ClassName[]).filter((c) => c !== "Social Engineer" && !(LOCKED_CLASSES[c] && !LOCKED_CLASSES[c]!.unlocked(Object.keys(found).length)));
    setChanPick(Math.random() < 1 / 8 ? pool[Math.floor(Math.random() * pool.length)] : null);
    setExamBlocked(specialDay(now) === "exams" && runsToday(now) >= EXAM_RUN_LIMIT);
    setQuizzed(false);
    setQuiz(null);
    setQuizResult(null);
  }, [state.mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const [modifier, setModifier] = useState<RunModifier>("none");
  const beginRun = (picked: ClassName) => {
    const now = new Date();
    const cls = chanPick ?? picked;
    countRun(now);
    dispatch({
      type: "SELECT_CLASS", className: cls, flagsFound: flags.length, affection: memory.affection, graves: loadFacts().graves,
      seenDead: loadSeenDead(), rival: Math.random() < RIVAL_CHANCE, polaroid: loadPolaroid(), leaks: leaksFrom(loadFacts()),
      today: { clock: clockLine(now), day: specialDay(now), chanPicked: !!chanPick, quizzed },
      narrated: Math.random() < NARRATED_CHANCE,
      modifier,
    });
  };
  // each floor hums its own way (regular game only; stops when muted, dead, or back at the menu)
  const ambientFloor = state.player && !state.talk && state.mode !== "GAME_OVER" && state.mode !== "WIN" && !muted ? state.player.floor : null;
  useEffect(() => { setAmbience(ambientFloor); }, [ambientFloor]);
  useEffect(() => () => setAmbience(null), []);
  // how she feels about you can change mid-run: the run (her taunts, the lift, her camera) follows along
  useEffect(() => {
    if (state.player && state.iswAffection !== memory.affection) dispatch({ type: "SYNC_AFFECTION", affection: memory.affection });
  }, [memory.affection, !!state.player]); // eslint-disable-line react-hooks/exhaustive-deps
  const say = (text: string) => { typingSound(text.length); setWhisper((w) => ({ text, n: (w?.n ?? 0) + 1 })); };
  // her lines in the log: she types them (a burst of key clicks, once per batch of new lines)
  const logSeen = useRef(state.log.length);
  useEffect(() => {
    const fresh = state.log.length >= logSeen.current ? state.log.slice(logSeen.current) : state.log.slice(-3);
    logSeen.current = state.log.length;
    const hers = fresh.filter((l) => l.startsWith(ISW_CHAN_TAG));
    if (hers.length) typingSound(hers.join(" ").length);
  }, [state.log]);
  useEffect(() => {
    if (!whisper) return;
    const id = window.setTimeout(() => setWhisper(null), 3200);
    return () => window.clearTimeout(id);
  }, [whisper]);
  useEffect(() => {
    if (!glitchOut) return;
    const id = window.setTimeout(() => setGlitchOut(null), 1400);
    return () => window.clearTimeout(id);
  }, [glitchOut]);
  // every step: should she pop up? Not a figure in the corridor: she's just suddenly THERE, on your
  // screen, for a moment, and gone. Rarely: at least 45 steps apart, and only by chance after that.
  const POP_GAP = 45, POP_CHANCE = 0.05;
  useEffect(() => {
    const p = state.player;
    if (!p || !firstPerson || state.mode !== "EXPLORE" || state.talk) return;
    stepsSincePeek.current++;
    if (stepsSincePeek.current < POP_GAP || Math.random() >= POP_CHANCE) return;
    stepsSincePeek.current = 0;
    setGlitchOut((g) => ({ key: ["isw_chan_glitch", "isw_chan_sad_a", "isw_chan_sad_b"][Math.floor(Math.random() * 3)], n: (g?.n ?? 0) + 1 }));
    play("scream");
    const lines = memory.affection >= 60 ? PEEK_WHISPERS.soft : PEEK_WHISPERS.cold;
    window.setTimeout(() => say(lines[Math.floor(Math.random() * lines.length)]), 900);
  }, [state.player?.x, state.player?.y, state.player?.floor]); // eslint-disable-line react-hooks/exhaustive-deps
  // low on HP: the lamps go her colour, and she says something about it (once per run)
  const lowHp = !!state.player && state.player.stats.hp / state.player.stats.maxHp < 0.3;
  useEffect(() => {
    if (!state.player) { lowHpWarned.current = false; return; }
    if (lowHp && firstPerson && !lowHpWarned.current) { lowHpWarned.current = true; say(LOW_HP_WHISPER); }
  }, [lowHp, !!state.player]); // eslint-disable-line react-hooks/exhaustive-deps
  const over = state.mode === "GAME_OVER" || state.mode === "WIN";
  useEffect(() => {
    if (!over) return;
    setMemory((m) => {
      const next = recordRun(m, { won: state.mode === "WIN", shrine: !!state.shrineFound, diary: state.diaryFound ?? [] });
      saveMemory(next);
      return next;
    });
    // ...and she remembers how it went (chanfacts.ts)
    const p = state.player;
    if (p) saveFacts(noteRun(loadFacts(), { className: p.className, floor: p.floor, won: state.mode === "WIN", killedBy: state.runStats.killedBy, perfects: state.runStats.perfects }));
    // Thrown out by her (intercom or ending) counts as a strike on the hardware ban, same as in the console
    if (state.runStats.killedBy === KICKED_BY) addStrike();
    // You pulled her plug. She'll be back, and the next intro is hers.
    if (state.runStats.killedBy === "her plug") { rememberPlugPulled(); setIntroDone(false); }
  }, [over]); // eslint-disable-line react-hooks/exhaustive-deps

  // What you tell her over the intercom, she keeps (how your runs went is recorded above, not here)
  const chanFacts = state.talk?.chan?.facts;
  useEffect(() => {
    if (!chanFacts) return;
    const { deaths, lastRun } = loadFacts();
    saveFacts({ ...chanFacts, deaths, lastRun });
  }, [chanFacts]);

  // Things you say to her change how she feels about you, for good
  useEffect(() => {
    const change = state.chanAffection;
    if (!change || change.delta === 0) return;
    setMemory((m) => { const next = adjustAffection(m, change.delta); saveMemory(next); return next; });
  }, [state.chanAffection?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // She had only a filler line over the intercom: ask her AI voice (CHAN_AI_REPLY ignores stale answers)
  useEffect(() => {
    const ask = state.chanAsk;
    if (!ask) return;
    askChan(ask.message, ask.context, ask.history, ask.mode).then((text) => dispatch({ type: "CHAN_AI_REPLY", id: ask.id, text }));
  }, [state.chanAsk?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    logRef.current?.scrollTo(0, logRef.current.scrollHeight);
  }, [state.log]);

  // Screen effects: shake + flash + sound, once per new fx id
  const [fx, setFx] = useState<{ kind: string; id: number } | null>(null);
  useEffect(() => {
    if (!state.fx) return;
    setFx(state.fx);
    play(state.fx.kind);
    const t = setTimeout(() => setFx(null), state.fx.kind === "nuke" ? 1400 : 500);
    return () => clearTimeout(t);
  }, [state.fx?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Paranoia: every 8-15 moves something on screen lies to you, cycling through the warnings in a shuffled order
  const [paranoia, setParanoia] = useState<{ id: number; text: string; fake: { x: number; y: number } | null } | null>(null);
  const nextScare = useRef(8 + Math.floor(Math.random() * 8));
  const warnings = useRef<string[]>([]);
  const hideTimer = useRef<ReturnType<typeof setTimeout>>();
  const paranoid = hasPerk(state.player, "paranoia");
  useEffect(() => {
    if (!paranoid || !state.player) return;
    if (state.turnCount < nextScare.current - 40) nextScare.current = state.turnCount + 8; // a new run restarted the turn count
    if (state.turnCount < nextScare.current) return;
    nextScare.current = state.turnCount + 8 + Math.floor(Math.random() * 8);
    if (warnings.current.length === 0) warnings.current = [...PARANOIA_WARNINGS].sort(() => Math.random() - 0.5);
    const p = state.player;
    const angle = Math.random() * Math.PI * 2;
    const fake = Math.random() < 0.5 ? { x: Math.round(p.x + Math.cos(angle) * 6), y: Math.round(p.y + Math.sin(angle) * 4) } : null;
    const text = warnings.current.pop()!; // outside the updater: StrictMode may run it twice
    setParanoia((prev) => ({ id: (prev?.id ?? 0) + 1, text, fake }));
    play("warning");
    // not tied to the effect's cleanup: the next step must not cancel the hide
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setParanoia(null), 1600);
  }, [state.turnCount, paranoid]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => clearTimeout(hideTimer.current), []);

  // A clicked button that disappears (class pick, dialogue choice, shop) takes keyboard focus with it.
  // Take it back, but never from something the player clicked on purpose (leaderboard, inputs).
  useEffect(() => {
    const active = document.activeElement;
    if (!active || active === document.body || !document.contains(active)) {
      containerRef.current?.focus({ preventScroll: true });
    }
  }, [state.mode, state.dialogueChoices, state.haggle]);

  // Enter in a typed prompt: uplink flags are checked here (async hash), everything else by the reducer
  const submitTyped = useCallback(async () => {
    if (state.mode !== "UPLINK") { dispatch({ type: "PUZZLE_SUBMIT" }); return; }
    const input = state.puzzleInput.trim();
    if (!input) return;
    const flag = await onSubmitFlag(input);
    const count = Object.keys(found).length + (flag && !found[flag.id] ? 1 : 0);
    dispatch({ type: "UPLINK_RESULT", input, title: flag?.title ?? null, flagsFound: count });
  }, [state.mode, state.puzzleInput, onSubmitFlag, found]);

  const handleKey = useCallback(
    (e: React.KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT") return; // text boxes handle themselves
      const key = e.key.toLowerCase();
      e.preventDefault();

      if (descending) { if (key === "enter" || key === " ") skipTrip(); return; } // no walking around a floor you can't see yet
      switch (state.mode) {
        case "EXPLORE":
          if (key === "v") { toggleView(); break; }
          if (firstPerson) {
            // W/S step forward and back (you keep facing the same way), A/D turn 45°
            const step = FACING_STEP[facing];
            if ((key === "w" || key === "arrowup") && canStep(state, step.dx, step.dy)) dispatch({ type: "MOVE", dx: step.dx, dy: step.dy });
            else if ((key === "s" || key === "arrowdown") && canStep(state, -step.dx, -step.dy)) dispatch({ type: "MOVE", dx: -step.dx, dy: -step.dy });
            else if (key === "a" || key === "arrowleft") setFacing((f) => turn(f, -1));
            else if (key === "d" || key === "arrowright") setFacing((f) => turn(f, 1));
            else if (key === "i") dispatch({ type: "TOGGLE_INVENTORY" });
            else if (key === "x") dispatch({ type: "TOGGLE_STEALTH" });
            else if (key === "f") { dispatch({ type: "TOGGLE_FLASHLIGHT" }); play("step"); }
            else if (key === "e" && state.player) {
              const at = { x: state.player.x + step.dx, y: state.player.y + step.dy };
              // a security camera up in that corner? pull its cable
              if (cameraAt(state, state.player.floor, at.x, at.y)) { dispatch({ type: "CUT_CAMERA", ...at }); break; }
              // somebody lying there?
              const body = bodyOn(state, state.player.floor);
              if (body && body.x === at.x && body.y === at.y) {
                setInspecting({ ...at, lines: body.lines, lift: false });
                noteSeenDead(body.who);
                window.setTimeout(() => say(body.her), 1200);
                break;
              }
              if (solidMap(state)[at.y]?.[at.x] !== "#") break;
              if (inspecting?.shrine && inspecting.x === at.x && inspecting.y === at.y) {
                dispatch({ type: "MOVE", dx: step.dx, dy: step.dy }); // push: you're in (engine: SHRINE)
                setInspecting(null);
              } else if (inspecting?.breaker && inspecting.x === at.x && inspecting.y === at.y) {
                dispatch({ type: "RESTORE_POWER", ...at });
                if (missingFuses(state) === 0) play("lift");
                setInspecting(null);
              } else if (inspecting?.vent && inspecting.x === at.x && inspecting.y === at.y) {
                dispatch({ type: "OPEN_VENT", ...at });
                setCrawling((n) => n + 1);
                setInspecting(null);
              } else if (inspecting?.lift && inspecting.x === at.x && inspecting.y === at.y) {
                dispatch({ type: "OPEN_LIFT", ...at });
                play("lift");
                setInspecting(null);
              } else {
                const seen = inspectWall(state, at.x, at.y);
                setInspecting({ ...at, ...seen });
                dispatch({ type: "TOUCH_RACK", ...at }); // hide and seek (is she in there?), side-job reboots
                if (seen.art) window.setTimeout(() => say("you kept it. ...i kept it too."), 1400); // the polaroid
                // one of hers? she has something to say about you reading it (once per wall per run)
                const text = wallFeatures(state, state.player.floor).scribbles.get(at.y * 1000 + at.x);
                const id = `${state.player.floor}:${at.x},${at.y}`;
                const react = text && !readScribbles.current.ids.has(id) ? scribbleReaction(text, moodOf(memory.affection)) : null;
                if (react) {
                  readScribbles.current.ids.add(id);
                  window.setTimeout(() => say(react.line), 900);
                  if (react.delta) setMemory((m) => { const next = adjustAffection(m, react.delta); saveMemory(next); return next; });
                }
              }
            }
            break;
          }
          if (key === "e" && state.player) { // map view: pull the cable of a camera next to you
            const p = state.player;
            const cam = camerasOn(state, p.floor).find((c) => !cameraOff(state, c) && Math.max(Math.abs(c.x - p.x), Math.abs(c.y - p.y)) <= 1);
            if (cam) dispatch({ type: "CUT_CAMERA", x: cam.x, y: cam.y });
            // ...or flip the breaker you're standing at
            const b = state.powerOut;
            if (b && breakerAt(state, p.floor, b.x, b.y) && Math.abs(b.x - p.x) + Math.abs(b.y - p.y) === 1) { dispatch({ type: "RESTORE_POWER", x: b.x, y: b.y }); if (missingFuses(state) === 0) play("lift"); }
            break;
          }
          if (key === "w" || key === "arrowup") dispatch({ type: "MOVE", dx: 0, dy: -1 });
          else if (key === "s" || key === "arrowdown") dispatch({ type: "MOVE", dx: 0, dy: 1 });
          else if (key === "a" || key === "arrowleft") dispatch({ type: "MOVE", dx: -1, dy: 0 });
          else if (key === "d" || key === "arrowright") dispatch({ type: "MOVE", dx: 1, dy: 0 });
          else if (key === "i") dispatch({ type: "TOGGLE_INVENTORY" });
          else if (key === "x") dispatch({ type: "TOGGLE_STEALTH" });
          else if (key === "f") { dispatch({ type: "TOGGLE_FLASHLIGHT" }); play("step"); }
          break;
        case "QUIZ":
          if (key >= "1" && key <= "4") dispatch({ type: "QUIZ_ANSWER", index: parseInt(key) - 1 });
          break;
        case "COMBAT":
          // fights on the map: turn (free), step back
          if (firstPerson && !state.arena && (key === "arrowleft" || key === "arrowright")) { setFacing((f) => turn(f, key === "arrowleft" ? -1 : 1)); break; }
          if (firstPerson && !state.arena && key === "arrowdown") { dispatch({ type: "STEP_BACK" }); break; }
          // the NEXUS fight: turn to face him, dodge his charge, tell him to sit
          if (state.arena && (key === "arrowleft" || key === "arrowright")) { dispatch({ type: "ARENA_TURN", by: key === "arrowleft" ? -1 : 1 }); break; }
          if (state.arena && key === "arrowdown") { dispatch({ type: "ARENA_DODGE" }); break; }
          if (state.arena && key === "c") { dispatch({ type: "ARENA_SIT" }); break; }
          if (key === "a") dispatch({ type: "ATTACK" });
          else if (key === "s" && firstPerson && !state.arena) dispatch({ type: "SHOVE" });
          else if (key === "q") dispatch({ type: "SPECIAL" });
          else if (key === "f") dispatch({ type: "FLEE" });
          else if (key === "1") dispatch({ type: "SKILL", skillIndex: 0 });
          else if (key === "2") dispatch({ type: "SKILL", skillIndex: 1 });
          else if (key === "3") dispatch({ type: "SKILL", skillIndex: 2 });
          else if (key >= "4" && key <= "9") dispatch({ type: "USE_ITEM", itemIndex: parseInt(key) - 4 });
          break;
        case "DIALOGUE":
          if (state.dialogueChoices) {
            if (key >= "1" && key <= "9") {
              const idx = parseInt(key) - 1;
              if (idx < state.dialogueChoices.length) {
                dispatch({ type: "SELECT_DIALOGUE_CHOICE", choiceIndex: idx });
              }
            }
          } else {
            if (key === "enter" || key === " ") dispatch({ type: "ADVANCE_DIALOGUE" });
          }
          break;
        case "INVENTORY":
          if (key === "i") dispatch({ type: "TOGGLE_INVENTORY" });
          else if (key >= "1" && key <= "9") dispatch({ type: "USE_ITEM", itemIndex: parseInt(key) - 1 });
          break;
        case "SHOP":
          if (!state.haggle) {
            if (key === "escape") dispatch({ type: "SHOP_LEAVE" });
            else if (key === "h") dispatch({ type: "SHOP_HAGGLE" });
            else if (key >= "1" && key <= "9") dispatch({ type: "SHOP_BUY", index: parseInt(key) - 1 });
            break;
          }
        // haggling: typed like a puzzle
        // falls through
        case "PUZZLE":
        case "LOCKDOWN":
        case "UPLINK":
          if (key === "escape") dispatch({ type: "PUZZLE_QUIT" });
          else if (key === "backspace") dispatch({ type: "PUZZLE_BACKSPACE" });
          else if (key === "enter") submitTyped();
          else if (key.length === 1 && /^[a-zA-Z0-9 {}_]$/.test(key)) dispatch({ type: "PUZZLE_INPUT", char: key });
          break;
        case "PERK":
          if (key >= "1" && key <= "3") dispatch({ type: "PICK_PERK", index: parseInt(key) - 1 });
          break;
        // QTE: QtePanel listens on window itself · TALK: TalkPanel has its own input
        case "GAME_OVER":
        case "WIN":
          if (key === "r") dispatch({ type: "RESTART" });
          break;
      }
    },
    [state, submitTyped, descending, skipTrip, firstPerson, facing, toggleView, inspecting, memory.affection]
  );

  const view = narrow ? VIEWPORT.narrow : VIEWPORT.wide;
  const darkHere = isDark(state);
  // the map / 3D view stays up whenever you're not fighting: talking, shopping, hacking a terminal,
  // picking a perk or answering her quiz used to make it vanish (and the whole screen jump)
  const calmMode = (["EXPLORE", "INVENTORY", "DIALOGUE", "SHOP", "PUZZLE", "UPLINK", "QUIZ", "PERK"] as string[]).includes(state.mode);
  const mapLines = calmMode
    ? renderMap(state, view.w, view.h, paranoia?.fake ?? null, seenRef.current.floors.get(floorNow), trail.slice(1), undefined,
        !state.talk && !plans.current.floors.has(floorNow) ? planSpot(state, floorNow) : null, // trail[0] is where you stand
        darkHere, null, plans.current.floors.has(floorNow))
    : [];
  const look = floorLook(floorNow);
  const exploring = calmMode;
  const facingRack = firstPerson && !!state.player && solidMap(state)[state.player.y + FACING_STEP[facing].dy]?.[state.player.x + FACING_STEP[facing].dx] === "#";
  const facingBody = firstPerson && !!state.player && !state.talk && (() => {
    const b = bodyOn(state, state.player!.floor);
    return !!b && b.x === state.player!.x + FACING_STEP[facing].dx && b.y === state.player!.y + FACING_STEP[facing].dy;
  })();
  const onYou = fightOnMap && state.player ? state.enemies.filter((e) => e.alive && e.floor === state.player!.floor && Math.max(Math.abs(e.x - state.player!.x), Math.abs(e.y - state.player!.y)) === 1) : [];
  const relDir = (e: { x: number; y: number }) => {
    const d = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]].findIndex(([dx, dy]) => dx === Math.sign(e.x - state.player!.x) && dy === Math.sign(e.y - state.player!.y));
    return ["ahead", "ahead-right", "right", "behind-right", "behind", "behind-left", "left", "ahead-left"][(((d - facing) % 8) + 8) % 8];
  };
  const fpView = firstPerson && (exploring || fightOnMap) && state.player ? firstPersonView(state, facing, 64, viewRows, fpTime, stepBob, [
      ...(() => { const spot = !plans.current.floors.has(floorNow) && !state.talk ? planSpot(state, floorNow) : null; return spot ? [planSprite(spot.x, spot.y)] : []; })(),
      ...(() => { const b = !state.talk ? bodyOn(state, floorNow) : null; return b ? [bodySprite(b.x, b.y)] : []; })(),
      ...(state.sideJob?.kind === "fetch" && !state.sideJob.complete && state.sideJob.floor === floorNow && state.sideJob.item ? [lostSprite(state.sideJob.item.x, state.sideJob.item.y)] : []),
      ...(!state.talk ? ghostsOn(state, floorNow).filter((g) => !metGhosts.current.ids.has(g.id)).map((g) => ghostSprite(g.x, g.y, fpTime)) : []),
    ], lowHp || !!state.birthday, {
      alerted: alertedEnemies(state),
      pos: slide ? (e) => {
        const from = slide.from[e.id];
        if (!from) return e;
        const t = Math.min(1, (slide.now - slide.at) / SLIDE_MS), k = 1 - (1 - t) * (1 - t); // ease out
        return { x: from.x + (e.x - from.x) * k, y: from.y + (e.y - from.y) * k };
      } : undefined,
    }) : null;
  const hasPlan = plans.current.floors.has(floorNow);
  // the plan, if you have it. If she's cold with you, it's been edited (it lies about the stairs and one wall)
  const lies = hasPlan && moodOf(state.iswAffection) === "cold" ? planLies(state, floorNow) : null;
  const miniMap = fpView && hasPlan ? renderMap(state, 17, 17, paranoia?.fake ?? null, seenRef.current.floors.get(floorNow), trail.slice(1), wallFeatures(state, floorNow), null, darkHere, lies) : [];
  // on a floor built from rooms: the room you're in (in a doorway: the last one); hand-drawn floors: by area
  const builtFromRooms = !!state.player && !state.talk && state.maps[floorNow]?.length === GEN_H && state.maps[floorNow]?.[0]?.length === GEN_W;
  const roomHere = builtFromRooms ? roomNameAt(floorNow, state.seed, FLOOR_MAPS[floorNow], state.player!.x, state.player!.y) : null;
  const lastRoom = useRef("");
  if (roomHere) lastRoom.current = roomHere;
  // the room's own light (3D only): dim, flickering, or the red alarm light
  const roomLight = builtFromRooms ? roomLightAt(floorNow, state.seed, FLOOR_MAPS[floorNow], state.player!.x, state.player!.y) : null;
  const lastLight = useRef<string>("normal");
  if (roomLight) lastLight.current = roomLight;
  const zone = state.player ? (builtFromRooms ? roomHere ?? lastRoom.current : zoneName(floorNow, state.player.x, state.player.y, state.maps[floorNow]?.[0]?.length ?? 40, state.maps[floorNow]?.length ?? 20)) : "";
  const icon = ICONS.find((i) => i.id === cosmetics.icon)?.char ?? "@";
  const theme = hasPerk(state.player, "vampiric") ? "game-theme-blood" : cosmetics.theme !== "matrix" ? `game-theme-${cosmetics.theme}` : "";
  const fighting = state.currentEnemy && (state.mode === "COMBAT" || state.mode === "QTE" || state.mode === "LOCKDOWN");
  const typing = (state.mode === "PUZZLE" && !isClickPuzzle(state.currentPuzzle)) || state.mode === "LOCKDOWN" || state.mode === "UPLINK" || (state.mode === "SHOP" && state.haggle);
  const hudLines = renderHUD(state);
  // The 'stay' ending of the talk run plays its takeover once, on top of everything
  const stayedAndTaken = state.mode === "WIN" && !!state.talk?.flags.includes("stayed") && !takeoverSeen;
  useEffect(() => { if (state.mode !== "WIN") setTakeoverSeen(false); }, [state.mode]); // a new run plays it again

  return (
    <div className={`w-full max-w-5xl mx-auto ${theme}`}>
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleKey}
      className={`relative w-full font-mono text-xs outline-none focus:outline-none overflow-hidden ${fx ? (fx.kind === "nuke" ? "fx-shake-big" : fx.kind === "perfect" ? "" : "fx-shake") : ""}`}
    >
      {fx && <div key={fx.id} className={`fx-flash fx-flash-${fx.kind}`} />}
      {bossIntro && <BossIntro enemy={bossIntro} onDone={() => setBossIntro(null)} />}
      {paranoia && (
        <div key={paranoia.id} className="paranoia-banner absolute left-0 right-0 top-1/3 z-30 text-center text-destructive font-bold text-lg sm:text-2xl pointer-events-none px-4">
          {paranoia.text}
        </div>
      )}
      {/* In a run the terminal is exactly one screen tall (desktop): the log gets whatever room is left */}
      <div className={`border border-border bg-card overflow-hidden flex flex-col ${oneScreen ? "md:h-[calc(100dvh-3.5rem)]" : ""}`}>
        {/* Title bar */}
        <div className="flex items-center gap-2 px-3 py-1.5 border-b border-border bg-card/80">
          <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
          <span className="text-muted-foreground text-[10px] ml-2">
            mainframe_breach.exe — {state.mode}
          </span>
          <button
            onClick={() => { setMuted(!muted); setMutedState(!muted); }}
            className="ml-auto text-[10px] text-muted-foreground hover:text-primary"
            aria-label={muted ? "Unmute sound" : "Mute sound"}
          >
            {muted ? "🔇" : "🔊"}
          </button>
        </div>

        {/* Game content */}
        <div ref={contentRef} className={`p-4 space-y-2 game-log-scroll ${oneScreen ? "md:flex-1 md:min-h-0 md:flex md:flex-col md:overflow-y-auto" : ""}`}>
          {state.mode === "CLASS_SELECT" && <PhotosensitivityWarning />}
          {state.mode === "CLASS_SELECT" && !introDone && <IntroScreen onDone={() => setIntroDone(true)} />}

          {state.mode === "CLASS_SELECT" && introDone && (
            <>
              {examBlocked ? (
                <div className="border border-pink-400/60 p-4 space-y-3 font-mono text-xs">
                  <p className="isw-chan-line">[ISW-Chan] that's {EXAM_RUN_LIMIT} runs today. it's exam season.</p>
                  <p className="isw-chan-line">[ISW-Chan] close the tab. open your notes. go study. i'll still be here tomorrow. (i'm always here.)</p>
                  {!quiz && (
                    <button onClick={() => { setQuiz(askQuestion()); setQuizResult(null); }} className="border border-border px-3 py-1 text-muted-foreground hover:border-primary hover:text-primary">i studied. i swear.</button>
                  )}
                  {quiz && (
                    <div className="space-y-2">
                      <p className="isw-chan-line">[ISW-Chan] oh yeah? prove it. {quiz.q.q}</p>
                      <div className="grid grid-cols-2 gap-1">
                        {quiz.options.map((o) => (
                          <button key={o} disabled={!!quizResult} onClick={() => {
                            const right = o === quiz.q.answer;
                            setQuizResult({ right, answer: quiz.q.answer });
                            if (!right) setMemory((m) => { const next = adjustAffection(m, -1); saveMemory(next); return next; });
                          }} className={`border px-2 py-1 text-left ${quizResult && o === quiz.q.answer ? "border-green-500 text-green-300" : "border-border hover:border-primary disabled:opacity-60"}`}>{o}</button>
                        ))}
                      </div>
                      {quizResult?.right && (
                        <>
                          <p className="isw-chan-line">[ISW-Chan] ...fine. you actually studied. one more run. ONE.</p>
                          <button onClick={() => { setExamBlocked(false); setQuiz(null); setQuizzed(true); }} className="border border-primary px-3 py-1 text-primary">play</button>
                        </>
                      )}
                      {quizResult && !quizResult.right && (
                        <>
                          <p className="isw-chan-line">[ISW-Chan] ...liar. it's "{quizResult.answer}". go study.</p>
                          <button onClick={() => { setQuiz(askQuestion()); setQuizResult(null); }} className="border border-border px-3 py-1 text-muted-foreground hover:border-primary">another question</button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {onPurge && (
                    <button onClick={onPurge} className="block [@media(pointer:coarse)]:hidden w-full text-left border border-red-500/50 hover:border-red-400 hover:bg-red-500/10 p-3 mb-3 font-mono text-xs">
                      <span className="text-red-400 font-bold">▶ LEGALLY DISTINCT.exe</span> <span className="border border-amber-400 px-1 font-bold text-amber-300">PROTOTYPE</span> <span className="text-muted-foreground">— a shooter that is not that other game. Stairs, lifts, a paper cutter, and robots who hate you. Needs a mouse and keyboard.</span>
                    </button>
                  )}
                  {saved && (
                    <div className="border border-primary/50 bg-primary/5 p-3 font-mono text-xs flex flex-wrap items-center gap-3 mb-3">
                      <span className="text-primary text-glow">▶ Your last run: {saved.state.player!.className}, LV {saved.state.player!.level}, {FLOOR_NAMES[saved.state.player!.floor]}</span>
                      <span className="text-muted-foreground">saved {Math.max(1, Math.round((Date.now() - saved.savedAt) / 60000))} min ago{saved.interrupted ? " · mid-fight" : ""}</span>
                      <button onClick={continueRun} className="border border-primary px-2 py-1 hover:bg-primary hover:text-primary-foreground">Continue</button>
                      <button onClick={() => { clearRun(); setSaved(null); }} className="border border-border px-2 py-1 text-muted-foreground hover:border-destructive hover:text-destructive">Throw it away</button>
                    </div>
                  )}
                  <ClassSelect modifier={modifier} onModifier={setModifier} flagsFound={flags.length} forced={chanPick} onSelect={beginRun} />
                </>
              )}
              <CosmeticsPicker found={found} choice={cosmetics} onChange={updateCosmetics} />
              <IswChanMemoryPanel memory={memory} onChange={setMemory} />
            </>
          )}

          {state.mode === "TALK" && state.talk && <TalkPanel state={state} dispatch={dispatch} narrow={narrow} />}

          {(state.mode === "ENDING" || (state.mode === "GAME_OVER" && state.ending?.kicked)) && state.ending && <EndingPanel state={state} dispatch={dispatch} />}


          {state.mode === "PERK" && state.perkChoices && (
            <PerkPanel choices={state.perkChoices} onPick={(index) => dispatch({ type: "PICK_PERK", index })} />
          )}

          {ride && (
            <LiftRide key={ride.n} rows={viewRows} from={ride.from} to={ride.to} crash={ride.crash} deep={ride.deep} onDone={() => setRide(null)} />
          )}

          {state.mode === "HER_ROOM" && !ride && <HerRoom rows={viewRows} onPull={() => dispatch({ type: "PULL_PLUG" })} />}

          {state.mode === "PUZZLE" && isClickPuzzle(state.currentPuzzle) && <TerminalPanel key={state.currentPuzzle!.id} state={state} dispatch={dispatch} />}

          {state.mode === "QUIZ" && state.quiz && (
            <div className="border border-pink-400/60 p-3 space-y-2 font-mono text-xs">
              <p className="isw-chan-line">[ISW-Chan] pop quiz. {state.quiz.q}</p>
              <div className="grid grid-cols-2 gap-1">
                {state.quiz.options.map((o, i) => (
                  <button key={o} onClick={() => dispatch({ type: "QUIZ_ANSWER", index: i })} className="border border-border px-2 py-1 text-left hover:border-pink-400">
                    <span className="text-pink-300">[{i + 1}]</span> {o}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-muted-foreground">right: she opens this floor's doors. wrong: she locks you in with something.</p>
            </div>
          )}

          {state.mode === "SHRINE" && (
            <ShrineRoom solvedBefore={!!state.shrineFound} onSolved={() => dispatch({ type: "SHRINE_SOLVED" })} onLeave={() => dispatch({ type: "SHRINE_LEAVE" })} />
          )}

          {descending && state.mode === "EXPLORE" && !ride && (
            <div className="flex flex-col items-center">
              <pre className="text-primary leading-none text-[11px] select-none overflow-hidden max-w-full cursor-pointer" onClick={skipTrip} title="click to skip">
                {descentFrame(WAY_DOWN[descending.to] ?? "stairs", descending.t, view.w, view.h, descending.from, descending.to, FLOOR_NAMES[descending.to] ?? "").join("\n")}
              </pre>
            </div>
          )}

          {fpView && !ride && !(descending && state.mode === "EXPLORE") && (
            // the view and the small map side by side, the header and hint lined up with them
            <div className="mx-auto w-fit max-w-full">
              <div className={`flex justify-between gap-4 text-[10px] mb-1 ${look.accent}`}>
                <span className="font-bold">▣ {FLOOR_NAMES[floorNow]} · {zone}</span>
                {fightOnMap
                  ? <span className={onYou.some((e) => relDir(e) !== "ahead") ? "text-red-400 font-bold animate-pulse" : "text-red-300"}>
                      ⚔ {onYou.length} on you: {onYou.map(relDir).join(", ")}
                    </span>
                  : <span className="opacity-80">facing {FACING_NAME[facing]} {FACING_ARROW[facing]}</span>}
              </div>
              <div className="flex items-start gap-3">
                <div className="relative">
                  {crawling ? <VentCrawl key={crawling} rows={viewRows} onDone={() => setCrawling(0)} /> : (
                  <pre className={`rc-view fp-floor-${floorNow} room-light-${builtFromRooms ? lastLight.current : "normal"} leading-none text-[11px] lg:text-[12px] select-none overflow-hidden ${isNight(new Date()) ? "brightness-75" : ""}`} aria-hidden="true">
                    {fpView.map((row, r) => <div key={r}>{runs(row).map((run, i) => <span key={i} className={run.cls}>{run.text}</span>)}</div>)}
                  </pre>
                  )}
                  {glitchOut && (
                    <pre key={glitchOut.n} className="chan-glitch-out absolute inset-0 z-10 flex items-center justify-center overflow-hidden text-pink-300 leading-none text-[6px] lg:text-[7px] select-none pointer-events-none bg-black/90 [text-shadow:0_0_6px_hsl(330_100%_60%/0.8)]" aria-hidden="true">
                      {PORTRAITS[glitchOut.key].join("\n")}
                    </pre>
                  )}
                  {inspecting && (
                    <div className="absolute top-2 inset-x-4 border border-amber-400/60 bg-black/90 px-3 py-2 text-[11px] text-amber-100 space-y-0.5">
                      {inspecting.lines.map((l, i) => <p key={i} className={l.startsWith("[E]") ? "text-amber-300 animate-pulse" : l.startsWith('"') ? "text-zinc-100 italic" : ""}>{l}</p>)}
                      {inspecting.art && (
                        <pre className="mx-auto w-fit border-4 border-b-[14px] border-zinc-200 bg-black text-pink-300 leading-none text-[7px] mt-1">{inspecting.art.join("\n")}</pre>
                      )}
                    </div>
                  )}
                  {notice && !whisper && (
                    <div key={notice.n} className="absolute bottom-1 inset-x-0 text-center text-cyan-300 text-[11px] pointer-events-none">{notice.text}</div>
                  )}
                  {whisper && (
                    <div key={whisper.n} className="absolute bottom-1 inset-x-0 text-center text-pink-300 text-[11px] isw-chan-line pointer-events-none">[ISW-Chan] {whisper.text}</div>
                  )}
                </div>
                <MapCorner state={state} plan={hasPlan ? (
                  <pre className={`leading-none text-[8px] tracking-wider select-none border border-border/60 p-1 ${look.bg}`} aria-label="minimap">
                    {miniMap.map((line, i) => (
                      <div key={i}>
                        {line.map((c, j) => (
                          <span key={j} className={c.ch === "@" ? "text-primary text-glow" : c.cls} style={c.delay !== undefined ? { animationDelay: `${c.delay}s` } : undefined}>{c.ch === "@" ? FACING_ARROW[facing] : c.ch}</span>
                        ))}
                      </div>
                    ))}
                  </pre>
                ) : null} />
              </div>
              {/* only what E would do right now: all the keys are listed at the bottom */}
              <div className="h-4 text-[10px] text-amber-300 mt-1 text-center">
                {!fightOnMap && (facingBody ? "[E] look" : facingRack && "[E] inspect the rack")}
              </div>
            </div>
          )}

          {mapLines.length > 0 && !fpView && !ride && !(descending && state.mode === "EXPLORE") && (
            <div className="flex flex-col items-center">
              <div className={`w-fit max-w-full flex justify-between gap-4 text-[10px] mb-1 ${look.accent}`}>
                <span className="font-bold">▣ {FLOOR_NAMES[floorNow]}</span>
                <span className="opacity-80">{zone}</span>
              </div>
              <pre className={`text-foreground leading-none tracking-widest text-[11px] select-none overflow-hidden max-w-full px-1 py-0.5 ${look.bg}`}>
                {mapLines.map((line, i) => (
                  <div key={i}>
                    {line.map((c, j) => (
                      <span key={j} className={c.cls} style={c.delay !== undefined ? { animationDelay: `${c.delay}s` } : undefined}>{c.ch === "@" ? icon : c.ch}</span>
                    ))}
                  </div>
                ))}
              </pre>
              <Legend />
            </div>
          )}

          {/* In a fight on the map, a quick-time event covers the combat panel. They share one grid cell,
              so the view above them keeps its size. */}
          {fighting && state.currentEnemy && (
            <div className="grid shrink-0 [&>*]:[grid-area:1/1] [&>*]:min-w-0">
              <div className={qteOnMap ? "invisible" : ""}>
                <CombatPanel state={state} dispatch={dispatch} narrow={narrow} compact={state.mode === "LOCKDOWN" || fightOnMap} onMap={fightOnMap} />
              </div>
              {qteOnMap && (
                <QtePanel key={qteKey.current.n} qte={state.qte!} onResolve={(result, accuracy, text) => dispatch({ type: "QTE_RESOLVE", result, accuracy, text })} />
              )}
            </div>
          )}

          {/* The combat panel already shows these in a fight on the map */}
          {state.player && !fightOnMap && (
            <div className="flex items-start gap-2 border-t border-border pt-1">
              <div className="text-primary text-glow text-[10px] space-y-0.5 min-w-0 flex-1">
                {hudLines.map((line, i) => <div key={i}>{line}</div>)}
              </div>
              {!state.talk && !fpView && <IswChanCam state={state} />}
            </div>
          )}

          {!fightOnMap && state.mode === "QTE" && state.qte && (
            <QtePanel key={qteKey.current.n} qte={state.qte} onResolve={(result, accuracy, text) => dispatch({ type: "QTE_RESOLVE", result, accuracy, text })} />
          )}

          {state.mode === "LOCKDOWN" && <LockdownPanel key={state.currentPuzzle?.id} state={state} dispatch={dispatch} />}

          {state.mode === "SHOP" && <ShopPanel state={state} dispatch={dispatch} />}

          {state.mode === "UPLINK" && <UplinkPanel found={found} />}

          {/* Typed answer display (desktop; phones get a real input in MobileControls) */}
          {typing && (
            <div className="text-amber-300 text-sm font-bold font-mono border border-border p-2 bg-card/60 hidden md:block">
              <div>ANSWER: {state.puzzleInput}<span className="animate-pulse">_</span></div>
              <div className="text-[10px] text-muted-foreground mt-1">Type answer · ENTER to submit{state.mode !== "LOCKDOWN" && " · ESC to quit"}</div>
            </div>
          )}

          {/* Dialogue choices */}
          {state.mode === "DIALOGUE" && state.dialogueChoices && (
            <DialogueChoicesUI choices={state.dialogueChoices} dispatch={dispatch} />
          )}

          {/* Mobile controls: right under the map so a phone never has to scroll between them */}
          <MobileControls state={state} dispatch={dispatch} onSubmitTyped={submitTyped} fp={firstPerson ? {
            step: (dir) => { const st = FACING_STEP[facing]; if (canStep(state, st.dx * dir, st.dy * dir)) dispatch({ type: "MOVE", dx: st.dx * dir, dy: st.dy * dir }); },
            turn: (by) => setFacing((f) => turn(f, by)),
          } : undefined} />

          <div
            ref={logRef}
            className={`h-32 md:h-44 overflow-y-auto border-t border-border pt-2 scroll-smooth game-log-scroll ${oneScreen ? "md:h-auto md:flex-1 md:shrink-0" : ""}`}
            style={oneScreen ? { minHeight: minLogHeight } : undefined}
          >
            {groupRepeats(state.narrated ? state.log.map(narrate) : state.log).map((line, i) => (
              <div
                key={i}
                className={`leading-relaxed whitespace-pre-wrap ${
                  state.narrated && line && !line.startsWith(ISW_CHAN_TAG) && !line.startsWith("[xX_")
                    ? "text-pink-200/90 italic" // she's narrating
                    : line.startsWith(ISW_CHAN_TAG)
                    ? "isw-chan-line"
                    : line.startsWith(">>>") || line.startsWith("╔") || line.startsWith("║") || line.startsWith("╚")
                    ? "text-primary text-glow"
                    : line.startsWith(">>")
                    ? "text-yellow-400"
                    : line.startsWith("🎲")
                    ? "text-cyan-400"
                    : line.startsWith(">") && !line.startsWith(">>")
                    ? "text-accent-foreground font-bold"
                    : line.startsWith("═══")
                    ? "text-destructive font-bold"
                    : "text-foreground/80"
                }`}
              >
                {line || "\u00A0"}
              </div>
            ))}
          </div>

          {/* Controls hint (desktop) */}
          <div className="text-muted-foreground text-[9px] border-t border-border pt-1 hidden md:block">
            {state.mode === "EXPLORE" && (firstPerson
              ? "W/S: Step | A/D: Turn | E: Inspect | F: Flashlight | V: Map view | I: Inventory | X: Stealth | Walk into terminals, shops and uplinks to use them"
              : `WASD/Arrows: Move | F: Flashlight | E: Use | I: Inventory | X: Stealth | Walk into T for puzzles, $ to shop, U to upload flags${narrow ? "" : " | V: First person"}`)}
            {state.mode === "COMBAT" && fightOnMap && "←/→: Turn, it's free. You hit what you're facing."}
            {state.mode === "COMBAT" && !fightOnMap && (state.arena ? "←/→: Turn to face him | A: Attack | ↓: Dodge his charge | C: \"Sit.\" | Q/1: Special | 2-3: Skills | 4-9: Items" : "A: Attack | Q/1: Special (QTE) | 2-3: Skills | 4-9: Items | F: Flee")}
            {state.mode === "QTE" && "Quick-time event! Follow the prompt."}
            {state.mode === "SHOP" && !state.haggle && "1-7: Buy | H: Haggle | Esc: Leave"}
            {state.mode === "UPLINK" && "Type a flag | Enter: Upload | Esc: Disconnect"}
            {state.mode === "DIALOGUE" && state.dialogueChoices && "1-" + state.dialogueChoices.length + ": Select response"}
            {state.mode === "DIALOGUE" && !state.dialogueChoices && "Enter/Space: Close"}
            {state.mode === "INVENTORY" && "I: Close | 1-9: Use Item"}
            {state.mode === "PERK" && "1-3: Pick a perk"}
            {state.mode === "TALK" && "Type what you do or say · 'help' for commands"}
            {state.mode === "PUZZLE" && (isClickPuzzle(state.currentPuzzle) ? "Click to solve | Esc: Quit" : "Type answer | Enter: Submit | Esc: Quit")}
            {(state.mode === "GAME_OVER" || state.mode === "WIN") && "R: Restart"}
          </div>

        </div>
      </div>
    </div>
    {stayedAndTaken && <StayEnding onDone={() => setTakeoverSeen(true)} />}
    {(state.mode === "GAME_OVER" || state.mode === "WIN") && (
      <ScoreSubmit
        state={state}
        flags={flags}
        badge={cosmetics.badge}
        deathText={DEATH_TEXTS.find((d) => d.id === cosmetics.death)?.text ?? "RUN TERMINATED"}
        onSubmitted={onScoreSubmitted}
        runToken={runToken}
      />
    )}
    </div>
  );
};

export default GameTerminal;
