import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { closeTerminal, runCommand } from "@/game/purge/commands";
import { dealText } from "@/game/purge/deals";
import type { Game } from "@/game/purge/types";

const VISIBLE_LINES = 11;
const WELCOME = ["ISW basement terminal. type help. they can hear you type."];

/* The screen of a terminal in the game. The game goes on behind it. */
const TerminalConsole = ({ game }: { game: Game }) => {
  const [lines, setLines] = useState(() => {
    return game.deal ? [...WELCOME, dealText(game.deal)] : WELCOME;
  });
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => inputRef.current?.focus(), []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const answer = runCommand(game, text);
    setLines((previous) => [...previous, `$ ${text}`, ...answer]);
    setText("");
  };

  /* Escape is taken: it gives the mouse back to the browser, which pauses the game. */
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Tab") return;
    event.preventDefault();
    closeTerminal(game);
  };

  return (
    <form
      onSubmit={submit}
      onClick={() => inputRef.current?.focus()}
      className="absolute left-1/2 top-[20%] w-[56%] -translate-x-1/2 border-2 border-green-500 bg-black/80 p-3 text-[clamp(10px,1.3vw,17px)] text-green-400"
    >
      <div className="whitespace-pre-wrap" aria-live="polite">
        {lines.slice(-VISIBLE_LINES).map((line, index) => (
          <p key={index} className={line.startsWith("[ISW-Chan]") ? "text-pink-300" : ""}>
            {line}
          </p>
        ))}
      </div>
      <label className="mt-1 flex gap-2">
        <span>$</span>
        <input
          ref={inputRef}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          maxLength={40}
          spellCheck={false}
          autoComplete="off"
          aria-label="Command"
          className="w-full bg-transparent text-green-300 outline-none"
        />
      </label>
      <p className="mt-1 text-[0.75em] text-green-700">[enter] run · [tab] step away</p>
    </form>
  );
};

export default TerminalConsole;
