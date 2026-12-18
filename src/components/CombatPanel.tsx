/* ====================================================
   The fight itself: who you're up against (big portrait),
   both health bars, and what you can do. The portrait
   jolts once when you land a hit; your bar does when
   you take one.
   ==================================================== */

import { useEffect, useRef, useState } from "react";
import type { GameState } from "@/game/types";
import { enemyArt, bar, barColor } from "@/game/combatart";
import { TRAIT_LABEL, INTENT_LABEL, swarmLeft } from "@/game/traits";
import { arenaView } from "@/game/firstperson";
import { where } from "@/game/engine";
import type { Cell } from "@/game/raycaster";

function runs(row: Cell[]): { cls: string; text: string }[] {
  const out: { cls: string; text: string }[] = [];
  for (const cell of row) {
    const last = out[out.length - 1];
    if (last && last.cls === cell.cls) last.text += cell.ch;
    else out.push({ cls: cell.cls, text: cell.ch });
  }
  return out;
}

const STATUS: Record<string, string> = { poison: "☠ poisoned", burn: "🔥 burning", stun: "💫 stunned", slow: "🐌 slowed", bleed: "🩸 bleeding", exposed: "🎯 exposed" };

const SIZE = {
  big: "leading-none text-[4px] sm:text-[6px]",
  mid: "leading-none text-[6px] sm:text-[8px]",
  small: "leading-tight text-[10px] sm:text-[13px]",
};

interface Props { state: GameState; dispatch: React.Dispatch<any>; narrow: boolean; compact?: boolean; onMap?: boolean }

const CombatPanel = ({ state, dispatch, narrow, compact, onMap }: Props) => {
  const e = state.currentEnemy;
  const p = state.player;
  // hits: re-key the animated bits so each hit plays once
  const last = useRef<{ id?: string; ehp?: number; php?: number }>({});
  const [enemyHit, setEnemyHit] = useState<{ n: number; dmg: number } | null>(null);
  const [playerHit, setPlayerHit] = useState<{ n: number; dmg: number } | null>(null);
  useEffect(() => {
    if (!e || !p) return;
    const prev = last.current;
    if (prev.id === e.id && prev.ehp !== undefined && e.stats.hp < prev.ehp) setEnemyHit((h) => ({ n: (h?.n ?? 0) + 1, dmg: prev.ehp! - e.stats.hp }));
    if (prev.php !== undefined && p.stats.hp < prev.php) setPlayerHit((h) => ({ n: (h?.n ?? 0) + 1, dmg: prev.php! - p.stats.hp }));
    if (prev.id !== e.id) { setEnemyHit(null); setPlayerHit(null); }
    last.current = { id: e.id, ehp: e.stats.hp, php: p.stats.hp };
  }, [e?.id, e?.stats.hp, p?.stats.hp]); // eslint-disable-line react-hooks/exhaustive-deps

  // she grabbed your keyboard this turn (engine.ts herHands): show it for a couple of seconds
  const [grab, setGrab] = useState<{ text: string; good: boolean; id: number; at: number } | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const c = state.chanTyped;
    if (!c) return;
    setGrab({ ...c, at: Date.now() });
    const typing = window.setInterval(() => setTick((n) => n + 1), 60);
    const gone = window.setTimeout(() => { window.clearInterval(typing); setGrab(null); }, 2600);
    return () => { window.clearInterval(typing); window.clearTimeout(gone); };
  }, [state.chanTyped?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // the NEXUS fight is in first person: a clock for the view (faster while you're falling)
  const arena = state.arena;
  const [arenaTime, setArenaTime] = useState(0);
  useEffect(() => {
    if (!arena) return;
    const id = window.setInterval(() => setArenaTime((n) => n + 1), arena.falling !== undefined ? 90 : 500);
    return () => window.clearInterval(id);
  }, [!!arena, arena?.falling !== undefined]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!e || !p) return null;
  const art = enemyArt(e);
  const W = narrow ? 16 : 24;
  const act = (label: string, key: string, action: object, off = false) => (
    <button
      key={key}
      disabled={off || state.mode !== "COMBAT"}
      onClick={() => dispatch(action)}
      className="border border-border px-2 py-1 text-[10px] hover:border-primary hover:text-primary disabled:opacity-35 disabled:hover:border-border disabled:hover:text-inherit"
    >
      <span className="text-primary">[{key}]</span> {label}
    </button>
  );

  // fights on the map: the fight is in the 3D view above, so this is a slim strip. Both sides' numbers next
  // to each other, the last few lines of what happened (rolls, hits, the BRACE cue) and one row of buttons.
  if (onMap) {
    const feed = state.log.filter((l) => l.trim() && !l.startsWith("[A]ttack")).slice(-4);
    return (
      <div className="relative shrink-0 border border-destructive/40 bg-black/30 px-3 py-2 font-mono text-[11px] overflow-hidden space-y-1.5">
        {grab && (
          <div className="absolute inset-x-3 bottom-2 z-10" aria-live="polite" data-tick={tick}>
            <div className={`border px-2 py-1 bg-black/90 w-fit ${grab.good ? "border-pink-400 text-pink-200" : "border-red-500 text-red-300"}`}>
              [ISW-Chan] &gt; {grab.text.slice(0, Math.floor((Date.now() - grab.at) / 55))}<span className="animate-pulse">▌</span>
            </div>
          </div>
        )}
        <div className={`grid ${narrow ? "grid-cols-1" : "grid-cols-2"} gap-x-6 gap-y-1`}>
          <div key={`e${enemyHit?.n ?? 0}`} className={`min-w-0 ${enemyHit ? "combat-hit" : ""}`}>
            <div className="flex justify-between gap-2">
              <span className={`font-bold truncate ${e.isBoss ? "text-purple-300" : "text-destructive"}`}>⚔ {e.name}</span>
              <span className="text-muted-foreground shrink-0">AC {e.ac}</span>
            </div>
            <div className={barColor(e.stats.hp, e.stats.maxHp)}>{bar(e.stats.hp, e.stats.maxHp, 18)} <span className="text-foreground/70">{e.stats.hp}/{e.stats.maxHp}</span>
              {enemyHit && <span key={`d${enemyHit.n}`} className="text-red-400 font-bold ml-2">-{enemyHit.dmg}</span>}</div>
            <div className="text-[10px] flex flex-wrap gap-x-3">
              {e.trait && <span className="text-orange-300">{TRAIT_LABEL[e.trait]}{e.trait === "armored" && (e.armorHits ?? 0) > 0 ? ` (${e.armorHits})` : ""}</span>}
              {e.swarm && <span className="text-orange-300">✦ swarm: {swarmLeft(e)} of {e.swarm.count} left</span>}
              {e.shield && <span className="text-sky-300">◈ shield up</span>}
              {e.intent && <span className={e.intent === "attack" ? "text-muted-foreground" : "text-red-300 font-bold"}>next: {INTENT_LABEL[e.intent]}</span>}
              {e.statusEffects.length > 0 && <span className="text-amber-300">{e.statusEffects.map((st) => STATUS[st.type] ?? st.type).join(" · ")}</span>}
            </div>
          </div>
          <div key={`p${playerHit?.n ?? 0}`} className={`min-w-0 ${playerHit ? "combat-hurt" : ""}`}>
            <div className="flex justify-between gap-2">
              <span className="text-primary font-bold">{p.className} · LV {p.level}</span>
              {p.comboCount > 0 && <span className="text-yellow-300">⚡ combo x{p.comboCount}</span>}
            </div>
            <div className={barColor(p.stats.hp, p.stats.maxHp)}>{bar(p.stats.hp, p.stats.maxHp, 18)} <span className="text-foreground/70">HP {p.stats.hp}/{p.stats.maxHp}</span></div>
            {p.stats.maxMp > 0 && <div className="text-sky-400">{bar(p.stats.mp, p.stats.maxMp, 18)} <span className="text-foreground/70">MP {p.stats.mp}/{p.stats.maxMp}</span></div>}
            {p.statusEffects.length > 0 && <div className="text-amber-300 text-[10px]">{p.statusEffects.map((st) => STATUS[st.type] ?? st.type).join(" · ")}</div>}
          </div>
        </div>
        {/* what just happened */}
        <div className="border-t border-border/60 pt-1 text-[10px] leading-snug" aria-live="polite">
          {feed.map((l, i) => (
            <div key={`${state.log.length}-${i}`} className={`truncate ${l.includes("BRACE") ? "text-red-400 font-bold animate-pulse" : l.startsWith("🎲") ? "text-cyan-400" : l.startsWith("═══") ? "text-destructive font-bold" : i === feed.length - 1 ? "text-foreground/90" : "text-foreground/55"}`}>{l}</div>
          ))}
        </div>
        <div className="hidden md:flex flex-wrap gap-1">
          {act("Attack", "A", { type: "ATTACK" })}
          {p.skills[0] && act(`${p.skills[0].name}${p.skills[0].currentCooldown ? ` · ${p.skills[0].currentCooldown}t` : ""}`, "Q", { type: "SPECIAL" }, p.skills[0].currentCooldown > 0 || p.stats.mp < p.skills[0].mpCost)}
          {p.skills.slice(1, 3).map((sk, i) => act(`${sk.name} ${sk.mpCost}MP${sk.currentCooldown ? ` · ${sk.currentCooldown}t` : ""}`, String(i + 2), { type: "SKILL", skillIndex: i + 1 }, p.stats.mp < sk.mpCost || sk.currentCooldown > 0))}
          {p.inventory.slice(0, 6).map((it, i, all) => all.findIndex((o) => o.name === it.name) !== i ? null
            : act(`${it.name}${all.filter((o) => o.name === it.name).length > 1 ? ` ×${all.filter((o) => o.name === it.name).length}` : ""}`, String(i + 4), { type: "USE_ITEM", itemIndex: i }))}
          {act("Step back", "↓", { type: "STEP_BACK" })}
          {act("Flee", "F", { type: "FLEE" })}
        </div>
      </div>
    );
  }

  return (
    <div className="relative shrink-0 border border-destructive/40 bg-black/30 p-3 font-mono text-xs overflow-hidden">
      {grab && (
        <div className="absolute inset-x-3 bottom-3 z-10 space-y-1" aria-live="polite" data-tick={tick}>
          <div className="her-shove border border-border bg-card px-2 py-1 text-muted-foreground w-fit">&gt; your input ▌</div>
          <div className={`border px-2 py-1 bg-black/90 w-fit ${grab.good ? "border-pink-400 text-pink-200" : "border-red-500 text-red-300"}`}>
            [ISW-Chan] &gt; {grab.text.slice(0, Math.floor((Date.now() - grab.at) / 55))}<span className="animate-pulse">▌</span>
          </div>
        </div>
      )}
      <div className={`flex ${narrow ? "flex-col" : "flex-row"} gap-4 items-center`}>
        {/* NEXUS: you're in the chamber with him */}
        {!compact && arena && (
          <div className="flex-1 flex flex-col items-center min-w-0">
            <div className={`text-[10px] mb-1 ${arena.falling !== undefined ? "text-amber-300 font-bold" : arena.charge ? "text-red-400 font-bold animate-pulse" : "text-pink-300"}`}>
              {arena.falling !== undefined ? `▼ FALLING · ${arena.falling} turn${arena.falling === 1 ? "" : "s"} to the bottom`
                : arena.calm > 0 ? "NEXUS is lying down. ...don't."
                : arena.charge ? `NEXUS is crouched ${where(arena)}: ↓ DODGE`
                : arena.facing === arena.him ? "NEXUS is right in front of you" : `NEXUS is ${where(arena)}`}
            </div>
            <pre key={enemyHit?.n ?? 0} className={`rc-view fp-floor-5 leading-none text-[8px] sm:text-[10px] select-none overflow-hidden ${enemyHit ? "combat-hit" : ""}`} aria-hidden="true">
              {arenaView(arena, 56, 18, arenaTime).map((row, r) => <div key={r}>{runs(row).map((run, i) => <span key={i} className={run.cls}>{run.text}</span>)}</div>)}
            </pre>
            <div className="hidden md:flex gap-1 mt-1">
              <button onClick={() => dispatch({ type: "ARENA_TURN", by: -1 })} className="border border-border px-2 py-0.5 text-[10px] hover:border-primary"><span className="text-primary">[←]</span> turn</button>
              <button onClick={() => dispatch({ type: "ARENA_TURN", by: 1 })} className="border border-border px-2 py-0.5 text-[10px] hover:border-primary">turn <span className="text-primary">[→]</span></button>
              <button disabled={state.mode !== "COMBAT"} onClick={() => dispatch({ type: "ARENA_DODGE" })} className={`border px-2 py-0.5 text-[10px] hover:border-primary disabled:opacity-35 ${arena.charge ? "border-red-400 text-red-300" : "border-border"}`}><span className="text-primary">[↓]</span> dodge</button>
              <button disabled={state.mode !== "COMBAT"} onClick={() => dispatch({ type: "ARENA_SIT" })} className="border border-border px-2 py-0.5 text-[10px] hover:border-primary disabled:opacity-35"><span className="text-primary">[C]</span> "sit."</button>
            </div>
            {e.fragment && <div className="text-pink-300 text-[10px]">✦ possessed</div>}
          </div>
        )}

        {/* the enemy */}
        {!compact && !arena && (
          <div className="relative flex-1 flex justify-center min-w-0">
            <pre
              key={enemyHit?.n ?? 0}
              className={`${art.color} ${SIZE[art.size]} select-none overflow-hidden max-w-full ${enemyHit ? "combat-hit" : "combat-idle"} ${e.fragment ? "combat-possessed" : ""}`}
              aria-hidden="true"
            >{e.swarm
              ? (() => { const w = Math.max(...art.art.map((l) => l.length)); const copies = Math.max(1, Math.min(swarmLeft(e), Math.floor(64 / (w + 2)))); // as many as fit
                  return art.art.map((line) => Array(copies).fill(line.padEnd(w)).join("  ")).join("\n"); })()
              : art.art.join("\n")}</pre>
            {enemyHit && <span key={`d${enemyHit.n}`} className="combat-dmg absolute top-1/3 left-1/2 text-red-400 font-bold text-lg">-{enemyHit.dmg}</span>}
          </div>
        )}

        {/* the numbers */}
        <div className={`space-y-3 ${narrow ? "w-full" : "w-[22rem] shrink-0"}`}>
          <div>
            <div className="flex justify-between gap-2">
              <span className={`font-bold ${e.isBoss ? "text-purple-300" : "text-destructive"}`}>⚔ {e.name}{e.fragment ? " ✦ possessed" : ""}</span>
              <span className="text-muted-foreground">AC {e.ac}</span>
            </div>
            <div className={barColor(e.stats.hp, e.stats.maxHp)}>{bar(e.stats.hp, e.stats.maxHp, W)} <span className="text-foreground/70">{e.stats.hp}/{e.stats.maxHp}</span></div>
            {e.statusEffects.length > 0 && <div className="text-amber-300 text-[10px]">{e.statusEffects.map((s) => STATUS[s.type] ?? s.type).join(" · ")}</div>}
            {(e.trait || e.swarm) && (
              <div className="text-[10px] flex flex-wrap gap-x-3">
                {e.trait && <span className="text-orange-300">{TRAIT_LABEL[e.trait]}{e.trait === "armored" && (e.armorHits ?? 0) > 0 ? ` (${e.armorHits})` : ""}</span>}
                {e.swarm && <span className="text-orange-300">✦ swarm: {swarmLeft(e)} of {e.swarm.count} left</span>}
                {e.shield && <span className="text-sky-300">◈ shield up</span>}
                {e.intent && <span className={e.intent === "attack" ? "text-muted-foreground" : "text-red-300 font-bold"}>next: {INTENT_LABEL[e.intent]}</span>}
              </div>
            )}
            {e.behavior === "leech" && (e.stolen ?? 0) > 0 && <div className="text-yellow-400 text-[10px]">carrying 💰{e.stolen} of yours</div>}
          </div>

          <div className="text-center text-muted-foreground text-[10px] tracking-[0.4em]">— VS —</div>

          <div key={playerHit?.n ?? 0} className={playerHit ? "combat-hurt" : ""}>
            <div className="flex justify-between gap-2">
              <span className="text-primary font-bold">{p.className} · LV {p.level}</span>
              {p.comboCount > 0 && <span className="text-yellow-300">⚡ combo x{p.comboCount}</span>}
            </div>
            <div className={barColor(p.stats.hp, p.stats.maxHp)}>{bar(p.stats.hp, p.stats.maxHp, W)} <span className="text-foreground/70">HP {p.stats.hp}/{p.stats.maxHp}</span></div>
            {p.stats.maxMp > 0 && <div className="text-sky-400">{bar(p.stats.mp, p.stats.maxMp, W)} <span className="text-foreground/70">MP {p.stats.mp}/{p.stats.maxMp}</span></div>}
            {p.drone && <div className="text-cyan-300 text-[10px]">🤖 drone {bar(p.drone.hp, p.drone.maxHp, 8)} {p.drone.hp}/{p.drone.maxHp}</div>}
            {p.statusEffects.length > 0 && <div className="text-amber-300 text-[10px]">{p.statusEffects.map((s) => STATUS[s.type] ?? s.type).join(" · ")}</div>}
          </div>

          {/* what you can do (the keys still work; phones have their own buttons under this) */}
          <div className="hidden md:flex flex-wrap gap-1">
            {act("Attack", "A", { type: "ATTACK" })}
            {p.skills[0] && act(`${p.skills[0].name} (QTE)${p.skills[0].currentCooldown ? ` · ${p.skills[0].currentCooldown}t` : ""}`, "Q", { type: "SPECIAL" }, p.skills[0].currentCooldown > 0 || p.stats.mp < p.skills[0].mpCost)}
            {p.skills.slice(1, 3).map((sk, i) => act(`${sk.name} ${sk.mpCost}MP${sk.currentCooldown ? ` · ${sk.currentCooldown}t` : ""}`, String(i + 2), { type: "SKILL", skillIndex: i + 1 }, p.stats.mp < sk.mpCost || sk.currentCooldown > 0))}
            {act("Flee", "F", { type: "FLEE" })}
          </div>
          {p.inventory.length > 0 && (
            <div className="hidden md:flex flex-wrap gap-1">
              {/* the same item twice is one button: it uses the first one */}
              {p.inventory.slice(0, 6).map((it, i, all) => all.findIndex((o) => o.name === it.name) !== i ? null
                : act(`${it.name}${all.filter((o) => o.name === it.name).length > 1 ? ` ×${all.filter((o) => o.name === it.name).length}` : ""}`, String(i + 4), { type: "USE_ITEM", itemIndex: i }))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CombatPanel;
