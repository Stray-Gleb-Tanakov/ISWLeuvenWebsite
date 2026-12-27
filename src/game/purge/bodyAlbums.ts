/* Everybody in the game who has a real body. The worker has the same list, see bodyWorker.ts. */

import type { BodyAlbum } from "./bodyAlbum";
import { dayShiftAlbum } from "./dayShiftBody";
import { dialUpAlbum } from "./dialUpBody";
import { houndAlbum } from "./houndBody";
import { lunchAlbum } from "./lunchBody";
import { nightShiftAlbum, offDutyAlbum } from "./nightShiftBody";
import { callerAlbums } from "./onHoldPoses";
import { offAlbum } from "./offBody";
import { rackAlbum } from "./rackBody";
import { rootAlbum } from "./rootBody";

export type AlbumName =
  | "dayShift"
  | "lunch"
  | "dialUp"
  | "rack"
  | "off"
  | "root"
  | "thinCaller"
  | "wideCaller"
  | "hound"
  | "nightShift"
  | "offDuty";

export const ALBUMS: Record<AlbumName, BodyAlbum> = {
  dayShift: dayShiftAlbum,
  lunch: lunchAlbum,
  dialUp: dialUpAlbum,
  rack: rackAlbum,
  off: offAlbum,
  root: rootAlbum,
  thinCaller: callerAlbums[0],
  wideCaller: callerAlbums[1],
  hound: houndAlbum,
  nightShift: nightShiftAlbum,
  offDuty: offDutyAlbum,
};
