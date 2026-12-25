import ChanReaction from "./ChanReaction";
import { AWARENESS, NEXUS_FLOOR, PLAYER, WEAPON_ORDER, WEAPONS } from "@/game/purge/config";
import { KEYS } from "@/game/purge/controls";
import { canDecideAboutNexus } from "@/game/purge/game";
import { angleTo, distanceBetween, normalizeAngle } from "@/game/purge/geometry";
import { lockerInReach, maxDashes } from "@/game/purge/player";
import type { Game, Player } from "@/game/purge/types";

const LOW_HEALTH = 30;
/* Clockwise, starting straight ahead. */
const DIRECTION_ARROWS = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"];

export interface Announcement {
  id: number;
  title: string;
  subtitle: string;
}

interface PurgeHudProps {
  game: Game;
  line: string | null;
  announcement: Announcement | null;
  keyLabel: (code: string) => string;
}
type GameAndKeys = Pick<PurgeHudProps, "game" | "keyLabel">;

export function formatTime(seconds: number): string {
  const wholeSeconds = Math.floor(seconds % 60);
  return `${Math.floor(seconds / 60)}:${String(wholeSeconds).padStart(2, "0")}`;
}

const PurgeHud = ({ game, line, announcement, keyLabel }: PurgeHudProps) => (
  <div className="absolute inset-0 pointer-events-none text-[clamp(10px,1.35vw,18px)] leading-tight [text-shadow:0_1px_2px_#000,0_0_3px_#000]">
    {line && (
      <p
        role="status"
        className="absolute top-[3%] left-[2%] max-w-[60%] text-pink-300 bg-black/60 px-2 py-0.5"
      >
        [ISW-Chan] {line}
      </p>
    )}
    <Objective game={game} />
    <NexusHealth game={game} keyLabel={keyLabel} />
    {announcement && (
      <div className="absolute top-[24%] inset-x-0 text-center text-foreground">
        <p className="text-[1.7em] font-bold">{announcement.title}</p>
        <p className="text-[0.85em] text-muted-foreground">{announcement.subtitle}</p>
      </div>
    )}
    <ActionHint game={game} keyLabel={keyLabel} />
    <ChanReaction game={game} />
    <Condition game={game} keyLabel={keyLabel} />
    <Weapons game={game} />
  </div>
);

const Objective = ({ game }: { game: Game }) => {
  const isSearching = game.fusesNeeded > 0 && !game.liftPowered;
  return (
    <div className="absolute top-[3%] right-[2%] text-right bg-black/50 px-2 py-0.5">
      <p className="text-[0.75em] text-muted-foreground">
        floor {game.floor + 1}/{NEXUS_FLOOR + 1} · {formatTime(game.time)}
      </p>
      {isSearching && (
        <p className="text-foreground">
          fuses {game.fusesFound}/{game.fusesNeeded}
        </p>
      )}
      {game.liftPowered && <p className="text-amber-300">lift {directionToLift(game)}</p>}
    </div>
  );
};

function directionToLift({ player, exit }: Game): string {
  const lift = { x: exit.x + 0.5, y: exit.y + 0.5 };
  const angle = normalizeAngle(angleTo(player, lift) - player.angle);
  const eighths = Math.round(angle / (Math.PI / 4));
  const arrow = DIRECTION_ARROWS[(eighths + 8) % 8];
  return `${arrow} ${Math.round(distanceBetween(player, lift))}m`;
}

const NexusHealth = ({ game, keyLabel }: GameAndKeys) => {
  const nexus = game.robots.find((robot) => robot.kind === "nexus");
  if (!nexus || nexus.action === "down") return null;
  const percentage = (nexus.health / nexus.maxHealth) * 100;
  return (
    <div className="absolute top-[8%] inset-x-0 text-center text-red-400">
      <p>NEXUS</p>
      <div className="mx-auto mt-1 h-2 w-1/3 border border-red-400/60">
        <div className="h-full bg-red-500" style={{ width: `${percentage}%` }} />
      </div>
      {game.player.sitCooldown <= 0 && (
        <p className="mt-1 text-[0.75em] text-pink-300">[{keyLabel(KEYS.sit)}] "sit."</p>
      )}
    </div>
  );
};

const ActionHint = ({ game, keyLabel }: GameAndKeys) => {
  const text = game.status === "playing" ? actionHint(game, keyLabel(KEYS.use)) : null;
  if (!text) return null;
  return (
    <p className="absolute top-[62%] inset-x-0 text-center text-foreground">
      <span className="bg-black/70 px-2 py-0.5">{text}</span>
    </p>
  );
};

/* What the use key does right now. */
function actionHint(game: Game, useKey: string): string | null {
  const nexus = game.robots.find((robot) => robot.action === "down");
  if (nexus) {
    const isNextToHim = canDecideAboutNexus(game, nexus);
    if (!isNextToHim) return "he's not getting up. go to him";
    return `[${useKey}] pat him · [click] finish it`;
  }
  return lockerInReach(game) ? `[${useKey}] open` : null;
}

const Condition = ({ game, keyLabel }: GameAndKeys) => {
  const { player } = game;
  const isLow = player.health < LOW_HEALTH;
  const dashesUsed = maxDashes(player) - player.dashesLeft;
  return (
    <div className="absolute bottom-[3%] left-[2%]">
      <Stealth game={game} />
      <Battery player={player} torchKey={keyLabel(KEYS.torch)} />
      <p className={isLow ? "text-red-400" : "text-green-300"}>
        <span className="text-[2em] font-bold">{Math.ceil(player.health)}</span> health
      </p>
      {player.plate > 0 && <p className="text-[0.9em] text-lime-200/80">{player.plate} plate</p>}
      <p className="text-[0.8em] text-muted-foreground">
        dash {"■".repeat(player.dashesLeft)}
        {"□".repeat(dashesUsed)}
        {player.sudoReady && (
          <span className="text-pink-300"> · [{keyLabel(KEYS.sudo)}] sudo</span>
        )}
      </p>
    </div>
  );
};

const BATTERY_BLOCKS = 8;
const LOW_BATTERY = 20;

const Battery = ({ player, torchKey }: { player: Player; torchKey: string }) => {
  const blocks = Math.ceil((player.battery / PLAYER.maxBattery) * BATTERY_BLOCKS);
  const isLow = player.battery < LOW_BATTERY;
  return (
    <p className={`text-[0.8em] ${isLow ? "text-red-400" : "text-amber-200"}`}>
      [{torchKey}] light {"█".repeat(blocks)}
      {"░".repeat(BATTERY_BLOCKS - blocks)}
      {!player.torchOn && " off"}
    </p>
  );
};

const Stealth = ({ game }: { game: Game }) => {
  const robots = game.robots.filter((robot) => robot.kind !== "night" && robot.kind !== "nexus");
  const isHunted = robots.some((robot) => robot.awareness === "hunting");
  const isSuspected = robots.some((robot) => robot.suspicion > AWARENESS.suspicious);
  if (isHunted) return <p className="text-[0.8em] text-red-400">they know you're here</p>;
  if (isSuspected) return <p className="text-[0.8em] text-amber-300">something noticed you</p>;
  if (game.player.crouching) return <p className="text-[0.8em] text-muted-foreground">hidden</p>;
  return null;
};

const Weapons = ({ game }: { game: Game }) => {
  const { player } = game;
  const { ammo } = WEAPONS[player.weapon];
  return (
    <div className="absolute bottom-[3%] right-[2%] text-right">
      {ammo && <p className="text-[2em] font-bold text-foreground">{player.ammo[ammo]}</p>}
      <p className="text-[0.8em]">
        {WEAPON_ORDER.map((weapon, index) => {
          const isOwned = player.weapons.includes(weapon);
          const isSelected = weapon === player.weapon;
          const color = isSelected ? "text-primary" : "text-muted-foreground";
          return (
            <span key={weapon} className={`ml-3 ${color} ${isOwned ? "" : "opacity-40"}`}>
              {index + 1} {isOwned ? WEAPONS[weapon].name : "?"}
            </span>
          );
        })}
      </p>
    </div>
  );
};

export default PurgeHud;
