import { useEffect, type ReactNode } from "react";
import PhotosensitivityWarning from "@/components/PhotosensitivityWarning";
import { UPGRADES } from "@/game/purge/config";
import { KEYS } from "@/game/purge/controls";
import type { DayOffChoice } from "@/game/purge/dayOff";
import { houseOf } from "@/game/purge/flats";
import { visitedFlat } from "@/game/purge/indoors";
import { HELPLINES, STORIES, STORY_TITLES, type Story } from "@/game/purge/novella";
import type { Place } from "@/game/purge/savedRun";
import type { Game, SpecialFloor, UpgradeId } from "@/game/purge/types";
import { formatTime } from "./PurgeHud";
import { MOUSE_SPEED, type BestRun } from "./storage";

const PRIMARY_BUTTON =
  "border border-primary px-4 py-2 text-primary hover:bg-primary hover:text-primary-foreground";
const SECONDARY_BUTTON =
  "border border-border px-4 py-2 text-muted-foreground hover:border-primary hover:text-primary";

interface SettingsProps {
  mouseSpeed: number;
  onMouseSpeed: (speed: number) => void;
  muted: boolean;
  onToggleSound: () => void;
}

export const Settings = ({ mouseSpeed, onMouseSpeed, muted, onToggleSound }: SettingsProps) => (
  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
    <label className="flex items-center gap-2">
      mouse speed
      <input
        type="range"
        {...MOUSE_SPEED}
        value={mouseSpeed}
        onChange={(event) => onMouseSpeed(Number(event.target.value))}
        className="accent-primary w-32"
      />
      {mouseSpeed.toFixed(1)}
    </label>
    <button onClick={onToggleSound} className="hover:text-primary">
      sound: {muted ? "off" : "on"}
    </button>
  </div>
);

const Overlay = ({ children }: { children: ReactNode }) => (
  <div className="game-log-scroll fixed inset-0 bg-black/80 overflow-y-auto">
    <div className="min-h-full flex flex-col items-center justify-center gap-4 text-center p-6">
      {children}
    </div>
  </div>
);

/* The special floors have no number. */
const PLACE_NAMES: Record<SpecialFloor, string> = {
  lift: "the lift",
  shaft: "the bridge",
  snow: "outside",
  panelki: "the courtyard",
  quiet: "the quiet floor",
  duel: "a dark room",
  archive: "the archive",
  meeting: "the meeting room",
  morning: "the way home",
};

function nameOf({ floor, special }: Place): string {
  return special ? PLACE_NAMES[special] : `floor ${floor + 1}`;
}

const CHOICES = [
  { everybodyDies: false, label: "everybody lives" },
  { everybodyDies: true, label: "everybody dies" },
];

interface DayOffPanelProps extends DayOffChoice {
  onChange: (everybodyDies: boolean) => void;
}

/* Only shows up for whoever knows the word, and that word is also its title. */
const DayOffPanel = ({ word, everybodyDies, onChange }: DayOffPanelProps) => (
  <div className="border-2 border-pink-400 bg-pink-950/40 px-4 py-3">
    <p className="text-xl font-bold uppercase text-pink-300">{word}</p>
    <p className="text-sm text-pink-200">
      Almost nobody came to work today. If you fall, somebody puts you back.
    </p>
    <div className="mt-2 flex gap-3" role="radiogroup" aria-label="Who survives">
      {CHOICES.map((choice) => {
        const isChosen = choice.everybodyDies === everybodyDies;
        const color = isChosen ? "border-pink-300 bg-pink-300 text-black" : "border-pink-800 text-pink-300";
        return (
          <button
            key={choice.label}
            role="radio"
            aria-checked={isChosen}
            onClick={() => onChange(choice.everybodyDies)}
            className={`border px-3 py-1 text-sm ${color}`}
          >
            {choice.label}
          </button>
        );
      })}
    </div>
  </div>
);

interface TitleMenuProps {
  best: BestRun | null;
  /* Where the last run was left. */
  saved: Place | null;
  /* Null as long as nobody has typed the secret word. */
  dayOff: DayOffChoice | null;
  onDayOffChange: (everybodyDies: boolean) => void;
  found: Story[];
  keyLabel: (code: string) => string;
  settings: ReactNode;
  onStart: () => void;
  onCarryOn: () => void;
  onIntro: () => void;
  onExit: () => void;
}

export const TitleMenu = (props: TitleMenuProps) => {
  const { best, saved, found, keyLabel, settings, onStart, onCarryOn, onIntro, onExit } = props;
  const { dayOff, onDayOffChange } = props;
  const walkKeys = [KEYS.forward, KEYS.left, KEYS.back, KEYS.right].map(keyLabel).join("");
  const controls = [
    [walkKeys, "run"],
    ["mouse", "look around, up and down too"],
    ["space", "jump. onto tables, crates, whatever"],
    ["shift", "dash, also in the air. nothing can hit you while you do"],
    [keyLabel(KEYS.crouch), "hold to sneak. on a snowy slope: slide"],
    ["left click", "attack (or enter)"],
    ["right click", `ethernet hook, hold it (or ${keyLabel(KEYS.hook)}). also grabs robots`],
    [keyLabel(KEYS.throwBlade), "throw the blade. it comes back"],
    [keyLabel(KEYS.torch), "flashlight. the battery runs out, and they see it too"],
    [keyLabel(KEYS.use), "open lockers, type on terminals, answer phones"],
    ["1-4 / wheel", "weapons"],
    [keyLabel(KEYS.sudo), "sudo rm -rf. once per floor"],
    ["tab", "map"],
  ];

  return (
    <div className="game-log-scroll fixed inset-0 bg-black/70 overflow-y-auto">
      <div className="min-h-full flex flex-col justify-center gap-3 px-[5%] py-3 max-w-5xl mx-auto">
        <div>
          <h1 className="text-4xl md:text-6xl font-bold text-primary">LEGALLY DISTINCT.exe</h1>
          <p className="mt-2 w-fit border border-amber-400 px-2 text-sm font-bold text-amber-300">
            PROTOTYPE
          </p>
          <p className="text-muted-foreground text-xs mt-1">
            Any resemblance to other games about shooting things in hallways is a coincidence. Ask
            our lawyer. (We don't have a lawyer.)
          </p>
          <p className="text-foreground mt-2">
            The power is out and the robots still do their rounds. Find the fuses, get the lift
            running, go down. Don't look down. Kill things in creative ways, she likes that.
          </p>
          <p className="text-pink-300 text-sm mt-1">
            [ISW-Chan] if one hasn't seen you yet, one good swing is enough. so be quiet.
          </p>
        </div>
        <PhotosensitivityWarning />
        {dayOff && <DayOffPanel {...dayOff} onChange={onDayOffChange} />}
        <div className="flex flex-wrap gap-3">
          {saved && (
            <button autoFocus onClick={onCarryOn} className={PRIMARY_BUTTON}>
              Carry on: {nameOf(saved)}
            </button>
          )}
          <button autoFocus={!saved} onClick={onStart} className={saved ? SECONDARY_BUTTON : PRIMARY_BUTTON}>
            {saved ? "Start over" : "Start"}
          </button>
          <button onClick={onIntro} className={SECONDARY_BUTTON}>
            Watch the intro
          </button>
          <button onClick={onExit} className={SECONDARY_BUTTON}>
            Back to the terminal
          </button>
        </div>
        <dl className="grid grid-cols-[auto_1fr] lg:grid-cols-[auto_1fr_auto_1fr] gap-x-5 gap-y-1 text-sm">
          {controls.map(([keys, action]) => (
            <div key={keys} className="contents">
              <dt className="text-primary">{keys}</dt>
              <dd className="text-muted-foreground">{action}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-col gap-1">
          {settings}
          {best && (
            <p className="text-xs text-muted-foreground">
              your best: {best.score.toLocaleString("en")} ·{" "}
              {best.won ? "finished" : `floor ${best.floor + 1}`} · {formatTime(best.seconds)}
            </p>
          )}
          {found.length > 0 && <FoundEndings found={found} />}
        </div>
      </div>
    </div>
  );
};

/* Only once there is one, so nobody knows beforehand that there are more. */
const FoundEndings = ({ found }: { found: Story[] }) => (
  <p className="text-xs text-muted-foreground">
    endings, {found.length} of {STORIES.length}:{" "}
    {STORIES.map((ending) => (found.includes(ending) ? STORY_TITLES[ending] : "???")).join(" · ")}
  </p>
);

interface PauseMenuProps {
  settings: ReactNode;
  onResume: () => void;
  onExit: () => void;
}

export const PauseMenu = ({ settings, onResume, onExit }: PauseMenuProps) => (
  <Overlay>
    <p className="text-2xl text-foreground">paused</p>
    <p className="text-sm text-muted-foreground">
      Every lift saves the run. If you quit, you start this floor again. If you die, it's gone.
    </p>
    <div className="flex gap-3">
      <button autoFocus onClick={onResume} className={PRIMARY_BUTTON}>
        Carry on
      </button>
      <button onClick={onExit} className={SECONDARY_BUTTON}>
        Quit
      </button>
    </div>
    {settings}
  </Overlay>
);

interface UpgradeMenuProps {
  choices: UpgradeId[];
  onChoose: (upgrade: UpgradeId) => void;
}

/* No button is focused here or on the end screen: someone still pressing space or enter from the
   fight would choose something by accident. */
export const UpgradeMenu = ({ choices, onChoose }: UpgradeMenuProps) => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const upgrade = choices.find((_, index) => event.code === `Digit${index + 1}`);
      if (upgrade) onChoose(upgrade);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [choices, onChoose]);

  return (
    <Overlay>
      <h2 className="text-2xl text-foreground">the lift goes down</h2>
      <p className="text-sm text-muted-foreground">
        Somebody left things in here. Take one (click, or press 1, 2 or 3).
      </p>
      <div className="grid gap-3 md:grid-cols-3 w-full max-w-3xl">
        {choices.map((upgrade, index) => (
          <button
            key={upgrade}
            onClick={() => onChoose(upgrade)}
            className="border border-border p-4 text-left hover:border-primary"
          >
            <span className="block text-primary">
              {index + 1}. {UPGRADES[upgrade].name}
            </span>
            <span className="block mt-1 text-sm text-muted-foreground">
              {UPGRADES[upgrade].effect}
            </span>
          </button>
        ))}
      </div>
    </Overlay>
  );
};

interface GameOverMenuProps {
  game: Game;
  line: string | null;
  isNewBest: boolean;
  /* The slideshow that the player has just seen, if they saw all of it. */
  seenStory: Story | null;
  onRestart: () => void;
  onExit: () => void;
}

export const GameOverMenu = (props: GameOverMenuProps) => {
  const { game, line, isNewBest, seenStory, onRestart, onExit } = props;
  const helpline = seenStory && HELPLINES[seenStory];
  const { title, description } = seenStory ? { title: STORY_TITLES[seenStory] } : describeEnding(game);
  /* Nobody gets points for these, and ISW-Chan has nothing to say about them. */
  const isOnlyTitle = seenStory === "glass" || game.ending === "alone";
  const winColor = isOnlyTitle ? "text-slate-300" : "text-primary";
  const titleColor = game.status === "won" ? winColor : "text-red-400";
  return (
    <Overlay>
      <h2 className={`text-4xl font-bold ${titleColor}`}>{title}</h2>
      {description && <p className="max-w-2xl text-foreground">{description}</p>}
      {!isOnlyTitle && <Score game={game} line={line} isNewBest={isNewBest} />}
      <div className="flex gap-3">
        <button onClick={onRestart} className={PRIMARY_BUTTON}>
          Again
        </button>
        <button onClick={onExit} className={SECONDARY_BUTTON}>
          Back to the terminal
        </button>
      </div>
      {helpline && <p className="max-w-2xl text-xs text-muted-foreground">{helpline}</p>}
    </Overlay>
  );
};

const Score = ({ game, line, isNewBest }: Pick<GameOverMenuProps, "game" | "line" | "isNewBest">) => (
  <>
    {line && !line.startsWith("[") && (
      <p className="text-pink-300 text-sm">[ISW-Chan] {line}</p>
    )}
    <p className="text-3xl">
      {game.score.toLocaleString("en")}
      {isNewBest && <span className="text-amber-300 text-base"> your best yet</span>}
    </p>
    <p className="text-sm text-muted-foreground">
      robots broken: {game.kills}, never saw you: {game.silentKills} · {formatTime(game.time)}
    </p>
    {game.shotsFired > 0 && (
      <p className="text-sm text-muted-foreground">
        you hit {accuracyOf(game)}% of your shots.{" "}
        <span className="text-pink-300">{judgeAccuracy(accuracyOf(game))}</span>
      </p>
    )}
  </>
);

function accuracyOf({ shotsHit, shotsFired }: Game): number {
  return Math.round((shotsHit / shotsFired) * 100);
}

function judgeAccuracy(percentage: number): string {
  if (percentage < 25) return "[ISW-Chan] that's not a score. that's a cry for help.";
  if (percentage < 45) return "[ISW-Chan] the walls send their regards.";
  if (percentage < 65) return "[ISW-Chan] mediocre. consistent, though.";
  if (percentage < 85) return "[ISW-Chan] fine. FINE. you can aim. happy?";
  return "[ISW-Chan] show me your hands. are you a robot?";
}

interface EndingText {
  title: string;
  description?: string;
}

/* The floors between the numbered ones have names. */
const PLACES: Partial<Record<SpecialFloor, string>> = {
  lift: "between two floors",
  shaft: "on the way down",
  snow: "in the snow",
  panelki: "in the courtyard",
  archive: "in the archive",
};

function placeOfDeath(game: Game): string {
  const { special, floor, panelki } = game;
  if (game.bodyFall?.isThrown) return "on the street";
  if (visitedFlat(game)) return "in somebody else's kitchen";
  if (panelki && panelki.basement !== null) return "in somebody else's basement";
  if (panelki && panelki.stairwell !== null) return `on the stairs of house ${houseOf(panelki.stairwell) + 1}`;
  const name = special ? PLACES[special] : undefined;
  return name ?? `on floor ${floor + 1}`;
}

function describeEnding(game: Game): EndingText {
  /* The slideshow was skipped. */
  if (game.status === "won") return { title: game.ending === "stayed" ? STORY_TITLES.stayed : "home" };
  const place = placeOfDeath(game);
  if (game.wayUp) {
    const description = `${game.killer} got you ${place}, on the way out. You were going home.`;
    return { title: "almost", description };
  }
  const again = game.day > 1 ? " It's 13:37 again." : "";
  return { title: "lights out", description: `${game.killer} got you ${place}.${again}` };
}
