import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import IswChanPortrait from "@/components/IswChanPortrait";

/* Where the food & drinks menu used to be. There was never a menu. ISW-Chan will see you out. */

const LINES = [
  "Something was here?",
  "No it wasn't.",
  "You're crazy.",
  "Go touch some grass, you were staring at your screen for too long.",
];

const NothingWasHere = () => {
  const navigate = useNavigate();
  const [shown, setShown] = useState(0); // how many LINES are on screen
  const [count, setCount] = useState<number | null>(null); // 3, 2, 1 ... then home

  // One line every 1.2 s, then the countdown starts
  useEffect(() => {
    if (shown < LINES.length) {
      const t = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 300 : 1200);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setCount(3), 1200);
    return () => clearTimeout(t);
  }, [shown]);

  useEffect(() => {
    if (count === null) return;
    const t = setTimeout(() => (count > 1 ? setCount(count - 1) : navigate("/", { replace: true })), 1000);
    return () => clearTimeout(t);
  }, [count, navigate]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 px-4">
      <div className="max-w-xl text-center font-mono">
        <div className="mb-4 flex justify-center">
          <IswChanPortrait
            eyes={count === null ? undefined : "angry"}
            className="text-pink-300 text-[5px] sm:text-[7px]"
            label="ISW-Chan, unimpressed"
          />
        </div>
        <div className="space-y-2 text-sm sm:text-base" aria-live="polite">
          {LINES.slice(0, shown).map((line) => (
            <p key={line} className="text-pink-400">[ISW-Chan] {line}</p>
          ))}
          {count !== null && (
            <p className="pt-2 text-red-400 text-glow font-bold">
              ISW-Chan will disconnect you in {[3, 2, 1].filter((n) => n >= count).join("... ")}...
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default NothingWasHere;
