/* ====================================================
   The clicked terminals (terminals.ts): overheating rack,
   memory sequence, spot the bug, patch panel. Each one
   submits its answer like a typed one would (PUZZLE_SET,
   then PUZZLE_SUBMIT), so the engine checks it the same way.
   ==================================================== */

import { useEffect, useState } from "react";
import type { GameState, Puzzle } from "@/game/types";
import type { LogicData, MemoryData, BugData, WiresData, TerminalKind } from "@/game/terminals";
import { KIND_NAME } from "@/game/terminals";
import { play } from "@/lib/sfx";

interface Props { state: GameState; dispatch: React.Dispatch<any> }

const LED: Record<string, string> = { green: "text-green-400", amber: "text-amber-300", red: "text-red-400" };
const WIRE: Record<string, string> = { red: "text-red-400 border-red-500", blue: "text-sky-400 border-sky-500", green: "text-green-400 border-green-500", yellow: "text-yellow-300 border-yellow-400" };

const TerminalPanel = ({ state, dispatch }: Props) => {
  const puzzle = state.currentPuzzle as Puzzle;
  const kind = puzzle.type as TerminalKind;
  const [tries, setTries] = useState(0); // a wrong answer: start over (and for memory: watch again)
  const submit = (answer: string) => {
    dispatch({ type: "PUZZLE_SET", value: answer });
    dispatch({ type: "PUZZLE_SUBMIT" });
    if (answer !== puzzle.plainText) setTries((t) => t + 1);
  };

  return (
    <div className="border border-cyan-400/60 bg-black/40 p-3 font-mono text-xs space-y-2" role="dialog" aria-label={KIND_NAME[kind]}>
      <div className="flex justify-between">
        <span className="text-cyan-300 font-bold">▣ {KIND_NAME[kind]}</span>
        <button onClick={() => dispatch({ type: "PUZZLE_QUIT" })} className="text-muted-foreground hover:text-primary">[Esc] walk away</button>
      </div>
      <p className="text-foreground/90">{puzzle.hint}</p>
      {kind === "logic" && <Logic data={puzzle.data as LogicData} onPick={submit} />}
      {kind === "memory" && <Memory key={tries} data={puzzle.data as MemoryData} onDone={submit} />}
      {kind === "bug" && <Bug data={puzzle.data as BugData} onPick={submit} />}
      {kind === "wires" && <Wires key={tries} data={puzzle.data as WiresData} onDone={submit} />}
      {tries > 0 && <p className="text-red-300">Wrong. {kind === "memory" ? "Watch again." : "Try again."}</p>}
    </div>
  );
};

/* the overheating rack */
const Logic = ({ data, onPick }: { data: LogicData; onPick: (a: string) => void }) => (
  <div className="space-y-2">
    <p className="text-amber-200">The overheating rack: {data.clues.join(" · ")}.</p>
    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
      {data.racks.map((r) => (
        <button key={r.label} onClick={() => onPick(r.label)} className="border border-border hover:border-cyan-400 p-1 text-left space-y-0.5" aria-label={`rack ${r.label}`}>
          <div className="text-cyan-200 font-bold">{r.label}</div>
          <div>fan: {r.fan === "on" ? "spinning" : "off"}</div>
          <div>LED: <span className={LED[r.led]}>● {r.led}</span></div>
          <div>{r.hum}</div>
        </button>
      ))}
    </div>
  </div>
);

/* the blinking sequence: shown one at a time (calmly: under one and a half a second), then your turn */
const Memory = ({ data, onDone }: { data: MemoryData; onDone: (a: string) => void }) => {
  const [step, setStep] = useState(0);         // which symbol is showing (seq.length = your turn)
  const [on, setOn] = useState(true);
  const [input, setInput] = useState<number[]>([]);
  const yourTurn = step >= data.seq.length;
  useEffect(() => {
    if (yourTurn) return;
    const t = window.setTimeout(() => { if (on) setOn(false); else { setOn(true); setStep((s) => s + 1); } }, on ? 550 : 200);
    return () => window.clearTimeout(t);
  }, [step, on, yourTurn]);
  const press = (i: number) => {
    if (!yourTurn) return;
    play("cue");
    const next = [...input, i];
    setInput(next);
    if (next.length === data.seq.length) onDone(next.join(""));
  };
  return (
    <div className="space-y-2">
      <div className="h-12 flex items-center justify-center text-4xl text-cyan-300" aria-live="polite">
        {yourTurn ? <span className="text-sm text-muted-foreground">your turn: {input.map((i) => data.symbols[i]).join(" ") || "..."}</span> : on ? data.seq[step] : ""}
      </div>
      <div className="flex justify-center gap-2">
        {data.symbols.map((s, i) => (
          <button key={s} onClick={() => press(i)} disabled={!yourTurn} className="border border-border hover:border-cyan-400 w-10 h-10 text-xl disabled:opacity-40" aria-label={`symbol ${s}`}>{s}</button>
        ))}
      </div>
    </div>
  );
};

/* spot the bug */
const Bug = ({ data, onPick }: { data: BugData; onPick: (a: string) => void }) => (
  <div className="border border-border bg-black/60 p-2 [font-variant-ligatures:none]"> {/* (so <= stays <=: it might be the bug) */}
    <p className="text-muted-foreground text-[10px] mb-1">{data.lang}</p>
    {data.lines.map((l, i) => (
      <button key={i} onClick={() => onPick(String(i + 1))} className="block w-full text-left hover:bg-cyan-500/10 px-1 whitespace-pre" aria-label={`line ${i + 1}`}>
        <span className="text-muted-foreground mr-2">{String(i + 1).padStart(2)}</span>{l || " "}
      </button>
    ))}
  </div>
);

/* the patch panel: click a wire, then the socket the manual says */
const Wires = ({ data, onDone }: { data: WiresData; onDone: (a: string) => void }) => {
  const [held, setHeld] = useState<number | null>(null);
  const [plugged, setPlugged] = useState<(number | null)[]>(data.wires.map(() => null));
  const plug = (socket: number) => {
    if (held === null) return;
    const next = plugged.map((s, i) => (i === held ? socket : s === socket ? null : s));
    setPlugged(next);
    setHeld(null);
    play("cue");
    if (next.every((s) => s !== null)) onDone(next.join(""));
  };
  return (
    <div className="grid grid-cols-3 gap-3 items-start">
      <div className="space-y-1">
        <p className="text-muted-foreground">wires</p>
        {data.wires.map((c, i) => (
          <button key={c} onClick={() => setHeld(i)} className={`block w-full border px-2 py-1 text-left ${WIRE[c]} ${held === i ? "bg-white/10" : ""}`} aria-label={`${c} wire`}>
            ━━ {c}{plugged[i] !== null ? ` → ${data.sockets[plugged[i]!]}` : ""}
          </button>
        ))}
      </div>
      <div className="border border-amber-400/50 p-2 text-amber-100 space-y-0.5">
        <p className="text-amber-300">MANUAL</p>
        {Object.entries(data.manual).map(([c, m]) => <p key={c}><span className={WIRE[c].split(" ")[0]}>{c}</span> → {m}</p>)}
      </div>
      <div className="space-y-1">
        <p className="text-muted-foreground">sockets</p>
        {data.sockets.map((m, i) => (
          <button key={m} onClick={() => plug(i)} className="block w-full border border-border hover:border-cyan-400 px-2 py-1" aria-label={`socket ${m}`}>( {m} )</button>
        ))}
      </div>
    </div>
  );
};

export default TerminalPanel;
