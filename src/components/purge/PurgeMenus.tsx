import { useEffect, type ReactNode } from "react";
import PhotosensitivityWarning from "@/components/PhotosensitivityWarning";
import { UPGRADES } from "@/game/purge/config";
import { KEYS } from "@/game/purge/controls";
import type { Game, UpgradeId } from "@/game/purge/types";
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

interface TitleMenuProps {
  best: BestRun | null;
  keyLabel: (code: string) => string;
  settings: ReactNode;
  onStart: () => void;
  onExit: () => void;
}

export const TitleMenu = ({ best, keyLabel, settings, onStart, onExit }: TitleMenuProps) => {
  const walkKeys = [KEYS.forward, KEYS.left, KEYS.back, KEYS.right].map(keyLabel).join("");
  const controls = [
    [walkKeys, "run"],
    ["mouse", "look around, up and down too"],
    ["space", "jump. onto tables, crates, whatever"],
    ["shift", "dash, also in the air. nothing can hit you while you do"],
    [keyLabel(KEYS.crouch), "hold to sneak. no footsteps"],
    ["left click", "attack (or enter)"],
    ["right click", `throw the blade (or ${keyLabel(KEYS.throwBlade)})`],
    [keyLabel(KEYS.torch), "flashlight. the battery runs out, and they see it too"],
    [keyLabel(KEYS.use), "open lockers"],
    ["1-4 / wheel", "weapons"],
    [keyLabel(KEYS.sudo), "sudo rm -rf. once per floor"],
    ["tab", "map"],
  ];

  return (
    <div className="game-log-scroll fixed inset-0 bg-black/70 overflow-y-auto">
      <div className="min-h-full flex flex-col justify-center gap-4 p-[5%] max-w-3xl mx-auto">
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
            running, go down. Shoot the cameras before they see you.
          </p>
          <p className="text-pink-300 text-sm mt-1">
            [ISW-Chan] if one hasn't seen you yet, one good swing is enough. so be quiet.
          </p>
        </div>
        <PhotosensitivityWarning />
        <div className="flex flex-wrap gap-3">
          <button autoFocus onClick={onStart} className={PRIMARY_BUTTON}>
            Start
          </button>
          <button onClick={onExit} className={SECONDARY_BUTTON}>
            Back to the terminal
          </button>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
          {controls.map(([keys, action]) => (
            <div key={keys} className="contents">
              <dt className="text-primary">{keys}</dt>
              <dd className="text-muted-foreground">{action}</dd>
            </div>
          ))}
        </dl>
        {settings}
        {best && (
          <p className="text-xs text-muted-foreground">
            your best: {best.score.toLocaleString("en")} ·{" "}
            {best.won ? "finished" : `floor ${best.floor + 1}`} · {formatTime(best.seconds)}
          </p>
        )}
      </div>
    </div>
  );
};

interface PauseMenuProps {
  settings: ReactNode;
  onResume: () => void;
  onExit: () => void;
}

export const PauseMenu = ({ settings, onResume, onExit }: PauseMenuProps) => (
  <Overlay>
    <p className="text-2xl text-foreground">paused</p>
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
  onRestart: () => void;
  onExit: () => void;
}

export const GameOverMenu = ({ game, line, isNewBest, onRestart, onExit }: GameOverMenuProps) => {
  const { title, description } = describeEnding(game);
  const titleColor = game.status === "won" ? "text-primary" : "text-red-400";
  return (
    <Overlay>
      <h2 className={`text-4xl font-bold ${titleColor}`}>{title}</h2>
      <p className="text-foreground">{description}</p>
      {line && <p className="text-pink-300 text-sm">[ISW-Chan] {line}</p>}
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
      <div className="flex gap-3">
        <button onClick={onRestart} className={PRIMARY_BUTTON}>
          Again
        </button>
        <button onClick={onExit} className={SECONDARY_BUTTON}>
          Back to the terminal
        </button>
      </div>
    </Overlay>
  );
};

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

function describeEnding(game: Game): { title: string; description: string } {
  if (game.status !== "won") {
    return {
      title: "lights out",
      description: `${game.killer} got you on floor ${game.floor + 1}.`,
    };
  }
  if (game.sparedNexus) {
    return {
      title: "good boy",
      description: "NEXUS is asleep on your foot. You're going to be here a while.",
    };
  }
  return { title: "purged", description: "It's very quiet down here now." };
}
