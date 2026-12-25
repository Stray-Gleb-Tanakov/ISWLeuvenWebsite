/* The floors between the numbered ones. They have their own level and their own rules. */

import { setUpArchive, updateArchive } from "./archive";
import { updateBus } from "./bus";
import { SPECIAL_FLOORS } from "./config";
import { rememberFloor } from "./floorMemory";
import { clearFloor, enterFloor, startFloor } from "./floors";
import { updateIce } from "./ice";
import { setUpMeeting } from "./meetingRoom";
import { setUpMorning } from "./morning";
import { dropDuelSupplies, setUpDuel } from "./off";
import { setUpPanelki, updatePanelki } from "./panelki";
import { setUpQuietFloor, updateQuietFloor } from "./quietFloor";
import { setUpShaft, updateShaft } from "./shaft";
import { setUpSnow } from "./snowLevel";
import { updateSnowman } from "./snowman";
import { updatePlaces } from "./snowPlaces";
import { setUpStuckLift, updateStuckLift } from "./stuckLift";
import type { Game, SpecialFloor } from "./types";
import { updateWeather } from "./weather";

const SET_UP: Record<SpecialFloor, (game: Game) => void> = {
  lift: setUpStuckLift,
  shaft: setUpShaft,
  snow: setUpSnow,
  panelki: setUpPanelki,
  quiet: setUpQuietFloor,
  duel: setUpDuel,
  archive: setUpArchive,
  meeting: setUpMeeting,
  morning: setUpMorning,
};

export function enterSpecialFloor(game: Game, special: SpecialFloor) {
  clearFloor(game, game.floor);
  game.special = special;
  game.nextAmbushAt = Infinity;
  game.nextPatrolAt = Infinity;
  game.nightShiftArrivesAt = Infinity;
  SET_UP[special](game);
  startFloor(game);
  game.events.push({ type: "specialFloorEntered", special });
}

/* To the next floor, special or not. */
export function goDown(game: Game) {
  rememberFloor(game);
  const specials = SPECIAL_FLOORS[game.floor] ?? [];
  const next = specials[game.special ? specials.indexOf(game.special) + 1 : 0];
  if (next) enterSpecialFloor(game, next);
  else enterFloor(game, game.floor + 1);
}

export function updateSpecialFloor(game: Game, seconds: number) {
  if (game.special === "lift") updateStuckLift(game, seconds);
  if (game.special === "quiet") updateQuietFloor(game, seconds);
  if (game.special === "duel") dropDuelSupplies(game);
  if (game.special === "archive") updateArchive(game, seconds);
  if (game.special === "snow") updateSnow(game, seconds);
  if (game.special === "panelki") updatePanelki(game, seconds);
  if (game.special === "shaft") {
    const hasLanded = updateShaft(game, seconds);
    if (hasLanded) goDown(game);
  }
}

function updateSnow(game: Game, seconds: number) {
  updateWeather(game, seconds);
  updateIce(game, seconds);
  updatePlaces(game, seconds);
  updateSnowman(game);
  updateBus(game, seconds);
}
