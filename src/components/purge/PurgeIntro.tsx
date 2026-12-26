import { useEffect, useRef, useState } from "react";
import { playNoise, playTone } from "@/game/purge/audio";
import { AFTER_CUT, CUT_AT, introTextAt } from "@/game/purge/introScene";

/* The line the blade follows, in percent of the screen height, on the left and on the right. */
const CUT = { left: 68, right: 30 };
const UPPER_HALF = `polygon(0 0, 100% 0, 100% ${CUT.right}%, 0 ${CUT.left}%)`;
const LOWER_HALF = `polygon(0 ${CUT.left}%, 100% ${CUT.right}%, 100% 100%, 0 100%)`;
const TITLE = ["LEGALLY", "DISTINCT", ".exe"];

interface PurgeIntroProps {
  isCalm: boolean;
  /* The text has just been cut: the scene behind it can start moving. */
  onCut: () => void;
  onDone: () => void;
  /* True if the key is part of a secret word. Then it doesn't skip anything. */
  onKey?: (key: string) => boolean;
}

/* Seconds since the intro began, updated every frame. */
function useSeconds(): number {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let request = 0;
    const update = (time: number) => {
      setSeconds(Math.max(0, (time - start) / 1000));
      request = requestAnimationFrame(update);
    };
    request = requestAnimationFrame(update);
    return () => cancelAnimationFrame(request);
  }, []);
  return seconds;
}

/* Runs something once, as soon as it's time for it. */
function useMoment(hasCome: boolean, action: () => void) {
  const actionRef = useRef(action);
  actionRef.current = action;
  useEffect(() => {
    if (hasCome) actionRef.current();
  }, [hasCome]);
}

const PurgeIntro = ({ isCalm, onCut, onDone, onKey }: PurgeIntroProps) => {
  const seconds = useSeconds();
  const sinceCut = seconds - CUT_AT;
  const isCut = sinceCut >= 0;
  const text = introTextAt(seconds);
  const letters = text.reduce((total, line) => total + line.text.length, 0);
  const titleWords = AFTER_CUT.title.filter((time) => sinceCut >= time).length;

  useMoment(isCut, () => {
    playCut();
    onCut();
  });
  useMoment(sinceCut >= AFTER_CUT.end, onDone);
  const isPlayerTyping = text[text.length - 1]?.by === "player";
  useEffect(() => {
    if (letters > 0) playKey(isPlayerTyping);
  }, [letters, isPlayerTyping]);
  useEffect(() => {
    if (titleWords > 0) playSlam(titleWords);
  }, [titleWords]);

  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const onKeyRef = useRef(onKey);
  onKeyRef.current = onKey;
  useEffect(() => {
    const skip = () => onDoneRef.current();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || onKeyRef.current?.(event.key)) return;
      skip();
    };
    const removal = new AbortController();
    window.addEventListener("keydown", onKeyDown, { signal: removal.signal });
    window.addEventListener("pointerdown", skip, { signal: removal.signal });
    return () => removal.abort();
  }, []);

  return (
    <div className="absolute inset-0 overflow-hidden font-mono" aria-label="Intro">
      {!isCut && <TextScreen lines={text} />}
      {isCut && sinceCut < AFTER_CUT.halvesGone && (
        <>
          <Half clip={UPPER_HALF} direction={-1} progress={sinceCut} isCalm={isCalm}>
            <TextScreen lines={text} />
          </Half>
          <Half clip={LOWER_HALF} direction={1} progress={sinceCut} isCalm={isCalm}>
            <TextScreen lines={text} />
          </Half>
        </>
      )}
      <Title words={titleWords} sinceCut={sinceCut} isCalm={isCalm} />
      {sinceCut > AFTER_CUT.firstLine && (
        <div className="absolute bottom-[14%] inset-x-0 text-center text-[clamp(12px,1.6vw,22px)] text-pink-300">
          <p>[ISW-Chan] ...that's not how this game works.</p>
          {sinceCut > AFTER_CUT.secondLine && (
            <p className="mt-1">[ISW-Chan] fine. FINE. we'll do it your way.</p>
          )}
        </div>
      )}
      <p className="absolute bottom-[3%] right-[2%] text-xs text-muted-foreground">
        any key to skip
      </p>
    </div>
  );
};

/* Looks like the window of the normal game. */
const TextScreen = ({ lines }: { lines: ReturnType<typeof introTextAt> }) => (
  <div className="absolute inset-0 bg-[#070b08] border border-green-900 text-green-400">
    <div className="flex items-center gap-2 border-b border-green-900 px-4 py-2 text-xs text-green-700">
      <span className="h-3 w-3 rounded-full bg-red-500" />
      <span className="h-3 w-3 rounded-full bg-amber-400" />
      <span className="h-3 w-3 rounded-full bg-green-500" />
      <span className="ml-2">mainframe_breach.exe</span>
    </div>
    <div className="p-[4%] text-[clamp(12px,1.75vw,24px)] leading-relaxed">
      {lines.map((line, index) => (
        <p key={index} className={line.by === "player" ? "text-white" : ""}>
          {line.by === "player" && "> "}
          {line.text}
          {index === lines.length - 1 && <span className="text-green-300">█</span>}
        </p>
      ))}
    </div>
  </div>
);

interface HalfProps {
  clip: string;
  /* -1 goes up and to the left, 1 goes down and to the right. */
  direction: 1 | -1;
  /* Seconds since the cut. */
  progress: number;
  isCalm: boolean;
  children: React.ReactNode;
}

/* First they only slip a bit, then they fall. */
const Half = ({ clip, direction, progress, isCalm, children }: HalfProps) => {
  const falling = Math.max(0, progress - 0.28);
  const slip = Math.min(1, progress / 0.12) * 1.2;
  const distance = slip + falling ** 2 * 130;
  const style = isCalm
    ? { opacity: Math.max(0, 1 - progress / AFTER_CUT.halvesGone) }
    : {
        transform:
          `translate(${direction * distance * 0.55}%, ${direction * distance}%) ` +
          `rotate(${direction * falling * 9}deg)`,
      };
  return (
    <div className="absolute inset-0" style={{ clipPath: clip, ...style }}>
      {children}
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <line x1="0" y1={CUT.left} x2="100" y2={CUT.right} stroke="#e8f4ff" strokeWidth="0.7" />
      </svg>
    </div>
  );
};

interface TitleProps {
  /* How many of them have landed. */
  words: number;
  sinceCut: number;
  isCalm: boolean;
}

/* Every word comes from very close by and lands with a thud. */
const Title = ({ words, sinceCut, isCalm }: TitleProps) => (
  <h1 className="absolute top-[24%] inset-x-0 text-center font-bold leading-none text-primary [text-shadow:0_4px_0_#000,0_0_24px_#000]">
    {TITLE.slice(0, words).map((word, index) => {
      const age = sinceCut - AFTER_CUT.title[index];
      const scale = isCalm ? 1 : 1 + Math.max(0, 1 - age / 0.13) * 2.2;
      return (
        <span
          key={word}
          className="block text-[clamp(28px,9vw,128px)]"
          style={{ transform: `scale(${scale})`, opacity: Math.min(1, age / 0.08) }}
        >
          {word}
        </span>
      );
    })}
  </h1>
);

/* The player hits the keys, the computer only ticks. */
function playKey(isPlayer: boolean) {
  if (isPlayer) playNoise({ from: 2400, to: 1300, duration: 0.03, volume: 0.2, filter: "bandpass" });
  else playTone({ from: 1900, duration: 0.008, volume: 0.02, wave: "square" });
}

function playCut() {
  playNoise({ from: 900, to: 5200, duration: 0.16, volume: 0.6, filter: "bandpass" });
  playTone({ from: 2600, to: 1500, duration: 0.9, volume: 0.14, wave: "triangle", delay: 0.05 });
  playNoise({ from: 300, to: 50, duration: 0.9, volume: 0.6, delay: 0.5 });
}

function playSlam(word: number) {
  playTone({ from: 92 - word * 10, to: 34, duration: 0.55, volume: 0.7, wave: "sine" });
  playNoise({ from: 1200, to: 90, duration: 0.3, volume: 0.45 });
}

export default PurgeIntro;
