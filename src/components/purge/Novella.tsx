/* The slideshow at the end: a picture, and the text at the bottom. */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  createNovella,
  FILM,
  lettersPerSecond,
  type NovellaEffect,
  type NovellaFacts,
  type NovellaLine,
  type SceneId,
  type Speaker,
  type Slideshow,
} from "@/game/purge/novella";
import { AnotherDay } from "@/game/purge/anotherDay";
import AnotherDayFilm from "./AnotherDayFilm";
import ClockDigits from "./ClockDigits";
import {
  NovellaMusic,
  playClockRadio,
  playDoorbell,
  playFirework,
  playJolt,
  playLetter,
  playSpark,
  playWind,
} from "./novellaMusic";
import { liftOf, pictureOf } from "./novellaPictures";
import SnowedIn from "./SnowedIn";
import VisitorAtTheDoor from "./VisitorAtTheDoor";
import WallWriting from "./WallWriting";
import "@/styles/novella.css";

const SPEAKERS: Record<Speaker, { name: string; color: string }> = {
  nurse: { name: "the nurse", color: "text-emerald-200" },
  doctor: { name: "the doctor", color: "text-sky-200" },
  chan: { name: "ISW-Chan", color: "text-pink-300" },
  isw: { name: "I. S. W.", color: "text-pink-200" },
  /* No name. The player only just found out. */
  her: { name: "", color: "text-pink-300" },
};
const EFFECT_SOUNDS: Partial<Record<NovellaEffect, () => void>> = {
  jolt: playJolt,
  click: playClockRadio,
  bell: playDoorbell,
  spark: playSpark,
  firework: playFirework,
  silence: playWind,
};
const SILENCE_SECONDS = 13;
/* How deep the snow in the kitchen gets while there is still text. The rest comes in the silence. */
const SNOW_WHILE_READING = 0.8;
const LETTERS_PER_SOUND = 3;
/* Makes the text easier to read. */
const TEXT_SHADE = "bg-gradient-to-t from-black/90 via-transparent to-black/30";
/* The film has none. */
const NO_LINE: NovellaLine = { text: "" };
/* Milliseconds between two floors that are made ready for the film, so that the text never gets stuck. */
const PREPARES_EVERY = 700;
/* She says it slowly. */
const LIPS_STYLE = "text-center text-[1.7em] tracking-[0.35em]";

interface NovellaProps {
  story: Slideshow;
  facts: NovellaFacts;
  isCalm: boolean;
  /* hasFinished is false when the player skipped it. */
  onDone: (hasFinished: boolean) => void;
}

const Novella = ({ story, facts, isCalm, onDone }: NovellaProps) => {
  const scenes = useMemo(() => createNovella(story, facts), [story, facts]);
  const [position, setPosition] = useState({ scene: 0, line: 0 });
  const scene = scenes[position.scene];
  const isFilm = scene.id === FILM;
  const line = scene.lines[position.line] ?? NO_LINE;
  const film = useFilm(story, isCalm);
  const { letters, showAll } = useTypewriter(line);
  const isTyping = letters < line.text.length;
  const isSilent = line.effect === "silence";
  const seenLines = scene.lines.slice(0, position.line + 1);
  const hasSeen = (effect: NovellaEffect) => seenLines.some((seen) => seen.effect === effect);
  const wasWhite = scenes[position.scene - 1]?.lines.some((seen) => seen.effect === "fade");
  const readShare = position.line / scene.lines.length;
  useMusic(scene.id, hasSeen("firework"));
  useEffect(() => {
    if (line.effect) EFFECT_SOUNDS[line.effect]?.();
  }, [line]);

  /* The first press finishes the line, the next one goes on. */
  const next = useCallback(() => {
    if (isTyping) {
      showAll();
      return;
    }
    const isLastLine = position.line >= scene.lines.length - 1;
    const isLastScene = position.scene === scenes.length - 1;
    if (isLastLine && isLastScene) onDone(true);
    else if (isLastLine) setPosition({ scene: position.scene + 1, line: 0 });
    else setPosition({ ...position, line: position.line + 1 });
  }, [isTyping, showAll, position, scene, scenes, onDone]);

  useEffect(() => {
    if (!isSilent) return;
    const timer = window.setTimeout(next, SILENCE_SECONDS * 1000);
    return () => window.clearTimeout(timer);
  }, [isSilent, next]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.code === "Escape") onDone(false);
      /* It listens to the keys itself. */
      if (isFilm) return;
      if (["Space", "Enter", "ArrowRight", "KeyE"].includes(event.code)) {
        event.preventDefault();
        next();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [next, onDone, isFilm]);

  if (isFilm && film) {
    const round = scenes.slice(0, position.scene).filter(({ id }) => id === FILM).length;
    return <AnotherDayFilm key={position.scene} film={film} round={round} onDone={next} />;
  }

  return (
    <div className="absolute inset-0 overflow-hidden bg-black font-mono" aria-label="The last stop">
      <Picture
        key={position.scene}
        id={scene.id}
        isCalm={isCalm}
        startsWithJolt={scene.lines[0]?.effect === "jolt"}
        movesToWindow={isSilent}
      >
        {hasSeen("writing") && <WallWriting isCalm={isCalm} />}
        {hasSeen("visitor") && <VisitorAtTheDoor />}
        {scene.id === "16-new-year" && (
          <SnowedIn
            depth={isSilent ? 1 : readShare * SNOW_WHILE_READING}
            hasSpark={hasSeen("spark")}
            hasFirework={hasSeen("firework")}
            isCalm={isCalm}
          />
        )}
        {scene.id === "17-clock" && <ClockDigits time={hasSeen("click") ? "1337" : "1336"} />}
      </Picture>
      {hasSeen("fade") && <div className="novella-white novella-fade-away" />}
      {wasWhite && <div className="novella-white novella-fade-back" />}
      <button
        type="button"
        onClick={next}
        aria-label="Next"
        className={`absolute inset-0 cursor-pointer ${isSilent ? "" : TEXT_SHADE}`}
      />
      <div
        className={`${isSilent ? "invisible" : ""} pointer-events-none absolute inset-x-[7%] bottom-[5%] min-h-[23%] border border-white/15 bg-black/70 px-[2.5%] py-[1.6%] text-[clamp(12px,1.75vw,24px)] leading-relaxed text-slate-100`}
      >
        {line.by && SPEAKERS[line.by].name && (
          <p className={`text-[0.8em] ${SPEAKERS[line.by].color}`}>{SPEAKERS[line.by].name}</p>
        )}
        {/* The whole line is there for screen readers, also while it's being typed. */}
        <p className="sr-only" role="status">
          {line.text}
        </p>
        <p
          aria-hidden="true"
          className={`${line.by ? SPEAKERS[line.by].color : ""} ${line.by === "her" ? LIPS_STYLE : ""}`}
        >
          {line.text.slice(0, letters)}
          {!isTyping && <span className="ml-2 text-white/40">▪</span>}
        </p>
      </div>
      <button
        type="button"
        onClick={() => onDone(false)}
        className={`${isSilent ? "invisible" : ""} absolute right-[2%] top-[3%] bg-black/50 px-2 py-1 text-xs text-slate-300 hover:text-white`}
      >
        skip [esc]
      </button>
    </div>
  );
};

/* The floors for the film are made ready one by one, while there's still something to read. */
function useFilm(story: Slideshow, isCalm: boolean): AnotherDay | null {
  const film = useMemo(() => (story === "stayed" ? new AnotherDay(isCalm) : null), [story, isCalm]);
  useEffect(() => {
    if (!film) return;
    const timer = window.setInterval(() => {
      if (!film.prepareNext()) window.clearInterval(timer);
    }, PREPARES_EVERY);
    return () => window.clearInterval(timer);
  }, [film]);
  return film;
}

/* How many letters of the line are on the screen. */
function useTypewriter(line: NovellaLine) {
  /* Remembers for which line, so a new line never starts with the letters of the one before. */
  const [typed, setTyped] = useState({ line, letters: 0 });
  const setLetters = useCallback((letters: number) => setTyped({ line, letters }), [line]);
  const isDoneRef = useRef(false);
  useEffect(() => {
    isDoneRef.current = false;
    setLetters(0);
    const start = performance.now();
    let request = 0;
    let lastSound = 0;
    const update = (time: number) => {
      if (isDoneRef.current) return;
      const due = Math.floor(((time - start) / 1000) * lettersPerSecond(line));
      setLetters(Math.max(0, Math.min(line.text.length, due)));
      if (line.by !== "her" && due - lastSound >= LETTERS_PER_SOUND) {
        lastSound = due;
        playLetter();
      }
      if (due < line.text.length) request = requestAnimationFrame(update);
    };
    request = requestAnimationFrame(update);
    return () => cancelAnimationFrame(request);
  }, [line, setLetters]);

  const showAll = useCallback(() => {
    isDoneRef.current = true;
    setLetters(line.text.length);
  }, [line, setLetters]);
  return { letters: typed.line === line ? typed.letters : 0, showAll };
}

/* It stops for good when it's over. */
function useMusic(scene: SceneId, isOver: boolean) {
  const musicRef = useRef<NovellaMusic | null>(null);
  useEffect(() => {
    const music = new NovellaMusic();
    musicRef.current = music;
    music.start();
    return () => music.stop();
  }, []);
  useEffect(() => {
    if (musicRef.current) musicRef.current.scene = scene;
  }, [scene]);
  useEffect(() => {
    if (isOver) musicRef.current?.stop();
  }, [isOver]);
}

interface PictureProps {
  id: SceneId;
  isCalm: boolean;
  startsWithJolt: boolean;
  /* Only in the kitchen on New Year's Eve, at the very end. */
  movesToWindow: boolean;
  /* Whatever appears in the picture later on. */
  children?: ReactNode;
}

/* Fades in, and moves closer very slowly. After a jolt it's suddenly there. */
const Picture = ({ id, isCalm, startsWithJolt, movesToWindow, children }: PictureProps) => (
  <div className={`absolute inset-0 ${pictureAnimation(isCalm, startsWithJolt)}`}>
    <div className={`absolute inset-0 ${movesToWindow && !isCalm ? "novella-to-window" : ""}`}>
      <div className="novella-photo" style={{ transform: `translateY(${liftOf(id)})` }}>
        <img src={pictureOf(id)} alt="" className="h-full w-full object-cover" />
        {children}
      </div>
    </div>
  </div>
);

function pictureAnimation(isCalm: boolean, startsWithJolt: boolean): string {
  if (isCalm) return "novella-fade";
  return startsWithJolt ? "novella-jolt" : "novella-fade novella-drift";
}

export default Novella;
