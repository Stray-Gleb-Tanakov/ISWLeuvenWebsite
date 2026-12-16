/* ====================================================
   A boss doesn't just start a fight. The lights go out,
   its portrait types itself in out of the dark, then its
   name, and ISW-Chan has something to say about it.
   About four seconds; any key or a click skips it.
   ==================================================== */

import { useEffect, useMemo, useState } from "react";
import type { Enemy } from "@/game/types";
import { enemyArt } from "@/game/combatart";
import { play } from "@/lib/sfx";

const DARK_MS = 600;     // lights out
const DRAW_MS = 1800;    // portrait types in
const NAME_AT = DARK_MS + DRAW_MS;
export const BOSS_INTRO_MS = NAME_AT + 1700;

/* Her take on each of them */
function chanLine(name: string): string {
  if (name.startsWith("HYDRA")) return "five heads. none of them agree with each other. sound familiar?";
  if (name.startsWith("ORACLE")) return "it already knows what you're going to do. so do i. you're going to press A.";
  if (name.startsWith("PHANTOM")) return "you didn't see it coming. that's the whole point of it.";
  if (name.startsWith("NEXUS")) return "my good boy. ...if you hurt him i will never, ever forgive you.";
  return "something big. try not to die, it's embarrassing.";
}

const SIZE = {
  big: "leading-none text-[4px] sm:text-[6px]",
  mid: "leading-none text-[6px] sm:text-[8px]",
  small: "leading-tight text-[10px] sm:text-[14px]",
};

const BossIntro = ({ enemy, onDone }: { enemy: Enemy; onDone: () => void }) => {
  const calm = useMemo(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false, []);
  const [start] = useState(() => Date.now() - (calm ? NAME_AT : 0));
  const [now, setNow] = useState(Date.now);
  const t = now - start;

  useEffect(() => {
    play("lightsOut");
    const slam = window.setTimeout(() => play("slam"), Math.max(0, start + NAME_AT - Date.now()));
    const tick = window.setInterval(() => setNow(Date.now()), 40);
    const end = window.setTimeout(onDone, start + BOSS_INTRO_MS - Date.now());
    const skip = (e: KeyboardEvent) => { if (!e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); e.stopPropagation(); onDone(); } };
    window.addEventListener("keydown", skip, true); // before the game sees it: no accidental attack
    return () => { window.clearTimeout(slam); window.clearInterval(tick); window.clearTimeout(end); window.removeEventListener("keydown", skip, true); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const art = enemyArt(enemy);
  const rows = Math.max(0, Math.min(art.art.length, Math.floor(((t - DARK_MS) / DRAW_MS) * art.art.length)));
  const named = t >= NAME_AT;
  const [title, subtitle] = enemy.name.split(" — ");

  return (
    <div
      className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-black cursor-pointer select-none boss-intro"
      onClick={onDone}
      role="dialog"
      aria-label={`Boss: ${enemy.name}`}
    >
      {t < DARK_MS && <p className="text-muted-foreground text-xs tracking-[0.5em] animate-pulse">▓▒░ the lights go out ░▒▓</p>}
      <pre className={`${art.color} ${SIZE[art.size]} min-h-0 overflow-hidden`} aria-hidden="true">
        {art.art.slice(0, rows).join("\n")}
      </pre>
      {named && (
        <div className="text-center space-y-1 boss-name">
          <p className="text-destructive text-2xl sm:text-3xl font-bold tracking-[0.3em] text-glow">{title}</p>
          {subtitle && <p className="text-muted-foreground text-xs tracking-[0.4em] uppercase">{subtitle}</p>}
          <p className="text-pink-300 text-xs pt-2">[ISW-Chan] {chanLine(enemy.name)}</p>
        </div>
      )}
      <p className="absolute bottom-2 text-[10px] text-muted-foreground">(any key to skip)</p>
    </div>
  );
};

export default BossIntro;
