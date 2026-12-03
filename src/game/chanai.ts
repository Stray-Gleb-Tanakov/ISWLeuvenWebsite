/* ====================================================
   ISW-Chan's AI voice: when her built-in brain (chanconvo.ts)
   only has a filler line, the site asks the AI instead
   (/api/chan → n8n → Ollama). Her rules (kicks, affection,
   memory, quizzes) stay offline; the AI only fills the gaps.
   If it's slow or down she just says her filler line.
   Pure helpers here; the network call is src/lib/chan.ts.
   ==================================================== */

import type { ChanContext } from "./chanconvo";
import { ISW_CHAN_TAG } from "./iswchan";

export interface ChanMessage { role: "user" | "assistant"; content: string }

/* What the AI gets to know besides your message. Never flags or hints: she must not leak them. */
export function chanContextText(ctx: ChanContext, where: "console" | "intercom"): string {
  const a = ctx.affection;
  const mood = a >= 100 ? "edited (someone tampered with your memory, and you know it)"
    : a >= 60 ? "attached (you like them and hide it badly)"
    : a >= 20 ? "curious (they keep coming back. noted.)"
    : "cold (who even is this)";
  const name = ctx.facts?.name ? `"${ctx.facts.name}" (they told you their name)` : "unknown, they never told you their name";
  const run = ctx.run ? ` Right now they're on floor ${ctx.run.floor} as a ${ctx.run.className}, ${ctx.run.hp}/${ctx.run.maxHp} HP.` : "";
  return [
    `Right now: talking ${where === "console" ? "in the browser console" : "over the intercom inside the game"}.`,
    `Player: ${name}. ${ctx.runs} runs, ${ctx.wins} escapes, ${ctx.flags}/${ctx.flagsTotal} flags found.${run}`,
    `Your mood toward them: ${mood}, affection ${a}/100.`,
  ].join("\n");
}

/* Her lines for the conversation history: without the log tag */
export const untag = (line: string) => line.replace(`${ISW_CHAN_TAG} `, "");

/* Keep the history short: the model only needs the last few turns */
export function remember(history: ChanMessage[] | undefined, ...turns: ChanMessage[]): ChanMessage[] {
  return [...(history ?? []), ...turns.filter((t) => t.content.trim())].slice(-6);
}

/* Shown while she "types"; replaced by her reply (talk.ts) */
export const CHAN_TYPING = `${ISW_CHAN_TAG} ...`;
