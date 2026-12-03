/* Client for ISW-Chan's AI voice (food-api: /api/chan → n8n → Ollama) */

import type { ChanMessage } from "@/game/chanai";

// The model needs up to ~20 s when warm; food-api gives up after 30 s (80 s for a coding question,
// which is a longer reply). A little extra for the network.
const TIMEOUT_MS = 35_000;
const CODE_TIMEOUT_MS = 85_000;

/* Her reply, or null if the AI is slow, down or refuses: then she says her own filler line */
export async function askChan(message: string, context: string, history: ChanMessage[], mode?: "code"): Promise<string | null> {
  // TEMPORARILY OFF: her AI voice is paused, she only uses her built-in lines. Set back to true to turn it on
  // (food-api has the same switch in food-api/src/chan.ts).
  const AI_ENABLED = false;
  if (!AI_ENABLED) return null;
  try {
    const res = await fetch("/api/chan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, context, history, ...(mode ? { mode } : {}) }),
      signal: AbortSignal.timeout(mode === "code" ? CODE_TIMEOUT_MS : TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    return typeof data?.reply === "string" && data.reply.trim() ? data.reply.trim() : null;
  } catch {
    return null;
  }
}
