import type { CSSProperties } from "react";
import IswChanPortrait from "@/components/IswChanPortrait";
import { HER_ROOM } from "@/game/purge/specialConfig";
import type { Game, HerRoom } from "@/game/purge/types";
import type { IswEyes, IswMouth } from "@/game/portraits";

const LOW_HEALTH = 30;

interface Face {
  eyes: IswEyes;
  mouth: IswMouth;
}

/* In her own room. The further out her plug is, the less she jokes. */
function faceAtHome({ heldFor, told, satDownAt }: HerRoom): Face {
  if (satDownAt !== null) return { eyes: "half", mouth: "neutral" };
  const share = heldFor / HER_ROOM.pullTime;
  if (share > 0.7) return { eyes: "sad", mouth: "frown" };
  if (share > 0.3) return { eyes: "wide", mouth: "o" };
  if (share > 0) return { eyes: "half", mouth: "smirk" };
  return told < 2 ? { eyes: "wide", mouth: "flat" } : { eyes: "open", mouth: "neutral" };
}

/* What she makes of the current situation. */
function chooseFace(game: Game): Face {
  const { player, robots, cameras } = game;
  const isWatched = cameras.some((camera) => !camera.isBroken && camera.watchTime > 0.2);
  const hunters = robots.filter((robot) => robot.awareness === "hunting").length;

  if (game.status === "dead") return { eyes: "sad", mouth: "frown" };
  if (game.herRoom) return faceAtHome(game.herRoom);
  if (game.status === "won") return { eyes: "heart", mouth: "smile" };
  if (player.health < LOW_HEALTH) return { eyes: "sad", mouth: "frown" };
  if (isWatched) return { eyes: "half", mouth: "smirk" };
  if (robots.some((robot) => robot.kind === "night")) return { eyes: "wide", mouth: "o" };
  if (hunters >= 4) return { eyes: "happy", mouth: "grin" };
  if (hunters > 0) return { eyes: "open", mouth: "smirk" };
  if (player.crouching) return { eyes: "half", mouth: "flat" };
  return { eyes: "open", mouth: "neutral" };
}

/* The size is set here and not with classes: without its stylesheet the portrait would be as big as
   normal text and cover the whole screen. */
const FRAME_STYLE: CSSProperties = {
  position: "absolute",
  bottom: "2%",
  maxWidth: "9em",
  maxHeight: "8em",
  overflow: "hidden",
  padding: "0 0.25em",
};

/* ISW-Chan's face at the bottom of the screen, following how it goes. */
const ChanReaction = ({ game }: { game: Game }) => {
  const { eyes, mouth } = chooseFace(game);
  return (
    <div
      style={FRAME_STYLE}
      className="left-1/2 -translate-x-1/2 border border-pink-400/50 bg-black/70 text-pink-200"
    >
      <div style={{ fontSize: "0.24em", fontWeight: 700 }}>
        <IswChanPortrait eyes={eyes} mouth={mouth} crop label="" />
      </div>
    </div>
  );
};

export default ChanReaction;
