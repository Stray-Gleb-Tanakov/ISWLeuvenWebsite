/* The way into LEGALLY DISTINCT.exe, on the first screen of the game. Always visible: also during the
   intro and on laptops with a touchscreen. Only a device without any mouse gets a message instead. */
interface ShooterButtonProps {
  onPlay: () => void;
  onHover?: () => void;
}

const ShooterButton = ({ onPlay, onHover }: ShooterButtonProps) => (
  <div className="mb-3 border-2 border-red-500 bg-red-500/10 p-3 font-mono text-xs">
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={onPlay}
        onPointerEnter={onHover}
        onFocus={onHover}
        className="hidden bg-red-600 px-5 py-3 text-base font-bold text-white hover:bg-red-500 focus:outline-none focus:ring-2 focus:ring-red-300 [@media(any-pointer:fine)]:block"
      >
        ▶ PLAY THE SHOOTER
      </button>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-red-400">
          LEGALLY DISTINCT.exe{" "}
          <span className="border border-amber-400 px-1 text-xs text-amber-300">PROTOTYPE</span>
        </p>
        <p className="mt-1 text-muted-foreground">
          A shooter that is not that other game. A void, a grappling hook made of ethernet cable, and
          robots who hate you.
          <span className="[@media(any-pointer:fine)]:hidden"> Needs a mouse and keyboard.</span>
        </p>
      </div>
    </div>
  </div>
);

export default ShooterButton;
