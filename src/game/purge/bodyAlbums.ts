/* Everybody in the game who has a real body. The worker has the same list, see bodyWorker.ts. */

import type { BodyAlbum } from "./bodyAlbum";
import { dayShiftAlbum } from "./dayShiftBody";
import { dialUpAlbum } from "./dialUpBody";
import { houndAlbum } from "./houndBody";
import { callerAlbums } from "./onHoldPoses";
import { rootAlbum } from "./rootBody";

export type AlbumName = "dayShift" | "dialUp" | "root" | "thinCaller" | "wideCaller" | "hound";

export const ALBUMS: Record<AlbumName, BodyAlbum> = {
  dayShift: dayShiftAlbum,
  dialUp: dialUpAlbum,
  root: rootAlbum,
  thinCaller: callerAlbums[0],
  wideCaller: callerAlbums[1],
  hound: houndAlbum,
};
