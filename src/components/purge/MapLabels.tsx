/* Everything on the map that can be read: signs, the player, and a list of what the signs mean. */

import { hasFloorMap, mapMarkers, placeOnMap, type MapMarker } from "@/game/purge/mapMarkers";
import { nameOfStorey } from "@/game/purge/storeyRules";
import type { Game } from "@/game/purge/types";

const percent = (part: number) => `${(part * 100).toFixed(2)}%`;
const placeOf = ({ left, top }: { left: number; top: number }) => ({ left: percent(left), top: percent(top) });

const MapLabels = ({ game }: { game: Game }) => {
  if (!hasFloorMap(game)) return null;
  const markers = mapMarkers(game);
  return (
    <>
      <div aria-hidden className="absolute inset-0 font-bold leading-none">
        {markers.map((marker, index) => (
          <span
            key={index}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ ...placeOf(marker), color: marker.color }}
          >
            {marker.sign}
          </span>
        ))}
        <PlayerArrow game={game} />
      </div>
      <Legend game={game} markers={markers} />
    </>
  );
};

/* Points where the player looks. */
const PlayerArrow = ({ game }: { game: Game }) => (
  <span
    className="absolute w-[1.1em] h-[1em] bg-white [clip-path:polygon(100%_50%,0_0,28%_50%,0_100%)]"
    style={{
      ...placeOf(placeOnMap(game, game.player)),
      transform: `translate(-50%, -50%) rotate(${game.player.angle}rad)`,
    }}
  />
);

/* Every sign once. */
const Legend = ({ game, markers }: { game: Game; markers: MapMarker[] }) => {
  const signs = new Map<string, MapMarker>();
  for (const marker of markers) {
    if (marker.meaning && !signs.has(marker.meaning)) signs.set(marker.meaning, marker);
  }
  return (
    <ul className="absolute left-[84%] top-[22%] text-[0.8em] leading-snug">
      {game.level.storeys && <li className="text-white pb-1">{nameOfStorey(game)}</li>}
      <li className="text-white">➤ you</li>
      {[...signs.values()].map(({ sign, color, meaning }) => (
        <li key={meaning} style={{ color }}>
          {sign} {meaning}
        </li>
      ))}
    </ul>
  );
};

export default MapLabels;
