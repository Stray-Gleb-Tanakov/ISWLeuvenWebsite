/* While the doctor asks what ISW is, the answer is already standing behind the window in the door.
   It's the glass of the last picture, small enough for the window in 13-white-room. */

import { pictureOf } from "./novellaPictures";
import { PICTURE } from "./writingPlaces";

/* Where the glass is in each of the two pictures, if they were 160 wide and 90 high. */
const SMALL_WINDOW = { x: 76, y: 29.3, width: 8, height: 8 };
const LAST_PICTURE_GLASS = "50.4 12 59 58.6";

const VisitorAtTheDoor = () => (
  <svg
    viewBox={`0 0 ${PICTURE.width} ${PICTURE.height}`}
    preserveAspectRatio="xMidYMid slice"
    className="novella-visitor absolute inset-0 h-full w-full"
    aria-hidden="true"
  >
    <svg {...SMALL_WINDOW} viewBox={LAST_PICTURE_GLASS} preserveAspectRatio="none">
      <image href={pictureOf("14-glass")} {...PICTURE} opacity="0.8" />
    </svg>
  </svg>
);

export default VisitorAtTheDoor;
