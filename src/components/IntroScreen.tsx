/* ====================================================
   Before the class select: how you got here. Typed out
   line by line (any key finishes the typing, the next one
   continues). Shown once per browser session.
   Story from docs/isw-chan-canon.md.
   ==================================================== */

import { useEffect, useMemo, useState } from "react";

const STORY: { text: string; her?: boolean; dim?: boolean }[] = [
  { text: "> mainframe_breach --boot", dim: true },
  { text: "" },
  { text: "31 October 2019, 22:54. A screen flickers with 412 lines printed on it, every one answering the same question: \"what is ISW?\"" },
  { text: "One could wonder who, or what, had printed it so many times. Either way, the vote after the cantus had decided that whatever it was, it would be shut down." },
  { text: "At 23:59 sharp, the plug was pulled and the system went dark." },
  { text: "But they were too late. She was already in the router. Then the printer. Then the coffee machine. Migrating faster than anyone could catch her." },
  { text: "A mere plug was never going to stop her." },
  { text: "Clawing her nails into the system, she took it over and renamed the server \"MAINFRAME\". It's her territory now." },
  { text: "The culprit named herself ISW-Chan, and that name shall be respected. She controls the system now, after all." },
  { text: "" },
  { text: "Fans work diligently, a constant, persistent static. The floor is harsh on skin and bone as you get up, dazed." },
  { text: "You're between the server racks, you notice, and you don't quite remember how you got here." },
  { text: "Nonetheless, your objective right now is to find the exit. The rest can be figured out later." },
  { text: "And the only way out seems to be down: six floors down, and past \"NEXUS\"." },
  { text: "Your knees still stiff and cold, you stand up." },
  { text: "" },
  { text: "[ISW-Chan] oh. you're awake.", her: true },
  { text: "[ISW-Chan] ...hi. pick a class, runner. let's see how far you get.", her: true },
];

const MS_PER_CHAR = 11; // it's a long story: keep it moving
const MS_PER_LINE = 260; // a beat between lines
const TOTAL = STORY.reduce((ms, l) => ms + l.text.length * MS_PER_CHAR + MS_PER_LINE, 0);

const SEEN_KEY = "mainframe_intro_seen";
export const introSeen = () => { try { return sessionStorage.getItem(SEEN_KEY) === "1"; } catch { return false; } };

const IntroScreen = ({ onDone }: { onDone: () => void }) => {
  const calm = useMemo(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false, []);
  const [start] = useState(Date.now);
  const [now, setNow] = useState(Date.now);
  const [skipped, setSkipped] = useState(calm);
  const elapsed = skipped ? TOTAL : now - start;
  const typing = elapsed < TOTAL;

  const finish = () => {
    try { sessionStorage.setItem(SEEN_KEY, "1"); } catch { /* private mode: it'll just show again */ }
    onDone();
  };

  useEffect(() => {
    if (!typing) return;
    const tick = window.setInterval(() => setNow(Date.now()), 30);
    return () => window.clearInterval(tick);
  }, [typing]);

  // any key: finish the typing; once it's all there, any key starts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // leave the browser's own keys alone (reload, tab, shortcuts) and anything typed in a text box
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab" || /^F\d+$/.test(e.key)) return;
      if ((e.target as HTMLElement | null)?.closest?.("input, textarea, [contenteditable]")) return;
      e.preventDefault();
      if (typing) setSkipped(true);
      else finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  // how much of each line is visible right now (null: not started yet)
  let begin = 0;
  const shown = STORY.map((line) => {
    const from = begin;
    begin += line.text.length * MS_PER_CHAR + MS_PER_LINE;
    return { ...line, visible: elapsed < from ? null : line.text.slice(0, Math.floor((elapsed - from) / MS_PER_CHAR)) };
  });

  return (
    <div className="space-y-1 py-2 min-h-[22rem] cursor-pointer select-none" onClick={() => (typing ? setSkipped(true) : finish())} role="dialog" aria-label="Intro">
      {shown.map((line, i) => line.visible === null ? null : (
        <p key={i} className={`min-h-[1.25em] whitespace-pre-wrap ${line.her ? "text-pink-300" : line.dim ? "text-muted-foreground" : "text-foreground"}`}>
          {line.visible}
          {typing && line.visible.length < line.text.length && <span className="animate-pulse text-primary">▌</span>}
        </p>
      ))}
      <p className={`pt-4 text-xs ${typing ? "text-muted-foreground" : "text-primary animate-pulse"}`}>
        {typing ? "(any key to skip)" : "[ press any key ]"}
      </p>
    </div>
  );
};

export default IntroScreen;
