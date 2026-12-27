/* LEGALLY DISTINCT.exe: a first-person dungeon crawl in real time. Sneak or fight
   through a floor, find the fuses, power the lift and go down.

   createGame() starts a run and updateGame() moves it on. Nothing here draws or makes a sound:
   everything that happens is added to game.events for the screen to show. */

import { keepCompanionsApart } from "./companions";
import { updateLampsBehind } from "./lampsBehind";
import {
  NEXUS,
  TURN,
  UPGRADES,
} from "./config";
import { updateChanDoors } from "./chanDoors";
import { closeTerminal, openTerminal, terminalInReach } from "./commands";
import { enterFloor } from "./floors";
import {
  angleDifference,
  castRay,
  countStepsOfRobots,
  createRandom,
  distanceBetween,
} from "./geometry";
import { updateDog } from "./dog";
import { updateDying } from "./dying";
import { updateHazards } from "./hazards";
import { updateIntern } from "./intern";
import { floorAt, isSolid, isVoid, updateLifts } from "./level";
import { createArena } from "./levelGenerator";
import { canKnock, knock } from "./knocking";
import { updateMetalDoors } from "./metalDoors";
import { applyLastEnding, cameWithIntern, dayAfter, isSomebodyElse } from "./lastEnding";
import { applyLessons } from "./lessons";
import { breakerInReach, pullBreaker, tellNexusToSit } from "./nexus";
import { canRingCounter, ringCounter, updatePickUp } from "./pickUp";
import { spawnNightShift } from "./nightShift";
import { updateShaking } from "./nightShiftGrab";
import { createNotes, updateNotes, watchPlayer } from "./notes";
import { canGoBack, canGoHome, canRing, goBack, goHome, ringBell, updateMorning } from "./morning";
import {
  basementBelow,
  canGoDownstairs,
  canGoOutside,
  canTakeKey,
  entranceUpstairs,
  frontDoorOf,
  goDownstairs,
  goInside,
  goOutside,
  goUpstairs,
  isAtBlockLift,
  stairwellInReach,
  takeKey,
} from "./panelki";
import {
  arriveThrough,
  isLeaving,
  leaveThrough,
  leaveThroughFrontDoor,
  updateArriving,
  updateLeaving,
} from "./passage";
import { isPeaceful } from "./peace";
import { answerPhone, phoneInReach, updatePhones } from "./phones";
import {
  createPlayer,
  eyesOf,
  lockerInReach,
  movePlayer,
  openLocker,
  pickUpNearbyItems,
} from "./player";
import { separateRobots, updateRobot } from "./robots";
import { keepOutOfRobots, keepOutOfThings } from "./makingRoom";
import { canInterruptStory, createStory, interruptStory } from "./quietFloor";
import { recordPlayer, type Yesterday } from "./recording";
import { updateCameras } from "./securityCameras";
import { dropItem } from "./spawn";
import { isRoomLit, isTorchWorking, toggleTorch, updateBattery } from "./torch";
import { isAtGenerator, pullCord } from "./snowPlaces";
import { goDown, updateSpecialFloor } from "./specialFloors";
import { sendRobotsHome } from "./dayOff";
import { updateDraught } from "./draught";
import { intercomInReach, openIntercom } from "./intercom";
import { FRONT_DOOR_INSIDE } from "./stairwell";
import { thingNearby, useThing } from "./basementThings";
import { copierInReach, pullPlug, updateCopiers } from "./copiers";
import { updateWrapped } from "./copies";
import { fallenInReach, updateFallen, updatePulling } from "./dayShift";
import { updateHum } from "./hum";
import { updateIceArrival, updateStuck } from "./iceWall";
import { riderInReach, takeFromRider, updatePaternoster } from "./paternoster";
import { openValve, updateValves, valveInReach } from "./valves";
import { lunchInReach, updateGrab, updateLying, updateReaching } from "./lunch";
import { hideIn, hidingPlaceInReach, leaveLocker, updateHiding } from "./hiding";
import { knockOnRadiator, radiatorInReach, updateKnocking } from "./radiators";
import { canClockOut, clockOut } from "./timeCards";
import { noticeWindow } from "./windowBelow";
import { fuseBoxInReach, leverInReach, takeFromBox, throwLever, updateWiring } from "./wings";
import { canPutOnSuit, needsSuit, putOnSuit, refuseLift, updateDressing } from "./suit";
import { updateVents } from "./vents";
import type {
  ChanMood,
  Ending,
  Game,
  HeldButtons,
  Input,
  LastEnding,
  PassageKind,
  Robot,
  UpgradeId,
} from "./types";
import { canGuessNumber, canPullSword, guessNumber, pullSword } from "./vault";
import { goUp, startWayUp, updateWayUp } from "./wayUp";
import {
  askHelper,
  isAtLiftBelow,
  isHerRoomOver,
  isHoldingPlug,
  leaveHerRoom,
  pressButtonBelow,
  questionNow,
} from "./herRoom";
import { canKeepWord, keepWord, rememberBus } from "./busMemories";
import {
  canGetOff,
  canGreetHim,
  canPressStop,
  getOff,
  greetHim,
  isOnSeat,
  seatInReach,
  standUp,
  takeSeat,
} from "./busRide";
import { canGetIn, getIn, keepOutOfBus } from "./busStop";
import { answerVoice, pressStop } from "./busTalk";
import { canPetCat, canSitDown, getUp, isSitting, petCat, sitDown } from "./herRoomRest";
import { updateHands } from "./handling";
import { createRope } from "./rope";
import { updateShots } from "./shots";
import { useSudo } from "./sudo";
import { noticeStorey } from "./storeyRules";
import { storeyOf } from "./storeys";
import { askServer, serverInReach } from "./clubThings";
import { printerInReach, startPrinting, updatePrinters } from "./printer3d";
import {
  buttonInReach,
  callNext,
  lineInReach,
  pullLine,
  pullTicket,
  ticketMachineInReach,
  updateHelpdesk,
} from "./helpdesk";
import { updateYesterday } from "./yesterday";

const NO_BUTTONS: HeldButtons = {
  attack: false,
  raise: false,
  reload: false,
  run: false,
  jump: false,
  torch: false,
  sudo: false,
  sit: false,
  use: false,
};
export const NO_INPUT: Input = {
  ...NO_BUTTONS,
  forward: 0,
  sideways: 0,
  turn: 0,
  look: 0,
  crouch: false,
};

const LIFT_REACH = 0.9;
const LIFT_HEAL = 35;
const ROUTE_UPDATE_INTERVAL = 0.2;

/* yesterday, lastEnding and knowsHerName are about earlier runs in this browser. */
export function createGame(
  seed: number,
  floor = 0,
  chanMood: ChanMood = "curious",
  yesterday: Yesterday | null = null,
  lastEnding: LastEnding | null = null,
  knowsHerName = false,
): Game {
  /* Somebody new has no yesterday, doesn't know her, and she doesn't know them. */
  const isNewHere = isSomebodyElse(lastEnding);
  const game: Game = {
    seed,
    dayOff: null,
    random: createRandom(seed),
    status: "playing",
    time: 0,
    floor,
    level: createArena(),
    player: createPlayer(),
    robots: [],
    shots: [],
    items: [],
    wrecks: [],
    lockers: [],
    cameras: [],
    vents: [],
    cables: [],
    fans: [],
    terminals: [],
    openTerminal: null,
    deal: null,
    phones: [],
    nextCallAt: Infinity,
    robotsKnownUntil: 0,
    intern: null,
    hasMetIntern: cameWithIntern(lastEnding),
    internDiedAt: null,
    internFetchesAt: 0,
    props: [],
    events: [],
    heldButtons: { ...NO_BUTTONS },
    entrance: { x: 0, y: 0 },
    exit: { x: 0, y: 0 },
    fusesFound: 0,
    fusesNeeded: 0,
    liftPowered: false,
    upgradeChoices: [],
    stepsToPlayer: new Int16Array(0),
    stepsUpdatedAt: 0,
    seenTiles: new Set(),
    nightShiftArrivesAt: Infinity,
    nextAmbushAt: Infinity,
    nextSupplyAt: 0,
    chanMood: isNewHere ? "curious" : chanMood,
    chanActsAt: 25,
    chanMovesDoorAt: Infinity,
    torchDeadUntil: 0,
    cablesOffUntil: 0,
    fansOffUntil: 0,
    lightsUntil: 0,
    lightsAreOn: false,
    lastSafePlace: { x: 0, y: 0, z: 0 },
    isFalling: false,
    rope: createRope(),
    helpdesk: null,
    levelSeed: seed,
    floorStartedAt: 0,
    draught: 0,
    yesterday: isNewHere ? null : yesterday,
    recording: null,
    isRepeatedLevel: false,
    hasMetYesterday: false,
    special: null,
    passage: null,
    shift: [],
    timeCards: [],
    hasClockedOutSelf: false,
    thinksOf: null,
    wiring: null,
    knocking: null,
    hasSeenWindow: false,
    hiding: null,
    grab: null,
    wrapped: null,
    stuckToIce: null,
    iceArrivesAt: Infinity,
    iceVisits: 0,
    iceHints: { hits: 0, hasHurried: false, hasLeft: false },
    isInTheIce: false,
    ride: null,
    riderHintAt: null,
    riderHints: 0,
    hasMetClubServer: false,
    pulledFor: 0,
    dressing: null,
    liftRefusedAt: null,
    notes: createNotes(),
    diary: [],
    stuckLift: null,
    shaft: null,
    snow: null,
    panelki: null,
    heap: null,
    vault: null,
    morning: null,
    herRoom: null,
    busRide: null,
    busDueAt: null,
    takesBus: false,
    busAnswers: null,
    wayUp: null,
    memories: [],
    story: createStory([]),
    nextId: 1,
    kills: 0,
    broken: {},
    killsBeforeFloor: 0,
    silentKills: 0,
    damageTaken: 0,
    shotsFired: 0,
    shotsHit: 0,
    missStreak: 0,
    hitStreak: 0,
    killer: null,
    bodyFall: null,
    wedged: { x: 0, y: 0, time: 0 },
    sparedNexus: false,
    ending: null,
    knowsHerName: knowsHerName && !isNewHere,
    isNewHere,
    day: dayAfter(lastEnding),
    hasCalledKitchen: false,
  };
  enterFloor(game, floor);
  applyLastEnding(game, lastEnding);
  return game;
}

export function updateGame(game: Game, playerInput: Input, seconds: number) {
  if (game.status === "dead") updateDying(game, seconds);
  if (game.status !== "playing") return;
  if (isLeaving(game)) {
    game.time += seconds;
    if (updateLeaving(game, seconds)) arrive(game);
    return;
  }
  if (game.dressing) {
    game.time += seconds;
    updateDressing(game, seconds);
    return;
  }
  const input = allowedInput(game, playerInput);
  const eventsBefore = game.events.length;
  game.time += seconds;
  updateArriving(game, seconds);

  moveLifts(game, seconds);
  updatePaternoster(game, seconds);
  updateMetalDoors(game, seconds);
  const storey = storeyOf(game.level, game.player);
  movePlayer(game, input, seconds);
  if (!isOnSeat(game)) keepOutOfThings(game, input, seconds);
  keepOutOfBus(game);
  noticeStorey(game, storey);
  updateHiding(game, input, seconds);
  updateGrab(game, input, seconds);
  updateShaking(game, input, seconds);
  updateWrapped(game, input, seconds);
  updateStuck(game, input, seconds);
  if (!isStillPlaying(game)) return;
  if (game.busRide && playerInput.choice !== undefined) answerVoice(game, playerInput.choice);
  handleButtons(game, input, seconds);
  game.heldButtons = {
    attack: input.attack,
    raise: input.raise,
    reload: input.reload,
    run: input.run,
    jump: input.jump,
    torch: input.torch,
    sudo: input.sudo,
    sit: input.sit,
    use: input.use,
  };
  if (!isStillPlaying(game)) return;
  const newEvents = game.events.slice(eventsBefore);
  recordPlayer(game, input, newEvents);
  watchPlayer(game, newEvents, seconds);
  applyLessons(game, newEvents);
  updateNotes(game);
  updateIntern(game, newEvents, seconds);
  updateHazards(game, seconds);
  if (!isStillPlaying(game)) return;

  updateRoutes(game);
  updateYesterday(game);
  updateSpecialFloor(game, seconds);
  updateDraught(game);
  updateWayUp(game);
  updateLampsBehind(game);
  rememberBus(game);
  updateDog(game, seconds);
  if (game.special === "morning" && updateMorning(game)) finishGame(game, game.morning!.choice!);
  if (isHerRoomOver(game)) finishGame(game, "unplugged");
  if (!isStillPlaying(game)) return;
  if (game.time > game.nightShiftArrivesAt) spawnNightShift(game);

  updateFallen(game, seconds);
  updateLying(game, seconds);
  if (!isStillPlaying(game)) return;
  updateCopiers(game, seconds);
  updateHum(game, seconds);
  updateHelpdesk(game, seconds);
  updatePickUp(game);
  updatePrinters(game, seconds);
  updateValves(game, seconds);
  updateIceArrival(game);
  updateWiring(game, seconds);
  updateKnocking(game);
  noticeWindow(game);
  sendRobotsHome(game);
  for (const robot of [...game.robots]) {
    if (robot.health > 0) updateRobot(game, robot, seconds);
  }
  game.robots = game.robots.filter((robot) => robot.health > 0);
  separateRobots(game);
  keepOutOfRobots(game);
  keepCompanionsApart(game);
  updateCameras(game, seconds);
  updateVents(game, seconds);
  updatePhones(game, seconds);
  updateBattery(game, seconds);
  updateShots(game, seconds);
  if (!isStillPlaying(game)) return;

  pickUpNearbyItems(game);
  letChanInterfere(game);
  if (!game.special) updateChanDoors(game);
  const isOnFoot = game.special === "morning" || game.special === "snow";
  const canLeave = game.liftPowered && !isOnFoot;
  if (!canLeave || !isAtLift(game)) return;
  if (needsSuit(game)) refuseLift(game);
  else if (game.herRoom) leaveHerRoom(game);
  else leaveThrough(game, wayOut(game));
}

/* What the player is able to do right now. */
function allowedInput(game: Game, input: Input): Input {
  if (game.openTerminal) return inputWhileTyping(game, input);
  if (game.panelki?.intercom) return { ...NO_INPUT, turn: input.turn, look: input.look };
  if (game.stuckToIce) return { ...NO_INPUT, use: input.use };
  if (game.rope.hanging) {
    const { turn, look, forward, use, torch } = input;
    return { ...NO_INPUT, turn, look, forward, use, torch };
  }
  if (game.ride) return { ...NO_INPUT, turn: input.turn, look: input.look, use: input.use, torch: input.torch };
  /* It holds both arms. */
  if (game.grab?.by === "night") return { ...NO_INPUT, use: input.use, sudo: input.sudo };
  if (game.grab) {
    const { use, attack, weapon, sudo } = input;
    return { ...NO_INPUT, use, attack, weapon, sudo };
  }
  /* Blind, and with both hands on the paper. */
  if (game.wrapped) return { ...input, attack: false, raise: false, reload: false, run: false };
  if (game.hiding) {
    const { turn, look, use, run, forward } = input;
    return { ...NO_INPUT, turn, look, use, run, forward };
  }
  if (game.pulledFor > 0) return { ...NO_INPUT, turn: input.turn, look: input.look, use: input.use };
  if (game.herRoom && game.herRoom.leavesAt !== null) return NO_INPUT;
  if (isSitting(game) || isOnSeat(game)) {
    const { turn, look, use, forward, sideways } = input;
    /* Whoever wants to walk gets up first. */
    return { ...NO_INPUT, turn, look, use: use || forward !== 0 || sideways !== 0, crouch: !isOnSeat(game) };
  }
  /* On their knees in front of it. */
  if (isHoldingPlug(game)) return { ...NO_INPUT, use: input.use, crouch: true };
  const isLeaving = game.morning !== null && game.morning.choice !== null;
  if (isLeaving) return { ...NO_INPUT, turn: input.turn, look: input.look };
  if (isPeaceful(game)) {
    return { ...input, attack: false, raise: false, reload: false, sudo: false };
  }
  return input;
}

/* The keyboard is busy, but the mouse still works. */
function inputWhileTyping(game: Game, { turn, look }: Input): Input {
  const isPushedAway = distanceBetween(game.openTerminal!, game.player) > 2.2;
  if (isPushedAway) closeTerminal(game);
  return { ...NO_INPUT, turn, look };
}

/* A separate function, because the status can change halfway through updateGame(). */
function isStillPlaying(game: Game): boolean {
  return game.status === "playing";
}

/* ---------- buttons ---------- */

function handleButtons(game: Game, input: Input, seconds: number) {
  const { player, heldButtons } = game;
  const pressed = (button: keyof HeldButtons) => input[button] && !heldButtons[button];

  player.sitCooldown -= seconds;

  if (game.hiding) {
    if (pressed("use")) leaveLocker(game);
    return;
  }
  if (pressed("torch")) toggleTorch(game);

  const nexus = game.robots.find((robot) => robot.kind === "nexus");
  if (nexus && canDecideAboutNexus(game, nexus)) {
    if (pressed("use")) decideAboutNexus(game, nexus, true);
    else if (pressed("attack")) decideAboutNexus(game, nexus, false);
    return;
  }

  updateHands(game, input, seconds);
  if (pressed("sudo") && player.sudoReady) useSudo(game);
  if (pressed("sit") && nexus && canSit(game, nexus)) tellNexusToSit(game, nexus);
  const areHandsFree = !game.grab && !game.wrapped && !game.stuckToIce;
  if (pressed("use") && areHandsFree && !useInPanelki(game)) {
    const locker = lockerInReach(game);
    const terminal = terminalInReach(game);
    const phone = phoneInReach(game);
    const hidingPlace = hidingPlaceInReach(game);
    const fuseBox = fuseBoxInReach(game);
    const radiator = radiatorInReach(game);
    const copier = copierInReach(game);
    const valve = valveInReach(game);
    const rider = riderInReach(game);
    const server = serverInReach(game);
    const printer = printerInReach(game);
    const line = lineInReach(game);
    const breaker = breakerInReach(game);
    const isBesideBody = fallenInReach(game) !== null || lunchInReach(game) !== null;
    if (rider) takeFromRider(game, rider);
    else if (canPullSword(game)) pullSword(game);
    else if (canGuessNumber(game)) guessNumber(game);
    else if (canRing(game)) ringBell(game);
    else if (canGoHome(game)) goHome(game);
    else if (canGoBack(game)) goBack(game);
    else if (canInterruptStory(game)) interruptStory(game);
    else if (isAtLiftBelow(game)) pressButtonBelow(game);
    else if (questionNow(game)) askHelper(game);
    else if (canKeepWord(game)) keepWord(game);
    else if (canGetIn(game)) getIn(game);
    else if (game.busRide) useInBus(game);
    else if (isSitting(game)) getUp(game);
    else if (canSitDown(game)) sitDown(game);
    else if (canPetCat(game)) petCat(game);
    else if (isAtGenerator(game)) pullCord(game);
    else if (canPutOnSuit(game)) putOnSuit(game);
    else if (phone) answerPhone(game, phone);
    else if (terminal) openTerminal(game, terminal);
    else if (canClockOut(game)) clockOut(game);
    else if (leverInReach(game)) throwLever(game);
    else if (fuseBox) takeFromBox(game, fuseBox);
    else if (locker) openLocker(game, locker);
    else if (copier && !isBesideBody) pullPlug(game, copier);
    else if (valve) openValve(game, valve);
    else if (breaker) pullBreaker(game, breaker);
    else if (buttonInReach(game)) callNext(game);
    else if (canRingCounter(game)) ringCounter(game);
    else if (ticketMachineInReach(game)) pullTicket(game);
    else if (line) pullLine(game, line);
    else if (server && !isBesideBody) askServer(game, server);
    else if (printer && !isBesideBody) startPrinting(game, printer);
    else if (radiator && !isBesideBody) knockOnRadiator(game, radiator);
    else if (hidingPlace && !isBesideBody) hideIn(game, hidingPlace);
  }
  const isHolding = input.use && areHandsFree;
  if (lunchInReach(game)) updateReaching(game, isHolding, seconds);
  else updatePulling(game, isHolding, seconds);
}

function useInBus(game: Game) {
  const seat = seatInReach(game);
  if (isOnSeat(game)) standUp(game);
  else if (canGetOff(game)) getOff(game);
  else if (canPressStop(game)) pressStop(game);
  else if (canGreetHim(game)) greetHim(game);
  else if (seat) takeSeat(game, seat);
}

/* Returns false if there is nothing to use there. */
function useInPanelki(game: Game): boolean {
  const stairwell = stairwellInReach(game);
  const upstairs = entranceUpstairs(game);
  const thing = thingNearby(game);
  const intercom = intercomInReach(game);
  if (intercom !== null) openIntercom(game, intercom);
  else if (stairwell !== null) {
    leaveThroughFrontDoor(game, frontDoorOf(game, stairwell), { type: "stairwell", stairwell });
  } else if (canGoDownstairs(game)) openBasementDoor(game);
  else if (canGoOutside(game)) leaveThroughFrontDoor(game, FRONT_DOOR_INSIDE, { type: "yard" });
  else if (upstairs !== null) leaveThrough(game, "dark", { type: "stairwell", stairwell: upstairs });
  else if (thing) useThing(game, thing);
  else if (canTakeKey(game)) takeKey(game);
  else if (canKnock(game)) knock(game);
  else if (isAtBlockLift(game)) game.events.push({ type: "blockLiftRefused" });
  else return false;
  return true;
}

function canSit(game: Game, nexus: Robot): boolean {
  const isBusy = nexus.action === "charge" || nexus.action === "down";
  return !isBusy && game.player.sitCooldown <= 0;
}

/* NEXUS is down and the player is next to him: pat him or finish him. */
export function canDecideAboutNexus(game: Game, nexus: Robot): boolean {
  const isClose = distanceBetween(nexus, game.player) < NEXUS.mercyRange;
  return nexus.action === "down" && isClose;
}

/* It isn't over yet: the player still has to get out. */
function decideAboutNexus(game: Game, nexus: Robot, wantsToSpare: boolean) {
  const spared = wantsToSpare && !game.dayOff?.everybodyDies;
  game.sparedNexus = spared;
  if (!spared) game.kills++;
  game.events.push({ type: "nexusDecided", spared });
  startWayUp(game, nexus, spared);
}

function finishGame(game: Game, ending: Ending) {
  game.status = "won";
  game.ending = ending;
  game.events.push({ type: "won", ending });
}

/* ---------- the lift ---------- */

export function isAtLift(game: Game): boolean {
  const lift = { x: game.exit.x + 0.5, y: game.exit.y + 0.5 };
  const heightDifference = Math.abs(floorAt(game.level, lift.x, lift.y) - game.player.z);
  return distanceBetween(game.player, lift) < LIFT_REACH && heightDifference < 0.6;
}

/* Up is always on foot, and so is the way out of a lift that will never move again. */
function wayOut({ special, wayUp }: Game): PassageKind {
  const isStairs = wayUp !== null || special === "lift" || special === "panelki";
  return isStairs ? "dark" : "lift";
}

/* The player is through the door. */
function arrive(game: Game) {
  const { kind, goal } = game.passage!;
  switch (goal.type) {
    case "floor":
      leaveFloor(game);
      return;
    case "stairwell":
      if (kind === "frontDoor") goInside(game, goal.stairwell);
      else goUpstairs(game, goal.stairwell);
      break;
    case "yard":
      goOutside(game);
      break;
    case "basement":
      goDownstairs(game, goal.house, goal.entrance);
  }
  arriveThrough(game, kind);
}

/* The one with the way down in it is locked. */
function openBasementDoor(game: Game) {
  const goal = basementBelow(game);
  if (goal) leaveThrough(game, "dark", { type: "basement", ...goal });
  else game.events.push({ type: "basementLocked" });
}

function leaveFloor(game: Game) {
  if (game.wayUp) {
    goUp(game);
    return;
  }
  if (game.special) {
    goDown(game);
    return;
  }
  game.status = "choosingUpgrade";
  const available = (Object.keys(UPGRADES) as UpgradeId[]).filter(
    (upgrade) => !game.player.upgrades.includes(upgrade),
  );
  game.upgradeChoices = [];
  while (game.upgradeChoices.length < 3 && available.length > 0) {
    const index = Math.floor(game.random() * available.length);
    game.upgradeChoices.push(...available.splice(index, 1));
  }
}

export function chooseUpgrade(game: Game, upgrade: UpgradeId) {
  const isOffered = game.upgradeChoices.includes(upgrade);
  if (game.status !== "choosingUpgrade" || !isOffered) return;

  const { player } = game;
  player.upgrades = [...player.upgrades, upgrade];
  if (upgrade === "coffee") {
    player.maxHealth += 40;
    player.health += 40;
  }
  player.health = Math.min(player.maxHealth, player.health + LIFT_HEAL);
  goDown(game);
}

/* ---------- things that happen by themselves ---------- */

function moveLifts(game: Game, seconds: number) {
  const { level, player, robots } = game;
  const isStanding = (rider: { x: number; y: number; z: number }) =>
    rider.z <= floorAt(level, rider.x, rider.y) + 0.1;
  const riders = [player, ...robots].filter(isStanding);
  for (const lift of updateLifts(level, riders, seconds)) {
    game.events.push({ type: "liftMoves", ...lift.tiles[0] });
  }
}

function updateRoutes(game: Game) {
  if (game.time - game.stepsUpdatedAt < ROUTE_UPDATE_INTERVAL) return;
  /* There is no route to somebody who hangs over the edge, but there is one to where they stood. */
  const { player, level, lastSafePlace } = game;
  const isOverVoid = isVoid(level, player.x, player.y);
  game.stepsToPlayer = countStepsOfRobots(level, isOverVoid ? lastSafePlace : player);
  game.stepsUpdatedAt = game.time;
  rememberSeenTiles(game);
}

/* Fills in the map, but only as far as the player's light reaches. */
function rememberSeenTiles(game: Game) {
  const { player, level, seenTiles } = game;
  const rays = 48;
  const isInLitRoom = isRoomLit(game, player);
  for (let index = 0; index < rays; index++) {
    const angle = (index / rays) * TURN;
    const isInBeam = isTorchWorking(game) && angleDifference(angle, player.angle) < 0.5;
    const wall = castRay(level, eyesOf(player), angle, 0, isInBeam || isInLitRoom ? 11 : 4);
    seenTiles.add(wall.tileY * 1000 + wall.tileX);
    for (let distance = 0; distance < wall.distance; distance += 0.6) {
      const tileX = Math.floor(player.x + Math.cos(angle) * distance);
      const tileY = Math.floor(player.y + Math.sin(angle) * distance);
      seenTiles.add(tileY * 1000 + tileX);
    }
  }
}

/* If ISW-Chan likes the player she drops health when they're nearly dead. If she doesn't, she
   switches their torch off for a while when a robot is close. */
function letChanInterfere(game: Game) {
  const { player } = game;
  if (game.torchDeadUntil > 0 && game.time > game.torchDeadUntil) {
    game.torchDeadUntil = 0;
    game.events.push({ type: "torchReturns" });
  }
  if (game.time < game.chanActsAt) return;

  if (game.chanMood === "attached" && player.health < 35) {
    const inFront = {
      x: player.x + Math.cos(player.angle) * 0.9,
      y: player.y + Math.sin(player.angle) * 0.9,
    };
    const isBlocked = isSolid(game.level, inFront.x, inFront.y);
    dropItem(game, "heal", isBlocked ? player : inFront);
    game.chanActsAt = game.time + 60;
    game.events.push({ type: "chanHelps" });
  }

  const robotIsClose = game.robots.some(
    (robot) => robot.awareness === "hunting" && distanceBetween(robot, player) < 8,
  );
  /* In the lift there is enough going on already. */
  const isBusy = game.special === "lift";
  if (game.chanMood === "cold" && player.torchOn && robotIsClose && !isBusy) {
    game.torchDeadUntil = game.time + 7;
    game.chanActsAt = game.time + 60;
    game.events.push({ type: "torchDies" });
  }
}
