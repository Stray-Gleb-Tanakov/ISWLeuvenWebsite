import { useState } from "react";
import { prefersCalm, setCalm } from "@/lib/calm";

/* Shown on the game page before a run starts, and on the title screen of LEGALLY DISTINCT.exe. */
const PhotosensitivityWarning = () => {
  const [isCalm, setIsCalm] = useState(prefersCalm);

  const toggle = () => {
    setCalm(!isCalm);
    setIsCalm(!isCalm);
  };

  return (
    <aside
      role="note"
      aria-label="Photosensitivity warning"
      className="border-2 border-amber-400 bg-amber-400/10 p-3 font-mono text-xs text-amber-100 space-y-2"
    >
      <p className="text-sm font-bold text-amber-300">⚠ EPILEPSY WARNING</p>
      <p>
        This game has flashing lights, flickering screens, sudden images and screen shake. These can
        trigger seizures in people with photosensitive epilepsy, even if you've never had one before.
      </p>
      <p>
        Stop playing right away if you feel dizzy, see strange lights, or your eyes or muscles start
        to twitch, and talk to a doctor before you play again.
      </p>
      <label className="flex w-fit cursor-pointer items-center gap-2 text-amber-200">
        <input type="checkbox" checked={isCalm} onChange={toggle} className="accent-amber-400" />
        Reduce flashing and shaking (it doesn't remove everything)
      </label>
    </aside>
  );
};

export default PhotosensitivityWarning;
