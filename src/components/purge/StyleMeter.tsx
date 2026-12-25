import { isPeaceful } from "@/game/purge/peace";
import { RANKS } from "@/game/purge/style";
import type { Game } from "@/game/purge/types";

const ENTRY_DURATION = 3.5;
const LAST_RANK_WIDTH = 150;
const RANK_COLORS = [
  "text-muted-foreground",
  "text-green-400",
  "text-cyan-300",
  "text-amber-300",
  "text-orange-400",
  "text-pink-400",
];

/* How far the player is on the way to the next rank, in percent. */
function progressOf(points: number, rank: number): number {
  const from = RANKS[rank].from;
  const to = RANKS[rank + 1]?.from ?? from + LAST_RANK_WIDTH;
  return Math.min(100, ((points - from) / (to - from)) * 100);
}

/* How impressed ISW-Chan is, and by what. */
const StyleMeter = ({ game }: { game: Game }) => {
  const { points, rank, entries } = game.style;
  const hasNothing = points === 0 && entries.length === 0;
  /* Nobody is watching out there. */
  const isOutThere = game.special === "snow" || game.special === "panelki";
  const isUnseen = isPeaceful(game) || (isOutThere && rank === 0);
  if (hasNothing || isUnseen) return null;
  const recentEntries = entries.filter((entry) => game.time - entry.time < ENTRY_DURATION);
  return (
    <div className="absolute top-[14%] right-[2%] text-right">
      <p className={`font-bold ${RANK_COLORS[rank]}`} style={{ fontSize: `${1 + rank * 0.16}em` }}>
        {RANKS[rank].name}
      </p>
      <div className="ml-auto mt-0.5 h-1 w-[9em] bg-white/15">
        <div className="h-full bg-pink-400" style={{ width: `${progressOf(points, rank)}%` }} />
      </div>
      {recentEntries.map((entry, index) => (
        <p key={`${entry.time}-${index}`} className="text-[0.8em] text-foreground">
          {entry.label} <span className="text-pink-300">+{entry.points}</span>
        </p>
      ))}
    </div>
  );
};

export default StyleMeter;
