/* ====================================================
   Save and continue (regular game). The run is saved in
   this browser while you explore (not mid-fight: a fight
   can't be paused halfway through a QTE), and the class
   screen offers to continue it.
   - Close the tab in the middle of a fight, and the fight
     still happened: you come back a quarter of your HP down.
   - It keeps the run's leaderboard key, so a continued run
     can still be submitted (the server knows when it began).
   - Dying, winning or starting over clears it.
   ==================================================== */

import type { GameState } from "@/game/types";

const SAVE_KEY = "mainframe_save";
const SAVE_VERSION = 1;
export const INTERRUPT_HP = 0.25;

export interface SavedRun { v: number; savedAt: number; state: GameState; token: string | null; interrupted: boolean }

const read = (): SavedRun | null => {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as SavedRun;
    if (s?.v !== SAVE_VERSION || !s.state?.player || !Array.isArray(s.state.maps) || s.state.talk) return null;
    return s;
  } catch {
    return null;
  }
};
const write = (s: SavedRun) => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* storage full or blocked: no save */ } };

export const loadRun = read;
export function clearRun() { try { localStorage.removeItem(SAVE_KEY); } catch { /* nothing to clear */ } }

const SAVE_MODES = new Set(["EXPLORE", "INVENTORY", "SHOP", "DIALOGUE"]);
const FIGHT_MODES = new Set(["COMBAT", "QTE", "LOCKDOWN"]);
const OVER_MODES = new Set(["GAME_OVER", "WIN", "ENDING", "CLASS_SELECT"]);

/* call after every change: saves calm moments, marks fights, clears finished runs */
export function autosave(state: GameState, token: string | null) {
  if (state.talk || !state.player) return;
  if (OVER_MODES.has(state.mode)) { clearRun(); return; }
  if (SAVE_MODES.has(state.mode)) { write({ v: SAVE_VERSION, savedAt: Date.now(), state, token, interrupted: false }); return; }
  if (FIGHT_MODES.has(state.mode)) {
    const s = read();
    if (s && !s.interrupted) write({ ...s, interrupted: true });
  }
}

/* the state to carry on from (a fight you walked out of still costs you) */
export function resume(saved: SavedRun): GameState {
  const st = { ...saved.state, mode: "EXPLORE" as const, currentEnemy: null, qte: null };
  if (!saved.interrupted) return { ...st, log: [...st.log, "", ">> Run restored. Where were we. <<", ""].slice(-60) };
  const p = st.player!;
  const hp = Math.max(1, p.stats.hp - Math.ceil(p.stats.maxHp * INTERRUPT_HP));
  return {
    ...st, player: { ...p, stats: { ...p.stats, hp } },
    log: [...st.log, "", ">> Run restored. You walked out in the middle of a fight. <<", `It didn't stop because you left. -${p.stats.hp - hp} HP`, "[ISW-Chan] you can't just close the tab on me.", ""].slice(-60),
  };
}
