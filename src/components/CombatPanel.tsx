/* ====================================================
   The fight itself: who you're up against (big portrait),
   both health bars, and what you can do. The portrait
   jolts once when you land a hit; your bar does when
   you take one.
   ==================================================== */

import { useEffect, useRef, useState } from "react";
import type { GameState } from "@/game/types";
import { enemyArt, bar, barColor } from "@/game/combatart";

const STATUS: Record<string, string> = { poison: "☠ poisoned", burn: "🔥 burning", stun: "💫 stunned", slow: "🐌 slowed", bleed: "🩸 bleeding", exposed: "🎯 exposed" };

const SIZE = {
  big: "leading-none text-[4px] sm:text-[6px]",
  mid: "leading-none text-[6px] sm:text-[8px]",
  small: "leading-tight text-[10px] sm:text-[13px]",
};

interface Props { state: GameState; dispatch: React.Dispatch<any>; narrow: boolean; compact?: boolean }

const CombatPanel = ({ state, dispatch, narrow, compact }: Props) => {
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

  return (
    <div className="border border-destructive/40 bg-black/30 p-3 font-mono text-xs">
      <div className={`flex ${narrow ? "flex-col" : "flex-row"} gap-4 items-center`}>
        {/* the enemy */}
        {!compact && (
          <div className="relative flex-1 flex justify-center min-w-0">
            <pre
              key={enemyHit?.n ?? 0}
              className={`${art.color} ${SIZE[art.size]} select-none overflow-hidden max-w-full ${enemyHit ? "combat-hit" : "combat-idle"} ${e.fragment ? "combat-possessed" : ""}`}
              aria-hidden="true"
            >{art.art.join("\n")}</pre>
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
