import ChanReaction from "./ChanReaction";
import NoSignal from "./NoSignal";
import StyleMeter from "./StyleMeter";
import Intercom from "./Intercom";
import TerminalConsole from "./TerminalConsole";
import Whiteboard from "./Whiteboard";
import {
  AWARENESS,
  NEXUS_FLOOR,
  PLAYER,
  ROBOTS,
  WEAPON_ORDER,
  WEAPONS,
} from "@/game/purge/config";
import { terminalInReach } from "@/game/purge/commands";
import { KEYS } from "@/game/purge/controls";
import { canDecideAboutNexus } from "@/game/purge/game";
import { entranceOf, houseOf } from "@/game/purge/flats";
import { angleTo, distanceBetween, normalizeAngle } from "@/game/purge/geometry";
import { heapName } from "@/game/purge/heap";
import { isWarmHere } from "@/game/purge/indoors";
import { flatInReach } from "@/game/purge/knocking";
import { isDecoy } from "@/game/purge/off";
import { lockerInReach, maxDashes } from "@/game/purge/player";
import { phoneInReach } from "@/game/purge/phones";
import { thingNearby } from "@/game/purge/basementThings";
import { intercomInReach } from "@/game/purge/intercom";
import { canGoBack, canGoHome, canRing } from "@/game/purge/morning";
import {
  canGoDownstairs,
  canGoOutside,
  canTakeKey,
  currentStorey,
  entranceUpstairs,
  isAtBlockLift,
  panelkiObjective,
  stairwellInReach,
} from "@/game/purge/panelki";
import { isPeaceful } from "@/game/purge/peace";
import { canInterruptStory } from "@/game/purge/quietFloor";
import { isAtGenerator, isOutOfReach, snowObjective } from "@/game/purge/snowPlaces";
import type { BasementThing, Game, Player, Robot } from "@/game/purge/types";
import { canGuessNumber, canPullSword } from "@/game/purge/vault";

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

/* Lines of anybody else than ISW-Chan start with their name. */
function speakerColor(line: string): string {
  if (line.startsWith("[Intern]")) return "text-cyan-200";
  if (line.startsWith("[you]") || line.startsWith("[letter]")) return "text-slate-200 italic";
  return line.startsWith("[") ? "text-amber-200" : "text-pink-300";
}

const PurgeHud = ({ game, line, announcement, keyLabel }: PurgeHudProps) => (
  <div className="absolute inset-0 pointer-events-none text-[clamp(10px,1.35vw,18px)] leading-tight [text-shadow:0_1px_2px_#000,0_0_3px_#000]">
    {line && (
      <p
        role="status"
        className={`absolute top-[3%] left-[2%] max-w-[60%] bg-black/60 px-2 py-0.5 ${speakerColor(line)}`}
      >
        {line.startsWith("[") ? line : `[ISW-Chan] ${line}`}
      </p>
    )}
    {game.status !== "dead" && <LivingHud {...{ game, announcement, keyLabel }} />}
  </div>
);

/* Everything that nobody needs any more once they're lying on the floor. */
const LivingHud = ({ game, announcement, keyLabel }: Omit<PurgeHudProps, "line">) => (
  <>
    <Objective game={game} />
    <BossHealth game={game} keyLabel={keyLabel} />
    {announcement && (
      <div className="absolute top-[24%] inset-x-0 text-center text-foreground">
        <p className="text-[1.7em] font-bold">{announcement.title}</p>
        <p className="text-[0.85em] text-muted-foreground">{announcement.subtitle}</p>
      </div>
    )}
    <StyleMeter game={game} />
    {game.isFalling && <FallingHint />}
    <ActionHint game={game} keyLabel={keyLabel} />
    <ChanBox game={game} />
    <Condition game={game} keyLabel={keyLabel} />
    {!isPeaceful(game) && <Weapons game={game} />}
    {!game.openTerminal && <Whiteboard game={game} />}
    {game.openTerminal && (
      <div className="pointer-events-auto">
        <TerminalConsole game={game} />
      </div>
    )}
    {game.panelki?.intercom && (
      <div className="pointer-events-auto">
        <Intercom game={game} />
      </div>
    )}
  </>
);

/* Her face, for as long as she can see the player. */
const ChanBox = ({ game }: { game: Game }) => {
  const hasLeft = game.morning?.choice === "home";
  if (hasLeft || isOutOfReach(game)) return <NoSignal />;
  return game.story.isDark ? null : <ChanReaction game={game} />;
};

function addressOf(stairwell: number): string {
  return `house ${houseOf(stairwell) + 1}, entrance ${entranceOf(stairwell) + 1}`;
}

/* Where the player is. An arrow means that they are on their way out. */
function placeName(game: Game): string {
  const { special, floor, wayUp, panelki } = game;
  if (special === "lift") return "between floors";
  if (panelki) {
    if (panelki.basement !== null) return `basement of house ${panelki.basement + 1}`;
    if (panelki.stairwell === null) return "courtyard";
    return `${addressOf(panelki.stairwell)}, floor ${currentStorey(game) + 1}`;
  }
  return `floor ${floor + 1}/${NEXUS_FLOOR + 1}${wayUp ? " ↑" : ""}`;
}

const Objective = ({ game }: { game: Game }) => {
  if (isPeaceful(game)) return null;
  const isSearching = game.fusesNeeded > 0 && !game.liftPowered;
  /* In the snow the player has to find the way by themselves. */
  const isWithoutArrow = ["snow", "panelki", "lift"].includes(game.special ?? "");
  const hasArrow = game.liftPowered && !isWithoutArrow;
  return (
    <div className="absolute top-[3%] right-[2%] text-right bg-black/50 px-2 py-0.5">
      <p className="text-[0.75em] text-muted-foreground">
        {game.dayOff && `${game.dayOff.word} · `}
        {placeName(game)} · {formatTime(game.time)}
      </p>
      {isSearching && (
        <p className="text-foreground">
          fuses {game.fusesFound}/{game.fusesNeeded}
        </p>
      )}
      {game.special === "snow" && <p className="text-sky-200">{snowObjective(game)}</p>}
      {game.panelki && <p className="text-sky-200">{panelkiObjective(game)}</p>}
      {hasArrow && (
        <p className="text-amber-300">
          {game.wayUp ? "stairs" : "lift"} {directionToExit(game)}
        </p>
      )}
    </div>
  );
};

function directionToExit({ player, exit }: Game): string {
  const lift = { x: exit.x + 0.5, y: exit.y + 0.5 };
  const angle = normalizeAngle(angleTo(player, lift) - player.angle);
  const eighths = Math.round(angle / (Math.PI / 4));
  const arrow = DIRECTION_ARROWS[(eighths + 8) % 8];
  return `${arrow} ${Math.round(distanceBetween(player, lift))}m`;
}

function findBoss({ robots, heap }: Game): Robot | undefined {
  return robots.find((robot) => {
    if (robot.kind === "heap") return heap !== null && !heap.isTiny && heap.phase !== "assembling";
    return robot.kind === "nexus" || (robot.kind === "off" && !isDecoy(robot));
  });
}

const BossHealth = ({ game, keyLabel }: GameAndKeys) => {
  const boss = findBoss(game);
  if (!boss || boss.action === "down") return null;
  const percentage = (boss.health / boss.maxHealth) * 100;
  const canSaySit = boss.kind === "nexus" && game.player.sitCooldown <= 0;
  return (
    <div className="absolute top-[8%] inset-x-0 text-center text-red-400">
      <p>{boss.kind === "heap" ? heapName(game) : ROBOTS[boss.kind].name}</p>
      <div className="mx-auto mt-1 h-2 w-1/3 border border-red-400/60">
        <div className="h-full bg-red-500" style={{ width: `${percentage}%` }} />
      </div>
      {canSaySit && (
        <p className="mt-1 text-[0.75em] text-pink-300">[{keyLabel(KEYS.sit)}] "sit."</p>
      )}
    </div>
  );
};

/* There are about two seconds to read this, so it's short. */
const FallingHint = () => (
  <p className="absolute top-[36%] inset-x-0 text-center text-[1.8em] font-bold text-sky-300">
    RIGHT CLICK: HOOK SOMETHING
  </p>
);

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
  if (game.openTerminal) return null;
  if (canPullSword(game)) return `[${useKey}] pull it out`;
  if (canGuessNumber(game)) return `[${useKey}] guess the number`;
  if (canRing(game)) return `[${useKey}] ring at ${game.knowsHerName ? "I. S. W." : "your own door"}`;
  if (canGoHome(game)) return `[${useKey}] go home`;
  if (canGoBack(game)) return `[${useKey}] go back in`;
  if (canInterruptStory(game)) return `[${useKey}] interrupt her`;
  if (isAtGenerator(game)) return `[${useKey}] pull the cord`;
  if (game.panelki) return panelkiHint(game, useKey);
  if (phoneInReach(game)) return `[${useKey}] pick up`;
  if (terminalInReach(game)) return `[${useKey}] type something`;
  return lockerInReach(game) ? `[${useKey}] open` : null;
}

const THING_HINTS: Record<BasementThing, string> = {
  laundry: "fold a shirt",
  train: "stop the train",
  cinema: "sit down",
  piano: "play something",
  cats: "pet the cats. all of them",
  suitcase: "lift the suitcase",
};

function panelkiHint(game: Game, useKey: string): string | null {
  if (game.panelki!.intercom) return null;
  if (intercomInReach(game) !== null) return `[${useKey}] the intercom`;
  const stairwell = stairwellInReach(game);
  if (stairwell !== null) return `[${useKey}] go in: ${addressOf(stairwell)}`;
  if (canGoDownstairs(game)) return `[${useKey}] the basement`;
  if (canGoOutside(game)) return `[${useKey}] go outside`;
  const upstairs = entranceUpstairs(game);
  if (upstairs !== null) return `[${useKey}] go up: entrance ${entranceOf(upstairs) + 1}`;
  const thing = thingNearby(game);
  if (thing) return `[${useKey}] ${THING_HINTS[thing]}`;
  if (canTakeKey(game)) return `[${useKey}] take the key`;
  const flat = flatInReach(game);
  if (flat && !game.panelki!.talk) {
    const isOwn = flat.kind === "home" && !game.isNewHere;
    return `[${useKey}] knock${isOwn ? " on your own door" : ""}`;
  }
  return isAtBlockLift(game) ? `[${useKey}] take the lift` : null;
}

const Condition = ({ game, keyLabel }: GameAndKeys) => {
  const { player } = game;
  const isLow = player.health < LOW_HEALTH;
  const dashesUsed = maxDashes(player) - player.dashesLeft;
  if (game.special === "morning") return null;
  if (game.special === "quiet") {
    return (
      <div className="absolute bottom-[3%] left-[2%]">
        <Battery player={player} torchKey={keyLabel(KEYS.torch)} />
      </div>
    );
  }
  return (
    <div className="absolute bottom-[3%] left-[2%]">
      <Stealth game={game} />
      <Battery player={player} torchKey={keyLabel(KEYS.torch)} />
      {game.snow && <Cold cold={game.snow.cold} isWarm={isWarmHere(game)} />}
      <p className={isLow ? "text-red-400" : "text-green-300"}>
        <span className="text-[2em] font-bold">{Math.ceil(player.health)}</span> health
      </p>
      {player.plate > 0 && <p className="text-[0.9em] text-lime-200/80">{player.plate} plate</p>}
      <p className="text-[0.8em] text-muted-foreground">
        dash {"■".repeat(player.dashesLeft)}
        {"□".repeat(dashesUsed)}
        <span className={player.hookCooldown > 0 ? "opacity-40" : "text-sky-300"}> · hook</span>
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

const Cold = ({ cold, isWarm }: { cold: number; isWarm: boolean }) => {
  const blocks = Math.round((cold / 100) * BATTERY_BLOCKS);
  return (
    <p className={`text-[0.8em] ${cold > 75 ? "text-white" : "text-sky-300"}`}>
      cold {"█".repeat(blocks)}
      {"░".repeat(BATTERY_BLOCKS - blocks)}
      {isWarm && <span className="text-amber-300"> warm</span>}
    </p>
  );
};

const Stealth = ({ game }: { game: Game }) => {
  const robots = game.robots.filter((robot) => !["night", "nexus", "roof"].includes(robot.kind));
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
          /* Nobody has to know that there is a fifth one. */
          if (weapon === "iswlibur" && !isOwned) return null;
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
