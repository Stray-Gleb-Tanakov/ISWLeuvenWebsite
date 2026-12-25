/* The three letters on the padded walls. They lie exactly over the picture 13-white-room. */

import { createWritings, HANDS, PICTURE } from "./writingPlaces";

const WRITINGS = createWritings();
const PENCIL = "#3f3b36";

/* Whoever asked for calm sees all of them fade in together. */
const WallWriting = ({ isCalm }: { isCalm: boolean }) => (
  <svg
    viewBox={`0 0 ${PICTURE.width} ${PICTURE.height}`}
    preserveAspectRatio="xMidYMid slice"
    className="novella-writing absolute inset-0 h-full w-full"
    aria-hidden="true"
  >
    <g fill="none" stroke={PENCIL} strokeWidth="0.3" strokeLinecap="round" strokeLinejoin="round">
      {WRITINGS.map(({ transform, hand, opacity, delay }) => (
        <path
          key={transform}
          d={HANDS[hand]}
          transform={transform}
          opacity={opacity}
          style={{ animationDelay: isCalm ? "0s" : `${delay.toFixed(2)}s` }}
        />
      ))}
    </g>
  </svg>
);

export default WallWriting;
