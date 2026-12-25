/* The corner next to the 3D view: the floor plan and ISW-Chan's camera. Without a plan she sits in
   its place. With one she sits beside it, glares at it now and then, and if she's cold with the
   player there's a small chance she sits on top of it and laughs. */

import { useEffect, useRef, useState, type ReactNode } from "react";
import IswChanCam from "@/components/IswChanCam";
import { moodOf } from "@/game/iswchan";
import type { GameState } from "@/game/types";

/* In milliseconds. */
const GLARE_EVERY = { min: 14_000, max: 32_000 };
const GLARE_DURATION = 3_500;
const MAP_STOLEN_DURATION = 6_000;
/* Per step, while she's cold with the player. */
const STEAL_CHANCE = 0.008;
const STEPS_BETWEEN_THEFTS = 40;

/* Every now and then, for a few seconds. */
function useGlare(hasPlan: boolean): boolean {
  const [isGlaring, setIsGlaring] = useState(false);
  useEffect(() => {
    if (!hasPlan) return;
    const { min, max } = GLARE_EVERY;
    const wait = isGlaring ? GLARE_DURATION : min + Math.random() * (max - min);
    const timer = window.setTimeout(() => setIsGlaring(!isGlaring), wait);
    return () => window.clearTimeout(timer);
  }, [hasPlan, isGlaring]);
  return hasPlan && isGlaring;
}

function useStolenMap(state: GameState, hasPlan: boolean): boolean {
  const [isStolen, setIsStolen] = useState(false);
  const lastTheft = useRef(-Infinity);
  const { turnCount } = state;
  const isCold = moodOf(state.iswAffection) === "cold";

  useEffect(() => {
    const isTooSoon = Math.abs(turnCount - lastTheft.current) < STEPS_BETWEEN_THEFTS;
    if (!hasPlan || !isCold || isTooSoon || Math.random() >= STEAL_CHANCE) return;
    lastTheft.current = turnCount;
    setIsStolen(true);
  }, [turnCount, hasPlan, isCold]);

  useEffect(() => {
    if (!isStolen) return;
    const timer = window.setTimeout(() => setIsStolen(false), MAP_STOLEN_DURATION);
    return () => window.clearTimeout(timer);
  }, [isStolen]);
  return isStolen && hasPlan;
}

interface MapCornerProps {
  state: GameState;
  /* The floor plan, or null if the player hasn't found it yet. */
  plan: ReactNode | null;
}

const MapCorner = ({ state, plan }: MapCornerProps) => {
  const hasPlan = plan !== null;
  const isGlaring = useGlare(hasPlan);
  const isStolen = useStolenMap(state, hasPlan);

  if (!hasPlan || isStolen) {
    return (
      <div className="flex shrink-0 flex-col items-center gap-1">
        <IswChanCam state={state} act={isStolen ? "stoleMap" : undefined} />
        <span className="text-[9px] text-muted-foreground">
          {isStolen ? "floor plan (stolen)" : "no map: find the floor plan"}
        </span>
      </div>
    );
  }
  return (
    <div className="flex shrink-0 items-start gap-2">
      <div className="flex flex-col items-center gap-1">
        {plan}
        <span className="text-[9px] text-muted-foreground">floor plan</span>
      </div>
      <IswChanCam state={state} act={isGlaring ? "glareAtMap" : undefined} />
    </div>
  );
};

export default MapCorner;
