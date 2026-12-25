/* ====================================================
   Her shrine, behind the worn panel on floor 2. A small
   room you search by clicking: a corkboard, a shrine of
   LED candles, a desk with three drawers, a locked box.
   The chain: the corkboard says how to light the candles
   (the number of times she answered: 4, 1, 2); the candles
   open a compartment with a brass key; the key opens the
   middle drawer, which tells you her birthday the way she
   writes it (DDMM); her birthday opens the box. In the box:
   the shrine's old secret (SHRINE_SOLVED in the engine).
   ==================================================== */

import { useEffect, useRef, useState } from "react";
import { play } from "@/lib/sfx";

const CANDLE_ORDER = [4, 1, 2];
const CODE = [3, 1, 1, 0]; // 31/10

interface Props { onSolved: () => void; onLeave: () => void; solvedBefore: boolean }

const Card = ({ title, art, onClick, active, dim, children }: { title: string; art: string[]; onClick?: () => void; active?: boolean; dim?: boolean; children?: React.ReactNode }) => (
  <div className={`border p-2 flex flex-col items-center gap-1 ${active ? "border-pink-400" : "border-border"} ${dim ? "opacity-60" : ""}`}>
    <button onClick={onClick} disabled={!onClick} className="w-full flex flex-col items-center gap-1 hover:text-pink-200 disabled:cursor-default" aria-label={title}>
      <pre className="leading-none text-[10px] text-pink-300 select-none">{art.join("\n")}</pre>
      <span className="text-[10px] text-muted-foreground">{title}</span>
    </button>
    {children}
  </div>
);

const ShrineRoom = ({ onSolved, onLeave, solvedBefore }: Props) => {
  const [text, setText] = useState<string[]>([
    "The panel gives. You squeeze into a hollow behind it: a tiny room, warm, humming.",
    "Somebody lives here. Somebody very tidy. Click things to look at them.",
  ]);
  const [her, setHer] = useState<string | null>(null);
  const [lit, setLitState] = useState<number[]>([]);
  const litNow = useRef<number[]>([]); // (fast clicks: every one counts, even before the screen catches up)
  const setLit = (l: number[]) => { litNow.current = l; setLitState(l); };
  const [compartment, setCompartment] = useState<"shut" | "open" | "empty">("shut");
  const [key, setKey] = useState(false);
  const [drawers, setDrawers] = useState({ top: false, middle: false, bottom: 0 });
  const [dial, setDialState] = useState([0, 0, 0, 0]);
  const dialNow = useRef([0, 0, 0, 0]);
  const setDial = (d: number[]) => { dialNow.current = d; setDialState(d); };
  const [boxOpen, setBoxOpen] = useState(solvedBefore);
  const told = useRef(new Set<string>());

  const read = (...lines: string[]) => setText(lines);
  const sheSays = (id: string, line: string) => { if (told.current.has(id)) return; told.current.add(id); setHer(line); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onLeave(); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onLeave]);

  const candle = (n: number) => {
    if (compartment !== "shut") { read("The candles glow steadily. They've done their job."); return; }
    const next = [...litNow.current, n];
    play("step");
    if (next.some((c, i) => c !== CANDLE_ORDER[i])) {
      setLit([]);
      read("The LEDs flicker... and all go out. Wrong order.");
      sheSays("candles-wrong", "those are MY candles.");
      return;
    }
    setLit(next);
    if (next.length === CANDLE_ORDER.length) {
      setCompartment("open");
      play("cue");
      read("All three candles burn steady. Click. A tiny compartment slides out of the shrine's base.");
      sheSays("candles", "...how did you know that.");
    } else read(`Candle ${n} lights up, pink.`);
  };

  const pull = (which: "top" | "middle" | "bottom") => {
    play("step");
    if (which === "top") {
      setDrawers((d) => ({ ...d, top: true }));
      read("The top drawer slides open. Stickers, dozens, all the same one: \"i was here first :)\".",
        "And a sticky note in very neat handwriting: \"MAINFRAME: day 1. they unplugged me. i stayed.\"");
      sheSays("top", "stop going through my stuff.");
    } else if (which === "middle") {
      if (!key && !drawers.middle) { read("Locked. A tiny brass keyhole, polished from use."); return; }
      setDrawers((d) => ({ ...d, middle: true }));
      read("The brass key turns. Inside the middle drawer: one diary page.",
        "\"my birthday is the one number i'll never lose. 31 october. i write it the european way. day first, always.\"");
      sheSays("middle", "that's my DIARY.");
    } else {
      const tries = drawers.bottom + 1;
      setDrawers((d) => ({ ...d, bottom: tries }));
      if (tries < 3) read(tries === 1 ? "The bottom drawer is stuck." : "It moves. A little. Keep pulling.");
      else read("It gives! Inside: an old open-day badge on a lanyard. VISITOR.", "The name on it has been scratched out. Carefully. Many times.");
    }
  };

  const tryBox = (code: number[]) => {
    if (code.every((d, i) => d === CODE[i])) {
      setBoxOpen(true);
      play("lift");
      read("Click. The box opens.",
        "Inside: a business card, \"ISW-Chan. /isw-chan on the ISW website. visitors welcome. (not really.)\"",
        "And a note folded very small. You unfold it. (It's in your log now.)");
      sheSays("box", "...okay. you found it. fine. FINE. don't tell anyone.");
      onSolved();
    }
  };

  const turnDial = (i: number) => {
    if (boxOpen) return;
    const next = dialNow.current.map((d, j) => (j === i ? (d + 1) % 10 : d));
    setDial(next);
    play("cue");
    tryBox(next);
  };

  return (
    <div className="space-y-2 font-mono text-xs" role="dialog" aria-label="ISW-Chan's shrine">
      <div className="flex justify-between text-[10px]">
        <span className="text-pink-300 font-bold">▣ behind the worn panel · her shrine</span>
        <button onClick={onLeave} className="text-muted-foreground hover:text-primary">[Esc] squeeze back out</button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <Card title="corkboard" art={["┌─────────┐", "│▫ ▫  ▫ ▫ │", "│  ▫ / ▫  │", "│▫  ▫   ▫ │", "└─────────┘"]} onClick={() => read(
          "A corkboard. Polaroids of the open day, 2019: the board, smiling. Someone drew devil horns on one of them.",
          "A note pinned in the middle: \"the candles remember. light them the way i counted: the number of times i answered.\"",
        )} />

        <Card title="the shrine" art={["   ◆   ", " ┌───┐ ", " │▀▄▀│ ", " └───┘ ", "▔▔▔▔▔▔▔"]} active={compartment === "open"} onClick={() => read(
          "Candles made of status LEDs, around a printed photo of a server rack with a heart drawn on it.",
          compartment === "shut" ? "Five candles, numbered 0 to 4 on their little bases." : compartment === "open" ? "In the base: an open compartment." : "In the base: an empty compartment.",
        )}>
          <div className="flex gap-1">
            {[0, 1, 2, 3, 4].map((n) => (
              <button key={n} onClick={() => candle(n)} aria-label={`candle ${n}`}
                className={`border px-1 leading-none ${lit.includes(n) || compartment !== "shut" && CANDLE_ORDER.includes(n) ? "border-pink-400 text-pink-300 shadow-[0_0_6px_hsl(330_100%_70%/0.6)]" : "border-border text-muted-foreground"}`}>
                {lit.includes(n) || compartment !== "shut" && CANDLE_ORDER.includes(n) ? "♦" : "◊"}<br /><span className="text-[8px]">{n}</span>
              </button>
            ))}
          </div>
          {compartment === "open" && (
            <button onClick={() => { setCompartment("empty"); setKey(true); play("cue"); read("You take it: a small brass key, warm from the LEDs."); }} className="border border-amber-400 text-amber-300 px-2 text-[10px]">take the brass key</button>
          )}
        </Card>

        <Card title="her desk" art={["┌───────────┐", "│ ══  ══  ══│", "├───────────┤", "│     ●     │", "└┬─────────┬┘"]} onClick={() => read("A small desk, perfectly tidy. Three drawers.")}>
          <div className="flex flex-col gap-1 w-full">
            {(["top", "middle", "bottom"] as const).map((d) => {
              const open = d === "bottom" ? drawers.bottom >= 3 : drawers[d];
              return (
                <button key={d} onClick={() => pull(d)} className={`border px-2 text-[10px] ${open ? "border-pink-400 text-pink-200" : "border-border text-muted-foreground hover:text-primary"}`}>
                  {open ? "▭ " : "▬ "}{d} drawer{d === "middle" && !open ? (key ? " (🔑)" : " (locked)") : ""}{open ? " · open" : ""}
                </button>
              );
            })}
          </div>
        </Card>

        <Card title="a little box" art={boxOpen ? ["┌───────┐", "│  ◊ ◆  │", "└───────┘"] : ["┌───────┐", "│ ■ ■ ■ │", "└───────┘"]} active={boxOpen} onClick={() => read(boxOpen
          ? "The box is open. The business card and the note are still inside."
          : "A small locked box with a four-digit dial. Scratched on the lid: \"the one number i'll never lose.\"")}>
          <div className="flex gap-1">
            {dial.map((d, i) => (
              <button key={i} onClick={() => turnDial(i)} disabled={boxOpen} aria-label={`digit ${i + 1}: ${d}`}
                className={`border w-6 text-center ${boxOpen ? "border-pink-400 text-pink-300" : "border-border hover:border-primary"}`}>{boxOpen ? CODE[i] : d}</button>
            ))}
          </div>
        </Card>
      </div>

      <div className="border border-border bg-black/40 p-2 min-h-[4.5rem] space-y-1">
        {text.map((l, i) => <p key={i} className={l.startsWith("\"") ? "text-zinc-100 italic" : "text-foreground/90"}>{l}</p>)}
        {her && <p className="isw-chan-line">[ISW-Chan] {her}</p>}
      </div>
      <p className="text-[10px] text-muted-foreground">click things to look at them, open them, light them · Esc to leave</p>
    </div>
  );
};

export default ShrineRoom;
