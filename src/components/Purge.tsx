/* LEGALLY DISTINCT.exe (called "purge" in the code) on the screen: starts and ends runs, and connects the game (src/game/purge) to the
   canvas, the menus and the user's hands. */

import { useCallback, useEffect, useRef, useState } from "react";
import PurgeHud, { type Announcement } from "@/components/purge/PurgeHud";
import {
  GameOverMenu,
  PauseMenu,
  Settings,
  TitleMenu,
  UpgradeMenu,
} from "@/components/purge/PurgeMenus";
import { loadBestRun, loadMouseSpeed, saveIfBest, saveMouseSpeed } from "@/components/purge/storage";
import { useKeyLabels } from "@/components/purge/useKeyLabels";
import { FLOOR_NAMES } from "@/game/data";
import { moodOf } from "@/game/iswchan";
import { loadMemory } from "@/game/memory";
import { NEXUS_FLOOR, WEAPONS } from "@/game/purge/config";
import { Controls } from "@/game/purge/controls";
import { chooseUpgrade } from "@/game/purge/game";
import { drawMap } from "@/game/purge/mapView";
import { Music } from "@/game/purge/music";
import { drawScene } from "@/game/purge/scene";
import {
  CELL_HEIGHT,
  CELL_WIDTH,
  COLUMNS,
  createFont,
  printScreen,
  ROWS,
  Screen,
} from "@/game/purge/screen";
import { Session } from "@/game/purge/session";
import type { GameEvent, UpgradeId } from "@/game/purge/types";
import { prefersCalm } from "@/lib/calm";
import { isMuted, setMuted, typing } from "@/lib/sfx";

const WIDTH = COLUMNS * CELL_WIDTH;
const HEIGHT = ROWS * CELL_HEIGHT;
const FONT_FAMILY = "'JetBrains Mono', monospace";
const HUD_INTERVAL = 100;
const MAX_FRAME_SECONDS = 0.1;
/* Time to see what happened before the end screen covers it. */
const ENDING_DELAY = 1500;
const ANNOUNCEMENT_DURATION = 3000;

type Phase = "title" | "playing" | "paused" | "upgrade" | "over";

interface PurgeProps {
  onExit: () => void;
}

function createSession(): Session {
  const seed = Math.floor(Math.random() * 2 ** 31);
  const mood = moodOf(loadMemory().affection);
  return new Session(seed, mood, prefersCalm());
}

const Purge = ({ onExit }: PurgeProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controlsRef = useRef<Controls | null>(null);
  const [session, setSession] = useState(createSession);
  const [phase, setPhase] = useState<Phase>("title");
  /* The same as phase, for the listeners that are only added once. */
  const phaseRef = useRef<Phase>("title");
  const [, refreshHud] = useState(0);
  const [line, setLine] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);
  const [mouseSpeed, setMouseSpeed] = useState(loadMouseSpeed);
  const [muted, setMutedState] = useState(isMuted);
  const keyLabel = useKeyLabels();
  const { game } = session;

  const goTo = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const say = useCallback((text: string) => {
    typing(text.length);
    setLine(text);
  }, []);

  const showAnnouncements = useCallback((events: GameEvent[]) => {
    for (const event of events) {
      const text = announcementFor(event);
      if (text) setAnnouncement({ id: Date.now(), ...text });
    }
  }, []);

  useKeyboardAndMouse(canvasRef, controlsRef, phaseRef, goTo);

  useEffect(() => {
    if (controlsRef.current) controlsRef.current.mouseSpeed = mouseSpeed;
  }, [mouseSpeed]);

  /* The game loop. */
  useEffect(() => {
    const context = canvasRef.current!.getContext("2d", { alpha: false })!;
    const image = context.createImageData(WIDTH, HEIGHT);
    const pixels = new Uint32Array(image.data.buffer);
    const screen = new Screen();
    let font = createFont(FONT_FAMILY);
    let frameRequest = 0;
    let previousTime = performance.now();
    let hudUpdatedAt = 0;
    let endedAt: number | null = null;
    void document.fonts.load(`bold 9px ${FONT_FAMILY}`).then(() => {
      font = createFont(FONT_FAMILY);
    });

    const drawFrame = (time: number) => {
      frameRequest = requestAnimationFrame(drawFrame);
      const seconds = Math.min(MAX_FRAME_SECONDS, (time - previousTime) / 1000);
      previousTime = time;
      const controls = controlsRef.current!;

      if (phaseRef.current === "playing") {
        const update = session.update(seconds, (stepSeconds) =>
          controls.readInput(session.game.player, stepSeconds),
        );
        if (update.line) say(update.line);
        showAnnouncements(update.events);
        if (time - hudUpdatedAt > HUD_INTERVAL) {
          hudUpdatedAt = time;
          refreshHud((count) => count + 1);
        }

        if (session.game.status === "choosingUpgrade") {
          goTo("upgrade");
          controls.releaseMouse();
        }
        const isOver = session.game.status === "dead" || session.game.status === "won";
        if (isOver) endedAt ??= time;
        if (endedAt !== null && time - endedAt > ENDING_DELAY) {
          setIsNewBest(saveIfBest(session.game));
          goTo("over");
          controls.releaseMouse();
        }
      }

      drawScene(screen, session.game, session.effects);
      if (phaseRef.current === "playing" && controls.isHeld("Tab")) {
        drawMap(screen, session.game);
      }
      printScreen(screen, font, pixels);
      context.putImageData(image, 0, 0);
    };

    frameRequest = requestAnimationFrame(drawFrame);
    if (import.meta.env.DEV) Object.assign(window, { purgeSession: session });
    return () => cancelAnimationFrame(frameRequest);
  }, [session, goTo, say, showAnnouncements]);

  useEffect(() => {
    if (phase !== "playing" || muted) return;
    const music = new Music();
    music.start(session.game);
    return () => music.stop();
  }, [phase, muted, session]);

  useEffect(() => {
    if (!line) return;
    const readingTime = 2600 + line.length * 45;
    const timer = window.setTimeout(() => setLine(null), readingTime);
    return () => window.clearTimeout(timer);
  }, [line]);

  useEffect(() => {
    if (!announcement) return;
    const timer = window.setTimeout(() => setAnnouncement(null), ANNOUNCEMENT_DURATION);
    return () => window.clearTimeout(timer);
  }, [announcement]);

  /* Keeps the page behind the game from scrolling. */
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  const play = () => {
    controlsRef.current?.clear();
    void controlsRef.current?.captureMouse();
    goTo("playing");
  };

  const start = () => {
    const isFirstRun = phase === "title";
    const next = isFirstRun ? session : createSession();
    next.effects.reducedMotion = prefersCalm(); /* the title screen has the switch */
    setSession(next);
    say(next.voice.greet());
    play();
  };

  const pickUpgrade = (upgrade: UpgradeId) => {
    chooseUpgrade(game, upgrade);
    play();
  };

  const toggleSound = () => {
    setMuted(!muted);
    setMutedState(!muted);
  };

  const changeMouseSpeed = (speed: number) => {
    saveMouseSpeed(speed);
    setMouseSpeed(speed);
  };

  const settings = (
    <Settings
      mouseSpeed={mouseSpeed}
      onMouseSpeed={changeMouseSpeed}
      muted={muted}
      onToggleSound={toggleSound}
    />
  );
  const showHud = phase === "playing" || phase === "paused";

  return (
    <div
      className="fixed inset-0 z-50 bg-black flex items-center justify-center font-mono select-none"
      onContextMenu={(event) => event.preventDefault()}
    >
      <div
        className="relative"
        style={{
          width: `min(100vw, calc(100dvh * ${WIDTH / HEIGHT}))`,
          aspectRatio: `${WIDTH} / ${HEIGHT}`,
        }}
      >
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          className="block w-full h-full"
          aria-label="LEGALLY DISTINCT.exe"
          onClick={() => {
            const controls = controlsRef.current;
            if (phase === "playing" && !controls?.hasMouse()) void controls?.captureMouse();
          }}
        />
        {showHud && (
          <PurgeHud game={game} line={line} announcement={announcement} keyLabel={keyLabel} />
        )}
        {phase === "title" && (
          <TitleMenu
            best={loadBestRun()}
            keyLabel={keyLabel}
            settings={settings}
            onStart={start}
            onExit={onExit}
          />
        )}
        {phase === "paused" && <PauseMenu settings={settings} onResume={play} onExit={onExit} />}
        {phase === "upgrade" && (
          <UpgradeMenu choices={game.upgradeChoices} onChoose={pickUpgrade} />
        )}
        {phase === "over" && (
          <GameOverMenu
            game={game}
            line={line}
            isNewBest={isNewBest}
            onRestart={start}
            onExit={onExit}
          />
        )}
      </div>
    </div>
  );
};

/* Listens to the keyboard and mouse, and pauses when the user presses Escape or leaves the page. */
function useKeyboardAndMouse(
  canvasRef: React.RefObject<HTMLCanvasElement>,
  controlsRef: React.MutableRefObject<Controls | null>,
  phaseRef: React.MutableRefObject<Phase>,
  goTo: (phase: Phase) => void,
) {
  useEffect(() => {
    const isPlaying = () => phaseRef.current === "playing";
    const controls = new Controls(canvasRef.current!, isPlaying);
    controls.mouseSpeed = loadMouseSpeed();
    controls.attach();
    controlsRef.current = controls;

    let hadMouse = false;
    const pause = () => {
      if (isPlaying()) goTo("paused");
    };
    const onMouseCaptureChange = () => {
      const hasMouse = controls.hasMouse();
      if (hadMouse && !hasMouse) pause();
      hadMouse = hasMouse;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Escape") pause();
    };

    const removal = new AbortController();
    const { signal } = removal;
    document.addEventListener("pointerlockchange", onMouseCaptureChange, { signal });
    window.addEventListener("keydown", onKeyDown, { signal });
    window.addEventListener("blur", pause, { signal });
    return () => {
      removal.abort();
      controls.detach();
    };
  }, [canvasRef, controlsRef, phaseRef, goTo]);
}

function announcementFor(event: GameEvent): Omit<Announcement, "id"> | null {
  if (event.type === "floorEntered") {
    const isLastFloor = event.floor === NEXUS_FLOOR;
    const subtitle = isLastFloor ? "one dog" : "find the fuses, then the lift";
    return { title: FLOOR_NAMES[event.floor], subtitle };
  }
  if (event.type === "waveComes" && event.size > 3) {
    return { title: "THEY HEARD THAT", subtitle: `${event.size} of them are on their way` };
  }
  if (event.type === "pickup" && event.newWeapon) {
    const { name, description } = WEAPONS[event.newWeapon];
    return { title: name, subtitle: description };
  }
  return null;
}

export default Purge;
