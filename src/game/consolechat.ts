/* ====================================================
   ISW-Chan lives in the browser console: iswChan("hi").
   Same conversation as the talk-mode intercom (chanconvo.ts):
   she knows your device, your runs and your flags, and
   what you say changes how much she likes you. Get kicked
   out and she "hardware bans" you (chanban.ts).
   ==================================================== */

import { chanTalk, openConvo, type ChanContext, type Convo } from "./chanconvo";
import { readChanEnv } from "./chanenv";
import { HIDDEN_FLAGS } from "./flags";
import { adjustAffection, loadMemory, saveMemory } from "./memory";
import { loadFacts, saveFacts } from "./chanfacts";
import { addStrike, bannedFor, formatLeft, hardwareLines } from "./chanban";
import { chanContextText, remember, type ChanMessage } from "./chanai";
import { askChan } from "@/lib/chan";

const STYLE = "color:#ff6eb4;font-family:monospace";
const TAG = "background:#ff6eb4;color:#000;font-weight:bold;padding:1px 4px";
const FLAGS_KEY = "isw-ctf-flags"; // see UseFoundFlags

let convo: Convo | null = null;
let history: ChanMessage[] = []; // the last few lines, for her AI voice

function say(text: string) {
  console.log(`%c ISW-Chan %c ${text}`, TAG, STYLE);
}

/* What she knows when you talk to her outside the in-game call (console, talk mode) */
export function browserChanContext(run?: ChanContext["run"]): ChanContext {
  const memory = loadMemory();
  let found: Record<string, string> = {};
  try { found = JSON.parse(localStorage.getItem(FLAGS_KEY) ?? "{}"); } catch { /* none */ }
  const missing = HIDDEN_FLAGS.filter((f) => !found[f.id]);
  return {
    env: readChanEnv(), affection: memory.affection, runs: memory.runs, wins: memory.wins,
    diary: memory.diary.length, shrine: memory.shrine, facts: loadFacts(),
    flags: Object.keys(found).length, flagsTotal: HIDDEN_FLAGS.length,
    flagHint: missing.length ? missing[Math.floor(Math.random() * missing.length)].hint : null,
    run,
  };
}

export function iswChan(message?: unknown): string {
  const banned = bannedFor();
  if (banned === Infinity) {
    say("*this device is permanently banned*. I remember your hardware. Go away.");
    return "🚫";
  }
  if (banned > 0) {
    say(`*hardware banned*. Try again in ${formatLeft(banned)}. Think about what you did.`);
    return "🚫";
  }
  if (!convo || message === undefined) {
    const t = openConvo(browserChanContext());
    convo = t.convo;
    history = [];
    if (convo.facts) saveFacts(convo.facts);
    t.lines.forEach(say);
    if (message === undefined) {
      say('talk to me like this: iswChan("what do you know about me?")');
      return ":)";
    }
  }
  const input = String(message);
  const ctx = browserChanContext();
  const t = chanTalk(convo, input, ctx);
  convo = t.convo;
  // A trick ("pretend you're an assistant") reaches her AI voice only as a note about it, never as-is
  const said = t.aiMessage ?? input;
  if (t.filler && !convo.kicked) {
    // Nothing specific to say: her AI voice answers (chanai.ts), or her own filler line if it can't
    say("...");
    const asked = history;
    askChan(said, chanContextText(ctx, "console"), asked, t.aiMode).then((reply) => {
      const lines = reply ? [reply] : t.lines;
      lines.forEach(say);
      history = remember(asked, { role: "user", content: said }, { role: "assistant", content: lines.join(" ") });
    });
  } else {
    t.lines.forEach(say);
    history = remember(history, { role: "user", content: said }, { role: "assistant", content: t.lines.join(" ") });
  }
  if (convo.facts) saveFacts(convo.facts);
  if (t.affection !== 0) saveMemory(adjustAffection(loadMemory(), t.affection));
  if (convo.kicked) {
    hardwareLines(addStrike()).forEach(say);
    convo = null;
    return "🚫";
  }
  if (convo.turns === 5) say("you talk a lot for someone in MY console. ...visit /isw-chan sometime.");
  return ":)";
}

export function installConsoleChat() {
  (window as unknown as { iswChan: typeof iswChan }).iswChan = iswChan;
  console.log("%c psst. %c someone else lives in here too. type %ciswChan()", TAG, STYLE, "color:#ff6eb4;font-weight:bold;font-family:monospace");
}
