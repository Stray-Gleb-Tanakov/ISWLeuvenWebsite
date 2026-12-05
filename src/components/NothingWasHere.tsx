import { memo, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import IswChanPortrait from "@/components/IswChanPortrait";

/* Where the food & drinks menu used to be. There was never a menu. ISW-Chan types it out, then sees you out. */

const SAY = "[ISW-Chan] ";
const LINES = [
  { text: SAY + "Something was here?", className: "text-pink-400" },
  { text: SAY + "No it wasn't.", className: "text-pink-400" },
  { text: SAY + "You're crazy.", className: "text-pink-400" },
  { text: SAY + "Go touch some grass, you were staring at your screen for too long.", className: "text-pink-400" },
  { text: "ISW-Chan will disconnect you in 3... 2... 1...", className: "pt-2 text-red-400 text-glow font-bold", countdown: true },
];
const TOTAL = LINES.reduce((n, l) => n + l.text.length, 0);

const TYPE_MS = 35;     // per letter
const LINE_MS = 700;    // pause after a line
const COUNT_MS = 1000;  // pause after each "3..." "2..." "1..."
const TALK_MS = 400;    // mouth open/close while she types

// How long to wait after typing letter number `pos` (0-based, across all lines), and whether she's still talking then
function pauseAfter(pos: number): { ms: number; talking: boolean } {
  for (const line of LINES) {
    if (pos >= line.text.length) { pos -= line.text.length; continue; }
    if (line.countdown && /\d\.\.\.$/.test(line.text.slice(0, pos + 1))) return { ms: COUNT_MS, talking: false };
    if (pos === line.text.length - 1) return { ms: LINE_MS, talking: false };
    if (!line.countdown && pos < SAY.length - 1) return { ms: 0, talking: true }; // "[ISW-Chan] " is there at once
    return { ms: TYPE_MS, talking: true };
  }
  return { ms: LINE_MS, talking: false };
}

// Only re-renders when talking starts/stops or the mouth moves, not on every typed letter
const TalkingPortrait = memo(({ talking, angry }: { talking: boolean; angry: boolean }) => {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!talking) return setOpen(false);
    setOpen(true);
    const t = setInterval(() => setOpen((o) => !o), TALK_MS);
    return () => clearInterval(t);
  }, [talking]);
  return (
    <IswChanPortrait
      eyes={angry ? "angry" : "open"}
      mouth={angry ? (open ? "o" : "frown") : open ? "neutral" : "flat"} // "neutral" is her drawn mouth, open
      className="text-pink-300 text-[5px] sm:text-[7px]"
      label="ISW-Chan, unimpressed"
    />
  );
});

const NothingWasHere = () => {
  const navigate = useNavigate();
  const [typed, setTyped] = useState(0); // letters on screen, across all lines
  const [talking, setTalking] = useState(true);

  useEffect(() => {
    if (typed >= TOTAL) {
      const t = setTimeout(() => navigate("/", { replace: true }), 0);
      return () => clearTimeout(t);
    }
    const { ms, talking: still } = typed === 0 ? { ms: 300, talking: true } : pauseAfter(typed - 1);
    setTalking(still);
    const t = setTimeout(() => setTyped((n) => n + 1), ms);
    return () => clearTimeout(t);
  }, [typed, navigate]);

  // Every line is there from the start, the untyped rest invisible: the text never moves her or itself around
  let left = typed;
  const angry = typed > TOTAL - LINES[LINES.length - 1].text.length;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 px-4">
      <div className="max-w-xl text-center font-mono">
        <div className="mb-4 flex justify-center">
          <TalkingPortrait talking={talking && typed < TOTAL} angry={angry} />
        </div>
        <div className="space-y-2 text-sm sm:text-base" aria-hidden="true">
          {LINES.map((line) => {
            const shown = Math.max(0, Math.min(line.text.length, left));
            left -= line.text.length;
            return (
              <p key={line.text} className={line.className}>
                {line.text.slice(0, shown)}
                <span className="invisible">{line.text.slice(shown)}</span>
              </p>
            );
          })}
        </div>
        {/* Screen readers get each line once, whole, instead of letter by letter */}
        <p className="sr-only" aria-live="polite">
          {LINES.filter((_, i) => LINES.slice(0, i + 1).reduce((n, l) => n + l.text.length, 0) <= typed).map((l) => l.text).join(" ")}
        </p>
      </div>
    </div>
  );
};

export default NothingWasHere;
