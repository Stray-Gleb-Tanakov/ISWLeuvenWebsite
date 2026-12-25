import { boardInView } from "@/game/purge/notes";
import type { Game } from "@/game/purge/types";

/* What the robots wrote about the player, for whoever stands in front of the board. */
const Whiteboard = ({ game }: { game: Game }) => {
  const lines = boardInView(game);
  if (!lines) return null;
  const [title, ...notes] = lines;
  return (
    <div className="absolute left-1/2 top-[18%] w-[52%] -translate-x-1/2 border-4 border-slate-400 bg-slate-100 px-5 py-3 text-slate-800 [text-shadow:none]">
      <p className="font-bold text-red-700 underline">{title}</p>
      {notes.map((note) => {
        const isCrossedOut = note.startsWith("- (crossed out");
        return (
          <p key={note} className={`mt-1 ${isCrossedOut ? "text-slate-400 line-through" : ""}`}>
            {note}
          </p>
        );
      })}
    </div>
  );
};

export default Whiteboard;
