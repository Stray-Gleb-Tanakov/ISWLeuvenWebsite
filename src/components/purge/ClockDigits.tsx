/* The digits of the clock radio in 17-clock. It always says 13:36 first, and then it jumps to 13:37. */

import { PICTURE } from "./writingPlaces";

/* The parts of a digit that is 6 wide and 11 high: top, middle, bottom, and the four sides. */
const PARTS = {
  top: "M0.9 0 H5.1",
  middle: "M0.9 5.5 H5.1",
  bottom: "M0.9 11 H5.1",
  leftAbove: "M0 0.8 V4.7",
  leftBelow: "M0 6.3 V10.2",
  rightAbove: "M6 0.8 V4.7",
  rightBelow: "M6 6.3 V10.2",
};
type Part = keyof typeof PARTS;

const RIGHT_SIDE: Part[] = ["rightAbove", "rightBelow"];
const LIT: Record<string, Part[]> = {
  "1": RIGHT_SIDE,
  "3": ["top", "middle", "bottom", ...RIGHT_SIDE],
  "6": ["top", "middle", "bottom", "leftAbove", "leftBelow", "rightBelow"],
  "7": ["top", ...RIGHT_SIDE],
};
/* Where each digit starts in the picture, if it were 160 wide. The space in the middle is for the colon. */
const PLACES = [57.6, 67.6, 83.4, 93.4];
const TOP = 42.1;
const COLON = [46, 51.2];

const ClockDigits = ({ time }: { time: "1336" | "1337" }) => (
  <svg
    viewBox={`0 0 ${PICTURE.width} ${PICTURE.height}`}
    preserveAspectRatio="xMidYMid slice"
    className="novella-clock absolute inset-0 h-full w-full"
    aria-hidden="true"
  >
    {[...time].map((digit, index) => (
      <g key={index} transform={`translate(${PLACES[index]} ${TOP}) skewX(-5)`}>
        {(Object.keys(PARTS) as Part[]).map((part) => (
          <path key={part} d={PARTS[part]} className={LIT[digit].includes(part) ? "is-lit" : ""} />
        ))}
      </g>
    ))}
    {COLON.map((y) => (
      <circle key={y} cx={78.6} cy={y} r="0.75" className="is-lit" />
    ))}
  </svg>
);

export default ClockDigits;
