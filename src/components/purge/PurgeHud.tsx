import ChanReaction from "./ChanReaction";
import BusAnswers from "./BusAnswers";
import HelperBox from "./HelperBox";
import NoSignal from "./NoSignal";
import { formatTime } from "@/game/purge/formatTime";
import Intercom from "./Intercom";
import MapLabels from "./MapLabels";
import TerminalConsole from "./TerminalConsole";
import Whiteboard from "./Whiteboard";
import {
  AWARENESS,
  DAY_SHIFT,
  NEXUS_FLOOR,
  PLAYER,
  ROBOTS,
  SUIT,
  WEAPON_ORDER,
  WEAPONS,
} from "@/game/purge/config";
import { terminalInReach } from "@/game/purge/commands";
import { KEYS } from "@/game/purge/controls";
import { canDecideAboutNexus, isAtLift } from "@/game/purge/game";
import { entranceOf, houseOf } from "@/game/purge/flats";
import { angleTo, distanceBetween, normalizeAngle } from "@/game/purge/geometry";
import { heapName } from "@/game/purge/heap";
import { isWarmHere } from "@/game/purge/indoors";
import { flatInReach } from "@/game/purge/knocking";
import { isDecoy } from "@/game/purge/off";
import { lockerInReach } from "@/game/purge/player";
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
import { isCanteen } from "@/game/purge/canteen";
import { COPY, LUNCH } from "@/game/purge/canteenConfig";
import { copierInReach } from "@/game/purge/copiers";
import { fallenInReach } from "@/game/purge/dayShift";
import { ICE } from "@/game/purge/iceConfig";
import { lunchInReach } from "@/game/purge/lunch";
import { tearTimeOf } from "@/game/purge/nightShiftGrab";
import { pressureOf, valveInReach } from "@/game/purge/valves";
import { colleagueOf } from "@/game/purge/colleagues";
import { hidingPlaceInReach } from "@/game/purge/hiding";
import { radiatorInReach } from "@/game/purge/radiators";
import { canClockOutSelf, countOnDuty, nextCard, punchClockInReach } from "@/game/purge/timeCards";
import { fuseBoxInReach, hasPower, leverInReach, nextWing, wingGoal } from "@/game/purge/wings";
import { canInterruptStory } from "@/game/purge/quietFloor";
import { canKeepWord } from "@/game/purge/busMemories";
import { canGetOff, canGreetHim, canPressStop, isOnSeat, seatInReach } from "@/game/purge/busRide";
import { canGetIn } from "@/game/purge/busStop";
import { KEEPS_WORD } from "@/game/purge/busTexts";
import { canPetCat, canSitDown, isSitting, secondsOnBeanbag } from "@/game/purge/herRoomRest";
import { HER_ROOM } from "@/game/purge/specialConfig";
import { canHoldPlug, isAtLiftBelow, isHoldingPlug, questionNow } from "@/game/purge/herRoom";
import { isAtGenerator, isOutOfReach, snowObjective } from "@/game/purge/snowPlaces";
import type { BasementThing, Game, Player, Point, Robot } from "@/game/purge/types";
import { canGuessNumber, canPullSword } from "@/game/purge/vault";
import { nameOfStorey } from "@/game/purge/storeyRules";
import { isAtPaternoster, riderInReach } from "@/game/purge/paternoster";
import { surfaceAt } from "@/game/purge/level";
import { serverInReach, serverOf } from "@/game/purge/clubThings";
import { printerInReach } from "@/game/purge/printer3d";
import { GUNS, isGun } from "@/game/purge/handlingConfig";
import { buttonInReach, lineInReach, ticketMachineInReach } from "@/game/purge/helpdesk";
import { IN_FRONT } from "@/game/purge/helpdeskPlan";
import { canRingCounter, isWaitingForBell } from "@/game/purge/pickUp";
import { isYourTurn } from "@/game/purge/yourTurn";
import { breakerInReach } from "@/game/purge/nexus";
import { canPutOnSuit, findSuitLocker, needsSuit, suitInReach } from "@/game/purge/suit";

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
  /* While the player holds the key for it. */
  showsMap?: boolean;
}
type GameAndKeys = Pick<PurgeHudProps, "game" | "keyLabel">;

/* Lines of anybody else than ISW-Chan start with their name. */
function speakerColor(line: string): string {
  if (line.startsWith("[Intern]")) return "text-cyan-200";
  if (line.startsWith("[you]") || line.startsWith("[letter]")) return "text-slate-200 italic";
  return line.startsWith("[") ? "text-amber-200" : "text-pink-300";
}

const TEXT_SIZE = "text-[clamp(10px,1.35vw,18px)] leading-tight";
const TEXT_SHADOW = "[text-shadow:0_1px_2px_#000,0_0_3px_#000]";

const PurgeHud = ({ line, ...livingProps }: PurgeHudProps) => {
  const { game } = livingProps;
  return (
    <div className={`absolute inset-0 pointer-events-none ${TEXT_SIZE} ${TEXT_SHADOW}`}>
      {line && (
        <p
          role="status"
          className={`absolute top-[3%] left-[2%] max-w-[60%] bg-black/60 px-2 py-0.5 ${speakerColor(line)}`}
        >
          {line.startsWith("[") ? line : `[ISW-Chan] ${line}`}
        </p>
      )}
      {game.dressing && <ChanBox game={game} />}
      {game.status !== "dead" && !game.dressing && <LivingHud {...livingProps} />}
    </div>
  );
};

/* Everything that nobody needs any more once they're lying on the floor. */
const LivingHud = ({ game, announcement, keyLabel, showsMap }: Omit<PurgeHudProps, "line">) => {
  /* There the same key means "step away". */
  const isTyping = game.openTerminal !== null || Boolean(game.panelki?.intercom);
  const isMapOpen = showsMap && !isTyping;
  return (
    <>
      <Objective game={game} />
      {isMapOpen ? <MapLabels game={game} /> : <BesidesTheMap {...{ game, announcement, keyLabel }} />}
    </>
  );
};

/* All of this would only be in the way of the map. */
const BesidesTheMap = ({ game, announcement, keyLabel }: Omit<PurgeHudProps, "line">) => (
  <>
    <Condition game={game} keyLabel={keyLabel} />
    {!isPeaceful(game) && <Weapons game={game} />}
    <BossHealth game={game} keyLabel={keyLabel} />
    {announcement && (
      <div className="absolute top-[24%] inset-x-0 text-center text-foreground">
        <p className="text-[1.7em] font-bold">
          <span className="bg-black/70 px-2 box-decoration-clone">{announcement.title}</span>
        </p>
        <p className="mt-1 text-[0.85em]">
          <span className="bg-black/70 px-2 py-0.5 box-decoration-clone">{announcement.subtitle}</span>
        </p>
      </div>
    )}
    <ActionHint game={game} keyLabel={keyLabel} />
    <BusAnswers game={game} />
    <ChanBox game={game} />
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
  /* Somebody has to do up the buckles. */
  const isBusy = game.dressing !== null && game.dressing.time > SUIT.darkFrom;
  const isOverTheTop = game.ride !== null && game.ride.time > 1;
  const isUnplugged = game.herRoom?.plug === "out";
  if (hasLeft || isBusy || isOverTheTop || isUnplugged || isOutOfReach(game)) return <NoSignal />;
  if (game.herRoom?.plug === "back") return <HelperBox game={game} />;
  return game.story.isDark ? null : <ChanReaction game={game} />;
};

function addressOf(stairwell: number): string {
  return `house ${houseOf(stairwell) + 1}, entrance ${entranceOf(stairwell) + 1}`;
}

/* Where the player is. An arrow means that they are on their way out. */
function placeName(game: Game): string {
  const { special, floor, wayUp, panelki, level } = game;
  if (special === "lift") return "between floors";
  if (panelki) {
    if (panelki.basement !== null) return `basement of house ${panelki.basement + 1}`;
    if (panelki.stairwell === null) return "courtyard";
    return `${addressOf(panelki.stairwell)}, floor ${currentStorey(game) + 1}`;
  }
  const storey = level.storeys ? `, ${game.ride ? "between storeys" : nameOfStorey(game)}` : "";
  return `floor ${floor + 1}/${NEXUS_FLOOR + 1}${storey}${wayUp ? " ↑" : ""}`;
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
      {game.wiring && isSearching && <PowerLine game={game} />}
      {isSearching && isCanteen(game.floor) && !game.special && (
        <p className="text-[0.8em] text-amber-300">somebody ate them</p>
      )}
      {game.special === "snow" && <p className="text-sky-200">{snowObjective(game)}</p>}
      {game.panelki && <p className="text-sky-200">{panelkiObjective(game)}</p>}
      {isWaitingForBell(game) && <p className="text-amber-300">the bell {directionTo(game, IN_FRONT)}</p>}
      {hasArrow && (
        <p className="text-amber-300">
          {wayOnward(game)}
        </p>
      )}
      {hasArrow && game.wayUp?.below && !game.special && (
        <p className="text-[0.8em] text-muted-foreground">lift, down {directionTo(game, game.wayUp.below)}</p>
      )}
    </div>
  );
};

const PowerLine = ({ game }: { game: Game }) => {
  const goal = wingGoal(game);
  return (
    <>
      <p className="text-[0.8em] text-muted-foreground">
        power: {game.wiring!.wing ? `wing ${game.wiring!.wing}` : "none"}
      </p>
      {goal && (
        <p className="text-amber-300">
          {goal.text} {directionTo(game, goal.place)}
        </p>
      )}
    </>
  );
};

/* Whoever was sent away by the lift has to find something to wear first. */
function wayOnward(game: Game): string {
  const { exit, wayUp, liftRefusedAt } = game;
  const suitLocker = liftRefusedAt !== null && needsSuit(game) ? findSuitLocker(game) : null;
  if (suitLocker) return `work clothes ${directionTo(game, suitLocker)}`;
  return `${wayUp ? "stairs" : "lift"} ${directionTo(game, { x: exit.x + 0.5, y: exit.y + 0.5 })}`;
}

function directionTo({ player }: Game, goal: Point): string {
  const angle = normalizeAngle(angleTo(player, goal) - player.angle);
  const eighths = Math.round(angle / (Math.PI / 4));
  const arrow = DIRECTION_ARROWS[(eighths + 8) % 8];
  return `${arrow} ${Math.round(distanceBetween(player, goal))}m`;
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
  if (game.rope.hanging) return "[walk] pull yourself up";
  const nexus = game.robots.find((robot) => robot.action === "down");
  if (nexus) {
    const isNextToHim = canDecideAboutNexus(game, nexus);
    if (!isNextToHim) return "he's not getting up. go to him";
    return `[${useKey}] pat him · [click] finish it`;
  }
  if (game.openTerminal) return null;
  if (game.hiding) return `hold [shift]: don't breathe · [${useKey}] get out`;
  const isHeld = heldHint(game, useKey);
  if (isHeld) return isHeld;
  if (game.ride) return riderInReach(game) ? `[${useKey}] take the fuse out of its hand` : null;
  if (canPullSword(game)) return `[${useKey}] pull it out`;
  if (canGuessNumber(game)) return `[${useKey}] guess the number`;
  if (canRing(game)) return `[${useKey}] ring at ${game.knowsHerName ? "I. S. W." : "your own door"}`;
  if (canGoHome(game)) return `[${useKey}] go home`;
  if (canGoBack(game)) return `[${useKey}] go back in`;
  if (canInterruptStory(game)) return `[${useKey}] interrupt her`;
  if (isAtLiftBelow(game)) return `[${useKey}] the button without a number`;
  if (canKeepWord(game)) return `[${useKey}] ${KEEPS_WORD.hint}`;
  if (game.herRoom) return herRoomHint(game, useKey);
  if (game.busRide) return busHint(game, useKey);
  if (canGetIn(game)) return `[${useKey}] get in`;
  if (isAtGenerator(game)) return `[${useKey}] pull the cord`;
  if (game.panelki) return panelkiHint(game, useKey);
  if (canPutOnSuit(game)) return `[${useKey}] put it on`;
  if (needsSuit(game) && game.liftPowered && isAtLift(game)) return "it won't take you without work clothes";
  if (phoneInReach(game)) return `[${useKey}] pick up`;
  if (terminalInReach(game)) return `[${useKey}] type something`;
  const onTheWall = wallHint(game, useKey);
  if (onTheWall) return onTheWall;
  if (lockerInReach(game)) return `[${useKey}] open`;
  if (lunchInReach(game)) return holdHint(useKey, "reach into its mouth", game.pulledFor / LUNCH.reachTime);
  if (fallenInReach(game)) return holdHint(useKey, "pull out its battery", game.pulledFor / DAY_SHIFT.pullTime);
  if (copierInReach(game)) return `[${useKey}] pull the plug`;
  const valve = valveInReach(game);
  if (valve) return pressureOf(game, valve) < 1 ? "no pressure yet" : `[${useKey}] open the valve`;
  if (breakerInReach(game)) return `[${useKey}] pull the breaker. he'll hear it`;
  const helpdesk = helpdeskHint(game, useKey);
  if (helpdesk) return helpdesk;
  const club = clubHint(game, useKey);
  if (club) return club;
  if (radiatorInReach(game)) return `[${useKey}] knock on the radiator`;
  if (hidingPlaceInReach(game)) return `[${useKey}] hide in there`;
  if (isAtPaternoster(game)) return paternosterHint(game);
  return suitInReach(game) ? "it's locked. no power" : null;
}

function helpdeskHint(game: Game, useKey: string): string | null {
  if (!game.helpdesk) return null;
  if (canRingCounter(game)) return `[${useKey}] ring the bell`;
  if (buttonInReach(game)) return isYourTurn(game) ? `[${useKey}] next, please. not me` : `[${useKey}] next, please`;
  if (ticketMachineInReach(game)) return `[${useKey}] take a number`;
  return lineInReach(game) ? `[${useKey}] pull the plug. they'll hear the click` : null;
}

function clubHint(game: Game, useKey: string): string | null {
  const server = serverInReach(game);
  if (server) return `[${useKey}] ping ${serverOf(server).host}`;
  return printerInReach(game) ? `[${useKey}] print whatever is in the queue` : null;
}

/* Nothing to press: it's a matter of stepping in at the right moment. */
function paternosterHint(game: Game): string {
  if (surfaceAt(game.level, game.player.x, game.player.y) === "cabin") return "walk out when it's level";
  return "walk into a cabin. right goes up, left goes down";
}

/* The punch clock, the lever and the fuse boxes. */
function wallHint(game: Game, useKey: string): string | null {
  if (punchClockInReach(game)) return punchClockHint(game, useKey);
  if (leverInReach(game)) return `[${useKey}] power for wing ${nextWing(game)}`;
  const box = fuseBoxInReach(game);
  if (!box) return null;
  return hasPower(game, box) ? `[${useKey}] take the fuse` : `wing ${box.wing} has no power`;
}

function punchClockHint(game: Game, useKey: string): string {
  const card = nextCard(game);
  if (card) return `[${useKey}] clock ${colleagueOf(card.look).name} out`;
  if (canClockOutSelf(game)) return `[${useKey}] there's one card left. it's yours`;
  const left = countOnDuty(game);
  if (left === 0) return "everybody has gone home";
  return `${left} ${left === 1 ? "person is" : "people are"} still at work`;
}

const PULL_BLOCKS = 8;

/* share: how much of it is done, from 0 to 1. */
function holdHint(useKey: string, action: string, share: number): string {
  if (share <= 0) return `hold [${useKey}]: ${action}`;
  const blocks = Math.min(PULL_BLOCKS, Math.ceil(share * PULL_BLOCKS));
  return `${"■".repeat(blocks)}${"□".repeat(PULL_BLOCKS - blocks)}`;
}

const TEAR_LOOSE = "tear yourself loose";

/* Something has the player. */
function heldHint({ grab, wrapped, stuckToIce }: Game, useKey: string): string | null {
  if (stuckToIce) return holdHint(useKey, "pull yourself off", stuckToIce.tornFor / ICE.tearTime);
  if (grab?.isMeal) return "you're too weak";
  if (grab && grab.letsGoAt === null) {
    return holdHint(useKey, TEAR_LOOSE, grab.tornFor / (grab.by === "night" ? tearTimeOf(grab) : LUNCH.tearTime));
  }
  return wrapped ? holdHint(useKey, "tear it off", wrapped.tornFor / COPY.tearTime) : null;
}

function busHint(game: Game, useKey: string): string | null {
  const ride = game.busRide!;
  if (isOnSeat(game)) return ride.phase === "arrived" ? `[${useKey}] get up` : null;
  if (canGetOff(game)) return `[${useKey}] get off`;
  if (canPressStop(game)) return `[${useKey}] the red button: last stop, please`;
  if (canGreetHim(game)) return `[${useKey}] say hi`;
  return seatInReach(game) ? `[${useKey}] sit down` : null;
}

/* While somebody pulls there's nothing on the screen but her. */
function herRoomHint(game: Game, useKey: string): string | null {
  const question = questionNow(game);
  if (question) return `[${useKey}] ${question}`;
  if (isSitting(game)) return secondsOnBeanbag(game) < HER_ROOM.hintFor ? `[${useKey}] get up` : null;
  if (canSitDown(game)) return `[${useKey}] sit down`;
  if (canPetCat(game)) return `[${useKey}] pet the cat`;
  if (isHoldingPlug(game) || !canHoldPlug(game)) return null;
  return `hold [${useKey}]: ${game.herRoom!.plug === "in" ? "pull the plug" : "put it back"}`;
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
  if (game.special === "morning" || game.herRoom || game.busRide) return null;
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
        <Breath player={player} />
        {player.hasSuit && (
          <span className={game.rope.isTorn ? "line-through opacity-40" : "text-sky-300"}> · rope</span>
        )}
        {player.sudoReady && (
          <span className="text-pink-300"> · [{keyLabel(KEYS.sudo)}] sudo</span>
        )}
      </p>
    </div>
  );
};

const BREATH_BLOCKS = 6;

/* For running, and for everything that is swung. */
const Breath = ({ player: { breath, isOutOfBreath } }: { player: Player }) => {
  const blocks = Math.ceil(breath * BREATH_BLOCKS);
  return (
    <span className={isOutOfBreath ? "text-red-400" : ""}>
      breath {"■".repeat(blocks)}
      {"□".repeat(BREATH_BLOCKS - blocks)}
    </span>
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
  if (game.hiding) return <p className="text-[0.8em] text-muted-foreground">in a locker</p>;
  if (isHunted) return <p className="text-[0.8em] text-red-400">they know you're here</p>;
  if (isSuspected) return <p className="text-[0.8em] text-amber-300">something noticed you</p>;
  if (game.player.crouching) return <p className="text-[0.8em] text-muted-foreground">hidden</p>;
  return null;
};

const Weapons = ({ game }: { game: Game }) => {
  const { player } = game;
  const gun = isGun(player.weapon) ? GUNS[player.weapon] : null;
  return (
    <div className="absolute bottom-[3%] right-[2%] text-right bg-black/60 px-2 py-0.5">
      {gun && (
        <p className="text-foreground">
          <span className="text-[2em] font-bold">{player.hands.loaded[gun.ammo]}</span>
          <span className="text-muted-foreground"> / {player.ammo[gun.ammo]}</span>
        </p>
      )}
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
