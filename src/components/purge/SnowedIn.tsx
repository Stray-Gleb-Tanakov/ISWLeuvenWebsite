/* The kitchen on New Year's Eve: the window is open, and it snows in for as long as the player reads. There
   are three pictures of it. Deep snow slowly fades in over the first one, and the firework lights up the
   third one for a moment. */

import { createRandom } from "@/game/purge/geometry";
import { FIRST_SPARK, SNOW_LIT_UP, SNOW_PILED_UP } from "./novellaPictures";
import { PICTURE } from "./writingPlaces";

/* The open part of the window, if the picture were 160 wide and 90 high. */
const OPENING = { x: 109.3, y: 6.8, width: 15.2, height: 34.4 };
/* The first firework of the evening, above the roofs. */
const SPARK = { x: 109.3, y: 14.1, width: 15.2, height: 13.6 };
const FLAKES_OUTSIDE = 64;
const FLAKES_INSIDE = 24;

interface Flake {
  x: number;
  y: number;
  size: number;
  /* Where it goes from there, and how long that takes in seconds. */
  driftX: number;
  driftY: number;
  duration: number;
  delay: number;
}

function createFlakes(count: number, isInside: boolean): Flake[] {
  const random = createRandom(isInside ? 2019 : 2020);
  const between = (min: number, max: number) => min + random() * (max - min);
  return Array.from({ length: count }, () => {
    const duration = between(6, 11);
    return {
      x: OPENING.x + between(0, 1) * OPENING.width + (isInside ? 0 : 4),
      y: OPENING.y + (isInside ? between(0, 0.8) * OPENING.height : -2),
      size: isInside ? between(0.12, 0.26) : between(0.08, 0.2),
      driftX: isInside ? between(-24, -5) : between(-8, -3),
      driftY: isInside ? between(24, 46) : OPENING.height + 4,
      duration,
      /* Negative, so it has been snowing for a while already. */
      delay: -between(0, duration),
    };
  });
}

const OUTSIDE = createFlakes(FLAKES_OUTSIDE, false);
const INSIDE = createFlakes(FLAKES_INSIDE, true);

const Flakes = ({ flakes }: { flakes: Flake[] }) => (
  <>
    {flakes.map(({ x, y, size, driftX, driftY, duration, delay }) => {
      const style = {
        "--drift-x": `${driftX}px`,
        "--drift-y": `${driftY}px`,
        animationDuration: `${duration}s`,
        animationDelay: `${delay}s`,
      } as React.CSSProperties;
      return <circle key={`${x}-${delay}`} cx={x} cy={y} r={size} style={style} />;
    })}
  </>
);

interface SnowedInProps {
  /* From 0 to 1. */
  depth: number;
  hasSpark: boolean;
  hasFirework: boolean;
  isCalm: boolean;
}

const SnowedIn = ({ depth, hasSpark, hasFirework, isCalm }: SnowedInProps) => (
  <>
    <img
      src={SNOW_PILED_UP}
      alt=""
      className="novella-piling absolute inset-0 h-full w-full object-cover"
      style={{ opacity: depth }}
    />
    {hasFirework && !isCalm && (
      <img
        src={SNOW_LIT_UP}
        alt=""
        className="novella-firework absolute inset-0 h-full w-full object-cover"
      />
    )}
    <svg
      viewBox={`0 0 ${PICTURE.width} ${PICTURE.height}`}
      preserveAspectRatio="xMidYMid slice"
      className="novella-snow absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <clipPath id="open-window">
        <rect {...OPENING} />
      </clipPath>
      <g clipPath="url(#open-window)">
        {hasSpark && !hasFirework && !isCalm && (
          <image href={FIRST_SPARK} {...SPARK} className="novella-spark" />
        )}
        <Flakes flakes={OUTSIDE} />
      </g>
      <Flakes flakes={INSIDE} />
    </svg>
  </>
);

export default SnowedIn;
