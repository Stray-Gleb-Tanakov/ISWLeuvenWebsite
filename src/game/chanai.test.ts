/* ISW-Chan's AI voice over the intercom: filler lines become a typing line the AI fills in */
// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { CRISIS_LINES, CRISIS_PATTERNS } from "./chanconvo";
import { createInitialState, gameReducer } from "./engine";
import { CHAN_TYPING, chanContextText } from "./chanai";
import { browserChanContext } from "./consolechat";
import { HIDDEN_FLAGS } from "./flags";
import type { GameState } from "./types";

beforeEach(() => {
  localStorage.clear();
  document.cookie = "isw_chan_ban=; path=/; max-age=0";
});

function intercom(): GameState {
  const s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Social Engineer" });
  return { ...s, talk: { ...s.talk!, npc: "isw" } };
}

/* Something her built-in brain has no answer for */
function askFiller(s: GameState): GameState {
  for (const text of ["qwfp zxcvb plokm", "the purple toaster hums at noon", "flibbertigibbet wobble"]) {
    const next = gameReducer(s, { type: "TALK_INPUT", text });
    if (next.chanAsk) return next;
  }
  throw new Error("no filler input found");
}

describe("ISW-Chan's AI voice", () => {
  it("types while waiting, then her AI reply takes the typing line's place", () => {
    const s = askFiller(intercom());
    expect(s.log[s.log.length - 1]).toBe(CHAN_TYPING);
    expect(s.chanAsk!.fallback.length).toBeGreaterThan(0);

    const done = gameReducer(s, { type: "CHAN_AI_REPLY", id: s.chanAsk!.id, text: "noted. weird thing to say, runner." });
    expect(done.log).not.toContain(CHAN_TYPING);
    expect(done.log[done.log.length - 1]).toBe("[ISW-Chan] noted. weird thing to say, runner.");
    expect(done.chanAsk).toBeNull();
    expect(done.talk!.chanHistory!.at(-1)).toEqual({ role: "assistant", content: "noted. weird thing to say, runner." });
  });

  it("no answer from the AI: she says her own filler line instead", () => {
    const s = askFiller(intercom());
    const done = gameReducer(s, { type: "CHAN_AI_REPLY", id: s.chanAsk!.id, text: null });
    expect(done.log.slice(-s.chanAsk!.fallback.length)).toEqual(s.chanAsk!.fallback);
    expect(done.log).not.toContain(CHAN_TYPING);
  });

  it("ignores a late answer to an older question", () => {
    const s = askFiller(intercom());
    const stale = gameReducer(s, { type: "CHAN_AI_REPLY", id: s.chanAsk!.id + 7, text: "too late" });
    expect(stale).toBe(s);
  });

  it("talking over her settles the pending question with her filler line", () => {
    const s = askFiller(intercom());
    const next = gameReducer(s, { type: "TALK_INPUT", text: "hello?" });
    expect(next.log.filter((l) => l === CHAN_TYPING).length).toBeLessThanOrEqual(1);
    expect(next.log.join("\n")).toContain(s.chanAsk!.fallback[0]);
  });

  it("food-api's /api/chan knows the same crisis messages and gives the same helplines", () => {
    const api = readFileSync("food-api/src/chan.ts", "utf8");
    for (const p of CRISIS_PATTERNS) expect(api, p).toContain(`"${p}"`);
    for (const line of CRISIS_LINES) expect(api, line).toContain(JSON.stringify(line));
  });

  it("the AI never gets flags or flag hints", () => {
    const text = chanContextText(browserChanContext(), "intercom");
    for (const f of HIDDEN_FLAGS) expect(text).not.toContain(f.hint);
    expect(text).not.toMatch(/ISW\{/);
    expect(text).toMatch(/Your mood toward them: cold/);
  });
});
