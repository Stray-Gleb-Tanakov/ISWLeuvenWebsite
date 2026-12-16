/* Going down a floor plays a few seconds of ladder / lift / stairs and then the floor's name
   (descent.ts draws the frames). Used by both the regular map and the talk run's view. */

import { useEffect, useRef, useState } from "react";
import { DESCENT_MS, TITLE_AT } from "@/game/descent";

export interface Descent { from: number; to: number; t: number }

export function useDescent(floor: number): { descent: Descent | null; skip: () => void } {
  const last = useRef(floor);
  const [trip, setTrip] = useState<{ from: number; to: number; at: number } | null>(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    const from = last.current;
    last.current = floor;
    if (floor <= from) return; // a new run starts back at floor 0: nothing to play
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const at = Date.now() - (reduced ? TITLE_AT : 0); // reduced motion: just the floor's name
    setTrip({ from, to: floor, at });
    setNow(Date.now());
    const tick = window.setInterval(() => setNow(Date.now()), 60);
    const stop = window.setTimeout(() => { window.clearInterval(tick); setTrip(null); }, at + DESCENT_MS - Date.now());
    return () => { window.clearInterval(tick); window.clearTimeout(stop); };
  }, [floor]);

  const t = trip ? now - trip.at : 0;
  return { descent: trip && t < DESCENT_MS ? { from: trip.from, to: trip.to, t } : null, skip: () => setTrip(null) };
}
