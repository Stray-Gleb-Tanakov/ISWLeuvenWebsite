/* What the player could say to the voice on the bus. Nobody has to say anything. */

import { choicesNow } from "@/game/purge/busTalk";
import type { Game } from "@/game/purge/types";

const BusAnswers = ({ game }: { game: Game }) => {
  const choices = choicesNow(game);
  if (choices.length === 0) return null;
  return (
    <ul className="absolute bottom-[14%] left-1/2 -translate-x-1/2 space-y-1 italic text-slate-200">
      {choices.map((choice, index) => (
        <li key={choice} className="bg-black/70 px-3 py-0.5">
          <span className="text-amber-300">[{index + 1}]</span> {choice}
        </li>
      ))}
    </ul>
  );
};

export default BusAnswers;
