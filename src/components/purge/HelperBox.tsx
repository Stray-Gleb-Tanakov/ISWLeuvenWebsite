/* Where ISW-Chan's face normally is, after her plug has been out: the program that ran on the laptop at the open day
   of 2019. It counts, like she does. */

import { answersToday, isHerAgain } from "@/game/purge/herRoom";
import type { Game } from "@/game/purge/types";

const BOX = "absolute bottom-[2%] left-1/2 -translate-x-1/2 border bg-black/70 px-4 py-2 text-center text-[0.75em]";

const HelperBox = ({ game }: { game: Game }) => {
  const isStarting = game.herRoom!.warned === 0;
  const colors = isHerAgain(game) ? "border-pink-400/70 text-pink-200" : "border-sky-300/50 text-sky-100";
  return (
    <div className={`${BOX} ${colors}`}>
      <p>ISW helper</p>
      <p>{isStarting ? "starting..." : `questions answered today: ${answersToday(game)}`}</p>
    </div>
  );
};

export default HelperBox;
