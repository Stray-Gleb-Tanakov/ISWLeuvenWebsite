/* A few pictures that always look the same and that nobody could draw while the game is running: something from very
   close up, taken long before anybody needs it (bodiesReady.ts), like the pictures of the bodies. How one of them is
   taken is in closeCamera.ts. */

import type { CloseCamera } from "./closeCamera";

export class Film {
  private readonly pictures: (Uint32Array | null)[];
  private underway: { picture: number; camera: CloseCamera } | null = null;
  /* The ones that show what happens. They are taken first, and then those in between. */
  readonly rough: number[];
  readonly rest: number[];

  /* times: when every picture is shown. */
  constructor(
    readonly times: readonly number[],
    private readonly cameraFor: (time: number) => CloseCamera,
    roughEvery: number,
  ) {
    this.pictures = times.map(() => null);
    const all = [...times.keys()];
    const isRough = (picture: number): boolean => picture % roughEvery === 0 || picture === times.length - 1;
    this.rough = all.filter(isRough);
    this.rest = all.filter((picture) => !isRough(picture));
  }

  has(picture: number): boolean {
    return this.pictures[picture] !== null;
  }

  /* Enough to be shown. */
  get isReady(): boolean {
    return this.rough.every((picture) => this.has(picture));
  }

  keep(picture: number, cells: Uint32Array) {
    this.pictures[picture] = cells;
  }

  /* All at once, for the other thread. */
  take(picture: number): Uint32Array {
    const camera = this.cameraFor(this.times[picture]);
    while (!camera.isDone) camera.takeNextRow();
    return camera.cells;
  }

  /* Works on it until this moment. Returns true once it's done. */
  make(picture: number, until: number): boolean {
    if (this.has(picture)) return true;
    if (this.underway?.picture !== picture) this.underway = { picture, camera: this.cameraFor(this.times[picture]) };
    const { camera } = this.underway;
    while (!camera.isDone) {
      if (performance.now() >= until) return false;
      camera.takeNextRow();
    }
    this.keep(picture, camera.cells);
    this.underway = null;
    return true;
  }

  /* The one for this moment. If it isn't there yet, the last one before it that is. */
  at(time: number): Uint32Array | null {
    for (let picture = this.times.length - 1; picture >= 0; picture--) {
      if (this.times[picture] <= time + 0.001 && this.has(picture)) return this.pictures[picture];
    }
    return null;
  }
}
