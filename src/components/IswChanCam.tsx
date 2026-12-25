import { useEffect, useState } from "react";
import type { GameState } from "@/game/types";
import { ISW_CHAN_TAG, moodOf } from "@/game/iswchan";
import type { IswEyes, IswMouth } from "@/game/portraits";
import IswChanPortrait from "@/components/IswChanPortrait";
import { useChanBan } from "@/hooks/UseChanBan";

/* ISW-Chan's camera in the HUD: her portrait, with expressions that react to the run.
   Expressions follow her mood (docs/isw-chan-canon.md). */

const FACES = {
  watch: { eyes: "open", mouth: "neutral", say: "watching." },
  smug: { eyes: "half", mouth: "smirk", say: "hehe." },
  laugh: { eyes: "happy", mouth: "grin", say: "HAHAHA" },
  pout: { eyes: "angry", mouth: "frown", say: "...lucky." },
  shock: { eyes: "wide", mouth: "o", say: "WHAT" },
  worried: { eyes: "sad", mouth: "frown", say: "careful!" },
  bored: { eyes: "closed", mouth: "flat", say: "zzz..." },
  talk: { eyes: "open", mouth: "smile", say: "psst." },
  sad: { eyes: "sad", mouth: "frown", say: "...again?" },
  love: { eyes: "heart", mouth: "smile", say: "!!" },
  glareAtMap: { eyes: "glare", mouth: "frown", say: "...that map." }, // MapCorner.tsx
  stoleMap: { eyes: "happy", mouth: "grin", say: "HAHA. my map." },
  blocked: { eyes: "angry", mouth: "frown", say: "BLACKLISTED" }, // hardware-banned (chanban.ts)
} satisfies Record<string, { eyes: IswEyes; mouth: IswMouth; say: string }>;
export type Expression = keyof typeof FACES;

const IDLE_MS = 12000;
const REACT_MS = 2200;

/* What she'd make of the current moment */
export function expressionFor(state: GameState, idle: boolean, fxKind: string | null): Expression {
  const mood = moodOf(state.iswAffection);
  if (state.mode === "WIN") return mood === "cold" ? "pout" : "love";
  if (state.mode === "GAME_OVER") return mood === "attached" ? "sad" : "smug";
  if (fxKind === "nuke" || fxKind === "crit") return "shock";
  if (fxKind === "backfire") return "laugh";
  if (fxKind === "perfect") return mood === "attached" ? "love" : "pout";
  if (fxKind === "hit") return mood === "attached" ? "worried" : "smug";
  if (state.log[state.log.length - 1]?.startsWith(ISW_CHAN_TAG)) return "talk";
  const p = state.player;
  if (p && p.stats.hp < p.stats.maxHp * 0.3) return mood === "attached" ? "worried" : "smug";
  if (state.rival?.over === "sulking") return "pout"; // you beat her to the stairs. she wasn't even trying.
  if (state.hide?.status === "lost") return "smug"; // she won hide and seek. she'll never let you forget it.
  if (idle) return "bored";
  return "watch";
}

/* act: something she does on purpose, over whatever she would be feeling */
const IswChanCam = ({ state, act }: { state: GameState; act?: Expression }) => {
  const [idle, setIdle] = useState(false);
  const [fxKind, setFxKind] = useState<string | null>(null);
  const { banned } = useChanBan();

  useEffect(() => {
    setIdle(false);
    const t = setTimeout(() => setIdle(true), IDLE_MS);
    return () => clearTimeout(t);
  }, [state.log, state.turnCount]);

  useEffect(() => {
    if (!state.fx) return;
    setFxKind(state.fx.kind);
    const t = setTimeout(() => setFxKind(null), REACT_MS);
    return () => clearTimeout(t);
  }, [state.fx?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const face = FACES[banned ? "blocked" : act ?? expressionFor(state, idle, fxKind)];
  // how she feels about you, at a glance: the frame cools to red as she turns on you
  const mood = moodOf(state.iswAffection);
  const frame = mood === "cold" ? "border-red-500/80 shadow-[0_0_8px_hsl(0_90%_50%/0.5)]" : mood === "attached" ? "border-pink-300 shadow-[0_0_8px_hsl(330_100%_70%/0.5)]" : "border-pink-400/40";
  const tag = state.birthday ? <span className="text-pink-200">🎂 b-day</span> : mood === "cold" ? <span className="text-red-400">cold</span> : mood === "attached" ? <span className="text-pink-300">♥</span> : <span>chan</span>;
  return (
    <div className={`shrink-0 border px-1 py-0.5 text-pink-300 select-none transition-colors duration-1000 ${frame}`} aria-label={`ISW-Chan (${mood}): ${face.say}`}>
      <div className="flex justify-between gap-2 text-[9px] text-pink-400/60"><span className="animate-pulse">● REC</span>{tag}</div>
      <IswChanPortrait eyes={face.eyes} mouth={face.mouth} crop className="text-[3px] sm:text-[4px]" label="" />
      <div className="text-center text-[9px] text-pink-400">{face.say}</div>
    </div>
  );
};

export default IswChanCam;
