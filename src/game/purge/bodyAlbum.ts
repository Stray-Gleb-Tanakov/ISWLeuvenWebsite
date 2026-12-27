/* All pictures of one body: every pose from every side. See bodyPictures.ts. */

import { cropped, Photographer } from "./bodyPhotographer";
import { SIDES, UPRIGHT, type BodyPicture, type BodyShape } from "./bodyPictures";

const wrap = (side: number): number => ((side % SIDES) + SIDES) % SIDES;

export class BodyAlbum {
  private readonly shapes = new Map<number, BodyShape[]>();
  private readonly pictures = new Map<number, BodyPicture>();
  /* The one that is being made right now, if that happens a few rows at a time. */
  private underway: { number: number; photographer: Photographer } | null = null;

  /* makeShapes gets the number of the pose. */
  constructor(
    readonly poses: number,
    private readonly makeShapes: (pose: number) => BodyShape[],
    readonly size = UPRIGHT,
  ) {}

  /* side can be any whole number. Somebody is already looking at it, so if it isn't there yet, they get the closest
     one that is. Only when there is none at all it has to be made now. */
  pictureOf(pose: number, side: number): BodyPicture {
    for (let away = 0; away <= SIDES / 2; away++) {
      const picture = this.pictures.get(numberOf(pose, side + away)) ?? this.pictures.get(numberOf(pose, side - away));
      if (picture) return picture;
    }
    this.make(pose, side);
    return this.pictures.get(numberOf(pose, side))!;
  }

  has(pose: number, side: number): boolean {
    return this.pictures.has(numberOf(pose, side));
  }

  /* Makes it and gives it away, see bodyWorker.ts. */
  take(pose: number, side: number): BodyPicture {
    this.make(pose, side);
    const picture = this.pictures.get(numberOf(pose, side))!;
    this.pictures.delete(numberOf(pose, side));
    return picture;
  }

  /* Somebody else has made it. */
  keep(pose: number, side: number, picture: BodyPicture) {
    this.pictures.set(numberOf(pose, side), picture);
  }

  /* Works on one picture until this moment. Returns true once it's there. */
  make(pose: number, side: number, until = Infinity): boolean {
    const number = numberOf(pose, side);
    if (this.pictures.has(number)) return true;
    if (this.underway?.number !== number) {
      this.underway = { number, photographer: new Photographer(this.shapesOf(pose), wrap(side), this.size) };
    }
    const { photographer } = this.underway;
    while (!photographer.isDone) {
      if (performance.now() >= until) return false;
      photographer.takeNextRow();
    }
    this.pictures.set(number, cropped(photographer.layers, this.size));
    this.underway = null;
    return true;
  }

  private shapesOf(pose: number): BodyShape[] {
    let shapes = this.shapes.get(pose);
    if (!shapes) {
      shapes = this.makeShapes(pose);
      this.shapes.set(pose, shapes);
    }
    return shapes;
  }
}

const numberOf = (pose: number, side: number): number => pose * SIDES + wrap(side);
