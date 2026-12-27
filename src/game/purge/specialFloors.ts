/* The floors between the numbered ones. They have their own level and their own rules. */

import { setUpArchive, updateArchive } from "./archive";
import { updateBus } from "./bus";
import { getOffAtHome, updateBusStop, updateLeavingBus } from "./busStop";
import { setUpBusRide, updateBusRide } from "./busRide";
import { rememberFloor } from "./floorMemory";
import { clearFloor, enterFloor, startFloor } from "./floors";
import { setUpHerRoom, updateHerRoom } from "./herRoom";
import { updateIce } from "./ice";
import { setUpMeeting } from "./meetingRoom";
import { setUpMorning } from "./morning";
import { dropDuelSupplies, setUpDuel } from "./off";
import { arriveBesidePipe, setUpPanelki, updatePanelki } from "./panelki";
import { distanceToPipe } from "./pipes";
import { nextPlaceDown } from "./nextPlace";
import { arriveThrough } from "./passage";
import { setUpQuietFloor, updateQuietFloor } from "./quietFloor";
import { saveRun } from "./savedRun";
import { setUpShaft, updateShaft } from "./shaft";
import { setUpSnow } from "./snowLevel";
import { updateSnowman } from "./snowman";
import { updatePlaces } from "./snowPlaces";
import { setUpStuckLift, updateStuckLift } from "./stuckLift";
import { wearSuit } from "./suit";
import type { Game, PassageKind, SpecialFloor } from "./types";
import { updateWeather } from "./weather";
import { hasWalkedThrough } from "./whiteout";

/* Whoever is further away than this has lost it in the storm. */
const PIPE_IN_SIGHT = 4;

const SET_UP: Record<SpecialFloor, (game: Game) => void> = {
  lift: setUpStuckLift,
  shaft: setUpShaft,
  snow: setUpSnow,
  panelki: setUpPanelki,
  quiet: setUpQuietFloor,
  duel: setUpDuel,
  archive: setUpArchive,
  meeting: setUpMeeting,
  herRoom: setUpHerRoom,
  bus: setUpBusRide,
  morning: setUpMorning,
};

export function enterSpecialFloor(game: Game, special: SpecialFloor) {
  clearFloor(game, game.floor);
  /* It hangs a floor further down. */
  if (special !== "lift") wearSuit(game.player);
  game.special = special;
  game.nextAmbushAt = Infinity;
  game.nightShiftArrivesAt = Infinity;
  SET_UP[special](game);
  startFloor(game);
  game.events.push({ type: "specialFloorEntered", special });
}

/* To the next floor, special or not. */
export function goDown(game: Game) {
  rememberFloor(game);
  saveRun(game);
  goToNextPlace(game);
}

export function goToNextPlace(game: Game) {
  const { floor, special } = nextPlaceDown(game);
  const comesByBus = game.special === "bus";
  if (special) enterSpecialFloor(game, special);
  else enterFloor(game, floor);
  if (comesByBus) getOffAtHome(game);
  const wayIn = findWayIn(game);
  if (wayIn) arriveThrough(game, wayIn);
}

/* Null if there is no door: the player falls into the snow, and walks into the courtyard. */
function findWayIn({ floor, special }: Game): PassageKind | null {
  if (special === "snow" || special === "panelki") return null;
  if (special === "bus") return "dark";
  const isFromBasement = special === null && floor === 2;
  return special === "lift" || isFromBasement ? "dark" : "lift";
}

export function updateSpecialFloor(game: Game, seconds: number) {
  if (game.special === "lift") updateStuckLift(game, seconds);
  if (game.special === "quiet") updateQuietFloor(game, seconds);
  if (game.special === "herRoom") updateHerRoom(game, seconds);
  if (game.special === "bus") updateBusRide(game, seconds);
  if (game.special === "duel") dropDuelSupplies(game);
  if (game.special === "archive") updateArchive(game, seconds);
  if (game.special === "snow") updateSnow(game, seconds);
  if (game.special === "panelki") {
    updatePanelki(game, seconds);
    updateLeavingBus(game, seconds);
  }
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
  updateBusStop(game, seconds);
  if (hasWalkedThrough(game)) walkOn(game);
}

/* The other end of the pipe. Without a warm one there is nothing but the storm. */
function walkOn(game: Game) {
  if (!game.liftPowered || distanceToPipe(game.level, game.player) > PIPE_IN_SIGHT) return;
  const { angle, pitch, y } = game.player;
  const besidePipe = y - game.exit.y;
  goDown(game);
  arriveBesidePipe(game, besidePipe);
  Object.assign(game.player, { angle, pitch });
}
