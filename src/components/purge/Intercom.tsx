import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { closeIntercom, LONGEST_NUMBER, ringFlat } from "@/game/purge/intercom";
import type { Game } from "@/game/purge/types";

/* The intercom next to a front door, up close. The game goes on behind it. */
const Intercom = ({ game }: { game: Game }) => {
  const [number, setNumber] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const isRinging = game.panelki?.intercom?.call != null;

  useEffect(() => inputRef.current?.focus(), []);

  const ring = (event: FormEvent) => {
    event.preventDefault();
    if (isRinging) return;
    ringFlat(game, number);
    setNumber("");
  };

  /* Escape is taken: it gives the mouse back to the browser, which pauses the game. */
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Tab") return;
    event.preventDefault();
    closeIntercom(game);
  };

  return (
    <form
      onSubmit={ring}
      onClick={() => inputRef.current?.focus()}
      className="absolute left-1/2 top-[34%] w-[24%] min-w-56 -translate-x-1/2 rounded border-2 border-zinc-500 bg-zinc-800/95 p-3 text-[clamp(11px,1.3vw,17px)] text-zinc-300"
    >
      <label className="block">
        <span className="text-[0.8em] text-zinc-400">flat</span>
        <input
          ref={inputRef}
          value={isRinging ? "ringing..." : number}
          onChange={(event) => setNumber(event.target.value.replace(/\D/g, "").slice(0, LONGEST_NUMBER))}
          onKeyDown={onKeyDown}
          readOnly={isRinging}
          inputMode="numeric"
          autoComplete="off"
          aria-label="Number of the flat"
          className="mt-1 w-full border border-zinc-600 bg-black px-2 py-1 text-right text-[1.6em] text-amber-400 outline-none"
        />
      </label>
      <p className="mt-2 text-[0.75em] text-zinc-400">[enter] ring · [tab] step away</p>
    </form>
  );
};

export default Intercom;
