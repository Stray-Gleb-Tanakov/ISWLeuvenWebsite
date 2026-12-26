import { useEffect, useRef } from "react";

/* Not just any key: people already have their fingers on WASD, and they should see what happens. */
const SKIP_KEYS = ["Space", "Enter", "Escape"];

interface PurgeOpeningProps {
  /* What ISW-Chan is typing, or null. */
  line: string | null;
  onSkip: () => void;
}

/* Everything that lies over the picture during the opening. The picture itself is drawn by opening.ts. */
const PurgeOpening = ({ line, onSkip }: PurgeOpeningProps) => {
  const onSkipRef = useRef(onSkip);
  onSkipRef.current = onSkip;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || !SKIP_KEYS.includes(event.code)) return;
      event.preventDefault();
      onSkipRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 font-mono" aria-label="Opening">
      {line !== null && (
        <p className="absolute bottom-[16%] left-[34%] text-[clamp(12px,1.7vw,24px)] text-pink-300 [text-shadow:0_2px_0_#000]">
          [ISW-Chan] {line}
          <span className="text-pink-200">█</span>
        </p>
      )}
      <p className="absolute bottom-[3%] right-[2%] text-xs text-muted-foreground">[space] skip</p>
    </div>
  );
};

export default PurgeOpening;
