/* LEGALLY DISTINCT.exe (called "purge" in the code) on the screen: starts and ends runs, and
   connects the game (src/game/purge) to the canvas, the menus and the user's hands. */

import { useCallback, useEffect, useRef, useState } from "react";
import Novella from "@/components/purge/Novella";
import { preloadPictures } from "@/components/purge/novellaPictures";
import PurgeHud, { type Announcement } from "@/components/purge/PurgeHud";
import PurgeIntro from "@/components/purge/PurgeIntro";
import PurgeOpening from "@/components/purge/PurgeOpening";
import {
  GameOverMenu,
  PauseMenu,
  Settings,
  TitleMenu,
  UpgradeMenu,
} from "@/components/purge/PurgeMenus";
import {
  forgetRun,
  hasSeenIntro,
  hasSeenOpening,
  isInTheIce,
  loadBestRun,
  loadClosedTab,
  loadFoundEndings,
  loadLastEnding,
  loadMouseSpeed,
  loadDiary,
  loadRun,
  loadYesterday,
  loadBusTime,
  rememberFound,
  saveBusTime,
  rememberIntro,
  rememberOpening,
  rememberIce,
  saveDiary,
  saveClosedTab,
  saveIfBest,
  saveLastEnding,
  saveMouseSpeed,
  saveRun,
  saveYesterday,
} from "@/components/purge/storage";
import { handleTypingKey, isTyping } from "@/components/purge/typingKeys";
import { useKeyLabels } from "@/components/purge/useKeyLabels";
import { FLOOR_NAMES } from "@/game/data";
import { moodOf } from "@/game/iswchan";
import { loadMemory } from "@/game/memory";
import { ACHIEVEMENTS, loadAchievements, rememberAchievement } from "@/game/purge/achievements";
import { isCanteen } from "@/game/purge/canteen";
import { NEXUS_FLOOR, WEAPONS } from "@/game/purge/config";
import { Controls } from "@/game/purge/controls";
import { welcomeBack } from "@/game/purge/closedTab";
import { isOver } from "@/game/purge/dying";
import { IN_THE_OPENING, prepareBodies } from "@/game/purge/bodiesReady";
import { chooseUpgrade, createGame } from "@/game/purge/game";
import { Pace } from "@/game/purge/hurrying";
import { INTRO_SPEED, introInput, setUpIntroScene } from "@/game/purge/introScene";
import { dayOffGreeting, takeDayOff, type DayOffChoice } from "@/game/purge/dayOff";
import { isSecretWord, rememberTyping } from "@/game/purge/secretWord";
import { playTone } from "@/game/purge/audio";
import { drawMap } from "@/game/purge/mapView";
import { Music } from "@/game/purge/music";
import {
  novellaFacts,
  storiesAhead,
  storyOf,
  type NovellaFacts,
  type Slideshow,
  type Story,
} from "@/game/purge/novella";
import { Opening } from "@/game/purge/opening";
import { arriveThrough } from "@/game/purge/passage";
import { isPeaceful } from "@/game/purge/peace";
import { secondsToRead } from "@/game/purge/quietFloor";
import { carryOn, placeInSave } from "@/game/purge/savedRun";
import { drawScene } from "@/game/purge/scene";
import {
  CELL_HEIGHT,
  CELL_WIDTH,
  COLUMNS,
  createFont,
  FONT_FAMILY,
  printScreen,
  ROWS,
  Screen,
} from "@/game/purge/screen";
import { Session } from "@/game/purge/session";
import { findShortcut, takeShortcut } from "@/game/purge/shortcut";
import type { Game, GameEvent, UpgradeId } from "@/game/purge/types";
import { WindSound } from "@/game/purge/windSound";
import { prefersCalm } from "@/lib/calm";
import { HELPDESK_FLOOR } from "@/game/purge/helpdeskConfig";
import { isMuted, setMuted, typing } from "@/lib/sfx";

const WIDTH = COLUMNS * CELL_WIDTH;
const HEIGHT = ROWS * CELL_HEIGHT;
const HUD_INTERVAL = 100;
const MAX_FRAME_SECONDS = 0.1;
/* In milliseconds: how often the picture behind a menu is drawn, and how long a picture stays at least. */
const STILL_INTERVAL = 250;
const SHORTEST_FRAME = 9;
/* Time to see what happened before the end screen covers it. */
const ENDING_DELAY = 1500;
const ANNOUNCEMENT_DURATION = 3000;
/* Seconds that ISW-Chan gets to say hello to somebody who comes back. */
const GREETING_TIME = 5.5;

/* intro is the text that gets cut in half, opening is the fall before the first run, and novella is the slideshow at the
   end. */
type Phase = "intro" | "title" | "opening" | "playing" | "paused" | "upgrade" | "novella" | "over";

interface PurgeProps {
  onExit: () => void;
}

function createSession(): Session {
  const lastEnding = loadLastEnding();
  /* Whoever stayed gets the same day again. */
  const seed = lastEnding?.seed ?? Math.floor(Math.random() * 2 ** 31);
  const mood = moodOf(loadMemory().affection);
  const knowsHerName = loadFoundEndings().includes("glass");
  const game = createGame(seed, 0, mood, loadYesterday(), lastEnding, knowsHerName);
  game.isInTheIce = isInTheIce();
  game.busDueAt = loadBusTime();
  const session = new Session(game, prefersCalm(), lastEnding);
  const shortcut = findShortcut(window.location);
  if (shortcut) takeShortcut(session.game, shortcut);
  return session;
}

/* The run from the last visit. Null if there is none, or if it can't be used any more. */
function loadSession(): Session | null {
  const save = loadRun();
  const game = save && carryOn(save, loadYesterday());
  if (!game) return null;
  /* It comes when it comes, whatever was saved back then. */
  game.busDueAt = loadBusTime();
  return new Session(game, prefersCalm());
}

/* The room behind the text of the intro. */
function createIntroSession(): Session {
  const session = new Session(createGame(1), prefersCalm());
  setUpIntroScene(session.game);
  return session;
}

const Purge = ({ onExit }: PurgeProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controlsRef = useRef<Controls | null>(null);
  const [firstPhase] = useState<Phase>(() => (hasSeenIntro() ? "title" : "intro"));
  const [session, setSession] = useState(() => {
    return firstPhase === "intro" ? createIntroSession() : createSession();
  });
  const [phase, setPhase] = useState<Phase>(firstPhase);
  /* The same as phase, for the listeners that are only added once. */
  const phaseRef = useRef<Phase>(firstPhase);
  /* Whether the text of the intro has been cut, so the room behind it can move. */
  const isCutRef = useRef(false);
  /* The opening, and what happens when it's over. */
  const openingRef = useRef<{ show: Opening; then: () => void } | null>(null);
  /* Whoever asks for the intro on the title screen gets both. */
  const isRewatchingRef = useRef(false);
  const [, refreshHud] = useState(0);
  const [line, setLine] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);
  /* The slideshow, and which one the player has just seen all of. */
  const [novella, setNovella] = useState<{ story: Slideshow; facts: NovellaFacts } | null>(null);
  const [seenStory, setSeenStory] = useState<Story | null>(null);
  const [mouseSpeed, setMouseSpeed] = useState(loadMouseSpeed);
  const [muted, setMutedState] = useState(isMuted);
  /* Easy Mode, for whoever has typed the word. */
  const [dayOff, setDayOff] = useState<DayOffChoice | null>(null);
  const typedRef = useRef("");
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

  const showAnnouncements = useCallback((events: GameEvent[], day: number) => {
    for (const event of events) {
      /* Only the first time. */
      const isOldNews = event.type === "achievement" && !rememberAchievement(event.id);
      const text = isOldNews ? null : announcementFor(event, day);
      if (text) setAnnouncement({ id: Date.now(), ...text });
    }
  }, []);

  /* The current game, for the same listeners. */
  const gameRef = useRef(game);
  gameRef.current = game;
  const endOpening = useCallback(() => {
    if (phaseRef.current !== "opening" || !openingRef.current) return;
    const { show, then } = openingRef.current;
    openingRef.current = null;
    show.stop();
    rememberOpening();
    then();
  }, []);
  useEffect(() => () => openingRef.current?.show.stop(), []);
  useKeyboardAndMouse(gameRef, canvasRef, controlsRef, phaseRef, goTo, endOpening);

  useEffect(() => {
    if (controlsRef.current) controlsRef.current.mouseSpeed = mouseSpeed;
  }, [mouseSpeed]);

  /* The first monsters are photographed while the title is still on the screen. */
  useEffect(() => prepareBodies(0, hasSeenOpening() ? [] : IN_THE_OPENING), []);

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
    /* When the last picture was drawn, and what for. */
    const drawn = { at: 0, phase: phaseRef.current };
    const pace = new Pace();
    void document.fonts.load(`bold 9px ${FONT_FAMILY}`).then(() => {
      font = createFont(FONT_FAMILY);
    });

    const drawFrame = (time: number) => {
      frameRequest = requestAnimationFrame(drawFrame);
      const seconds = Math.min(MAX_FRAME_SECONDS, (time - previousTime) / 1000);
      previousTime = time;
      const controls = controlsRef.current!;
      let hasMoved = false;

      if (phaseRef.current === "intro" && isCutRef.current) {
        hasMoved = true;
        session.update(seconds * INTRO_SPEED, () => introInput(session.game));
      }
      const opening = openingRef.current?.show;
      if (opening) {
        hasMoved = time - drawn.at > SHORTEST_FRAME;
        opening.advance(seconds);
        if (time - hudUpdatedAt > HUD_INTERVAL) {
          hudUpdatedAt = time;
          refreshHud((count) => count + 1);
        }
        /* On the way back to the title screen nobody needs to wait for the doors. */
        const isDone = isRewatchingRef.current ? opening.isAtTheTop : opening.isOver;
        if (isDone) endOpening();
      }
      if (phaseRef.current === "playing") {
        const update = session.update(seconds, (stepSeconds) =>
          controls.readInput(session.game.player, stepSeconds),
        );
        hasMoved = update.hasMoved;
        if (update.line) say(update.line);
        showAnnouncements(update.events, session.game.day);
        keepRun(session.game, update.events);
        /* The walk home is long enough to load the pictures of the endings. */
        const isMorning = (event: GameEvent) => {
          return event.type === "specialFloorEntered" && event.special === "morning";
        };
        if (update.events.some(isMorning)) {
          const stories = storiesAhead(session.game, loadFoundEndings());
          preloadPictures(stories, novellaFacts(session.game));
        }
        if (time - hudUpdatedAt > HUD_INTERVAL) {
          hudUpdatedAt = time;
          refreshHud((count) => count + 1);
        }

        if (session.game.status === "choosingUpgrade") {
          goTo("upgrade");
          controls.releaseMouse();
        }
        if (session.game.status === "won") endedAt ??= time;
        const hasWon = endedAt !== null && time - endedAt > ENDING_DELAY;
        /* Whoever dies falls over first, however slow the computer is. */
        const fall = session.game.bodyFall;
        const hasFallen = fall !== null && isOver(fall);
        if (hasWon || hasFallen) {
          setIsNewBest(saveIfBest(session.game));
          saveYesterday(session.game);
          saveLastEnding(session.game);
          /* This one has no slideshow, so there's nothing left to see. */
          const isUnplugged = session.game.ending === "unplugged";
          if (isUnplugged) rememberFound("unplugged");
          setSeenStory(isUnplugged ? "unplugged" : null);
          const story = storyOf(session.game, loadFoundEndings());
          if (story) setNovella({ story, facts: novellaFacts(session.game) });
          goTo(story ? "novella" : "over");
          controls.releaseMouse();
        }
      }

      /* The slideshow covers everything, and it has a film of its own. */
      if (phaseRef.current === "novella") return;
      /* On a menu nothing moves, and during the game not as often as some screens want a new picture. */
      const isNew = hasMoved || drawn.phase !== phaseRef.current || time - drawn.at > STILL_INTERVAL;
      if (!isNew) return;
      Object.assign(drawn, { at: time, phase: phaseRef.current });
      const startedAt = performance.now();
      session.effects.isHurried = pace.isHurried;
      if (opening && !opening.isAtTheTop) opening.draw(screen);
      else drawScene(screen, session.game, session.effects);
      if (phaseRef.current === "playing" && controls.isHeld("Tab")) {
        drawMap(screen, session.game);
      }
      printScreen(screen, font, pixels);
      context.putImageData(image, 0, 0);
      pace.add(performance.now() - startedAt);
    };

    frameRequest = requestAnimationFrame(drawFrame);
    if (import.meta.env.DEV) Object.assign(window, { purgeSession: session });
    return () => cancelAnimationFrame(frameRequest);
  }, [session, goTo, say, showAnnouncements, endOpening]);

  useEffect(() => {
    if (phase !== "playing" || muted) return;
    const music = new Music();
    const wind = new WindSound();
    music.start(session.game);
    wind.start(session.game);
    return () => {
      music.stop();
      wind.stop();
    };
  }, [phase, muted, session]);

  useEffect(() => {
    if (!line) return;
    const isStory = isPeaceful(session.game);
    const readingTime = isStory ? secondsToRead(line) * 1000 : 2600 + line.length * 45;
    const timer = window.setTimeout(() => setLine(null), readingTime);
    return () => window.clearTimeout(timer);
  }, [line, session]);

  useEffect(() => {
    if (!announcement) return;
    const timer = window.setTimeout(() => setAnnouncement(null), ANNOUNCEMENT_DURATION);
    return () => window.clearTimeout(timer);
  }, [announcement]);

  /* When the player leaves in the middle of a floor. */
  useEffect(() => {
    if (phase !== "playing" && phase !== "paused") return;
    const remember = () => {
      saveDiary(session.game);
      saveClosedTab(session.game);
    };
    window.addEventListener("pagehide", remember);
    return () => window.removeEventListener("pagehide", remember);
  }, [phase, session]);

  const quit = () => {
    saveDiary(session.game);
    saveClosedTab(session.game);
    onExit();
  };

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

  const continueRun = () => {
    const saved = loadSession();
    if (!saved) {
      start();
      return;
    }
    if (dayOff) takeDayOff(saved.game, dayOff);
    const greeting = welcomeBack(saved.game, loadClosedTab(), Date.now());
    setSession(saved);
    if (greeting) {
      say(greeting);
      saved.waitsBeforeTalking = GREETING_TIME;
    }
    play();
  };

  const start = () => {
    forgetRun();
    const isFirstRun = phase === "title";
    const next = isFirstRun ? session : createSession();
    next.effects.reducedMotion = prefersCalm(); /* the title screen has the switch */
    setSession(next);
    if (dayOff) takeDayOff(next.game, dayOff);
    const begin = () => {
      say(dayOff ? dayOffGreeting(dayOff) : next.voice.greet(next.lastEnding));
      play();
    };
    if (hasSeenOpening() || findShortcut(window.location)) {
      if (phase === "novella") arriveThrough(next.game, "dark");
      begin();
      return;
    }
    /* The same doors that shut at the end of the opening. */
    arriveThrough(next.game, "lift");
    /* Later there is no click any more, and browsers want one for this. */
    void controlsRef.current?.captureMouse();
    playOpening(begin);
  };

  const startRef = useRef(start);
  startRef.current = start;

  const playOpening = (then: () => void) => {
    openingRef.current = { show: new Opening(prefersCalm()), then };
    goTo("opening");
  };

  const watchIntro = () => {
    isCutRef.current = false;
    isRewatchingRef.current = true;
    setSession(createIntroSession());
    goTo("intro");
  };

  const endIntro = () => {
    if (phaseRef.current !== "intro") return;
    rememberIntro();
    setSession(createSession());
    if (isRewatchingRef.current) playOpening(() => goTo("title"));
    else goTo("title");
  };

  /* The first letter already ends the intro, like every other key. The rest is typed on the title screen. */
  const typeSecret = (key: string) => {
    typedRef.current = rememberTyping(typedRef.current, key);
    if (!isSecretWord(typedRef.current)) return;
    setDayOff({ word: typedRef.current, everybodyDies: false });
    playSecret();
  };
  const typeSecretRef = useRef(typeSecret);
  typeSecretRef.current = typeSecret;
  useEffect(() => {
    if (phase !== "title" && phase !== "opening") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.repeat) typeSecretRef.current(event.key);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase]);

  const endNovella = useCallback(
    (hasFinished: boolean) => {
      if (novella && hasFinished) {
        rememberFound(novella.story);
        setSeenStory(novella.story);
      }
      /* It's the same day again, so there's nothing to choose. */
      if (novella?.story === "stayed" && hasFinished) startRef.current();
      else goTo("over");
    },
    [goTo, novella],
  );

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
          <PurgeHud
            game={game}
            line={line}
            announcement={announcement}
            keyLabel={keyLabel}
            showsMap={controlsRef.current?.isHeld("Tab") ?? false}
          />
        )}
        {phase === "title" && (
          <TitleMenu
            best={loadBestRun()}
            saved={placeInSave(loadRun())}
            dayOff={dayOff}
            onDayOffChange={(everybodyDies) => dayOff && setDayOff({ ...dayOff, everybodyDies })}
            found={loadFoundEndings()}
            achievements={loadAchievements()}
            diary={loadDiary()}
            keyLabel={keyLabel}
            settings={settings}
            onStart={start}
            onCarryOn={continueRun}
            onIntro={watchIntro}
            onExit={onExit}
          />
        )}
        {phase === "intro" && (
          <PurgeIntro
            isCalm={prefersCalm()}
            onCut={() => {
              isCutRef.current = true;
            }}
            onDone={endIntro}
            onKey={typeSecret}
          />
        )}
        {phase === "opening" && (
          <PurgeOpening line={openingRef.current?.show.line ?? null} onSkip={endOpening} />
        )}
        {phase === "novella" && novella && (
          <Novella {...novella} isCalm={prefersCalm()} onDone={endNovella} />
        )}
        {phase === "paused" && <PauseMenu settings={settings} onResume={play} onExit={quit} />}
        {phase === "upgrade" && (
          <UpgradeMenu choices={game.upgradeChoices} onChoose={pickUpgrade} />
        )}
        {phase === "over" && (
          <GameOverMenu
            game={game}
            line={line}
            isNewBest={isNewBest}
            seenStory={seenStory}
            onRestart={start}
            onExit={onExit}
          />
        )}
      </div>
    </div>
  );
};

/* Three notes, going up. */
function playSecret() {
  [660, 830, 1100].forEach((from, index) => {
    playTone({ from, duration: 0.18, volume: 0.2, wave: "triangle", delay: index * 0.1 });
  });
}

/* The browser keeps the run from one floor to the next. Dying ends it at once, so closing the tab while
   falling over doesn't help. */
function keepRun(game: Game, events: GameEvent[]) {
  for (const event of events) {
    if (event.type === "playerFrozen") rememberIce(true);
    if (event.type === "iceShatters") rememberIce(false);
    if (event.type === "runSaved") saveRun(event.save);
    if (event.type === "busClockSet") saveBusTime(event.dueAt);
    if (event.type !== "playerDied" && event.type !== "won") continue;
    forgetRun();
    saveDiary(game);
  }
}

/* Listens to the keyboard and mouse, and pauses when the user presses Escape or leaves the page. */
function useKeyboardAndMouse(
  gameRef: React.MutableRefObject<Game>,
  canvasRef: React.RefObject<HTMLCanvasElement>,
  controlsRef: React.MutableRefObject<Controls | null>,
  phaseRef: React.MutableRefObject<Phase>,
  goTo: (phase: Phase) => void,
  endOpening: () => void,
) {
  useEffect(() => {
    const isPlaying = () => phaseRef.current === "playing";
    /* While the player types on a terminal or an intercom, the keys belong to that. */
    const isInControl = () => isPlaying() && !isTyping(gameRef.current);
    const controls = new Controls(canvasRef.current!, isInControl);
    controls.mouseSpeed = loadMouseSpeed();
    controls.attach();
    controlsRef.current = controls;

    let hadMouse = false;
    const pause = () => {
      if (isPlaying()) goTo("paused");
    };
    const onMouseCaptureChange = () => {
      const hasMouse = controls.hasMouse();
      if (hadMouse && !hasMouse) {
        /* Escape gives the mouse back before anything else hears of it. */
        endOpening();
        pause();
      }
      hadMouse = hasMouse;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Escape") {
        pause();
        return;
      }
      if (!isPlaying() || !isTyping(gameRef.current)) return;
      const field = document.querySelector<HTMLInputElement>("[data-typing]");
      handleTypingKey(event, gameRef.current, field);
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
  }, [gameRef, canvasRef, controlsRef, phaseRef, goTo, endOpening]);
}

const HELPDESK_NAME = "FLOOR 5 — Helpdesk";
const CANTEEN_NAME = "FLOOR 2 — Canteen";

function announcementFor(event: GameEvent, day: number): Omit<Announcement, "id"> | null {
  if (event.type === "floorEntered") {
    const isLastFloor = event.floor === NEXUS_FLOOR;
    const isKnown = day > 1;
    const task = isKnown ? "you know where the fuses are" : "find the fuses, then the lift";
    if (isCanteen(event.floor)) return { title: CANTEEN_NAME, subtitle: "somebody ate the fuses" };
    if (event.floor === HELPDESK_FLOOR) return { title: HELPDESK_NAME, subtitle: "don't run. don't cut the line" };
    const subtitle = isLastFloor ? "four breakers. be quiet" : task;
    return { title: FLOOR_NAMES[event.floor], subtitle };
  }
  if (event.type === "achievement") {
    const { title, text } = ACHIEVEMENTS[event.id];
    return { title: `ACHIEVEMENT: ${title}`, subtitle: text };
  }
  if (event.type === "specialFloorEntered" && event.special === "snow") {
    return { title: "OUTSIDE", subtitle: "find somebody. keep warm" };
  }
  if (event.type === "specialFloorEntered" && event.special === "panelki") {
    return { title: "THE COURTYARD", subtitle: "somebody here has the key to the basement. knock" };
  }
  if (event.type === "keyFound") {
    return { title: "THE KEY", subtitle: "it's for the basement of this house. all the way down" };
  }
  if (event.type === "specialFloorEntered" && event.special === "duel") {
    return { title: "OFF", subtitle: "it's only there when the light isn't" };
  }
  if (event.type === "specialFloorEntered" && event.special === "archive") {
    return { title: "THE ARCHIVE", subtitle: "nothing is ever thrown away" };
  }
  if (event.type === "lockerOpened" && event.content === "jacket") {
    return { title: "A WINTER JACKET", subtitle: "the pockets are full of letters. one of them isn't a bill" };
  }
  if (event.type === "swordPulled") {
    return { title: "ISWLIBUR", subtitle: "whoever pulls it out of the server is the administrator" };
  }
  if (event.type === "specialFloorEntered" && event.special === "meeting") {
    return { title: "MEETING ROOM", subtitle: "somebody fixed the light" };
  }
  if (event.type === "stairsOpen") {
    return { title: "THE LIFT ONLY GOES DOWN", subtitle: "take the stairs. all of them" };
  }
  if (event.type === "climbs") {
    const title = isCanteen(event.floor) ? CANTEEN_NAME : FLOOR_NAMES[event.floor];
    return { title, subtitle: "up. the stairs are where you came in" };
  }
  if (event.type === "fallStarts") {
    return { title: "YOU ARE FALLING", subtitle: "space is up, C is down. hold right click, and shoot" };
  }
  if (event.type === "yesterdayAppears") {
    return { title: "YOU'VE BEEN HERE BEFORE", subtitle: "something remembers how you walk" };
  }
  if (event.type === "pickup" && event.newWeapon) {
    const { name, description } = WEAPONS[event.newWeapon];
    return { title: name, subtitle: description };
  }
  return null;
}

export default Purge;
