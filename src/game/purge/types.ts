/* The data the game works with. One tile is one unit. Angle 0 is east, clockwise. z is up. */

import type { Strike } from "./handlingConfig";
import type { Rope } from "./rope";
import type { IcePiece } from "./iceShape";
import type { AchievementId } from "./achievements";
import type { Fan, Level } from "./level";
import type { Notes } from "./notes";
import type { Story } from "./quietFloor";
import type { Recording, Yesterday } from "./recording";
import type { DiaryPage } from "./diary";
import type { QuestionId } from "./busTexts";

export interface Point {
  x: number;
  y: number;
}

export interface Point3 extends Point {
  z: number;
}

export type WeaponId = "cutter" | "stapler" | "shredder" | "ping" | "iswlibur";
export type AmmoType = "staples" | "toner" | "pings";
export type ItemKind = "heal" | "plate" | "fuse" | "battery" | AmmoType;
export type RobotKind =
  /* Only on the first floor. */
  | "dayshift"
  | "lunch"
  | "onhold"
  | "root"
  | "copy"
  /* Only on the third. */
  | "ice"
  | "sweeper"
  | "drone"
  | "walker"
  | "printer"
  | "courier"
  | "crawler"
  | "mouse"
  | "vending"
  | "firewall"
  | "projector"
  | "dialup"
  | "echo"
  | "night"
  | "off"
  | "roof"
  | "heap"
  | "nexus"
  /* Only where it's cold. */
  | "auger"
  | "plow"
  | "caller"
  | "kettle"
  | "radiator";
export type ShotKind = "bolt" | "paper" | "slab" | "can" | "staple" | "ping" | "bark";
/* jacket: it belonged to the last player, who died at home. */
export type LockerContent = ItemKind | "sweeper" | "intern" | "jacket" | "nothing";
export type UpgradeId =
  | "whetstone"
  | "socks"
  | "bikeLight"
  | "coffee"
  | "staples"
  | "grip"
  | "vest"
  | "legDay"
  | "lightFingers";

/* How the last hit on a robot was dealt. */
export type HitMethod =
  | "blade"
  | "backstab"
  | "shove"
  | "staple"
  | "shred"
  | "ping"
  | "reflect"
  | "explosion"
  | "sudo"
  | "void"
  | "cable"
  | "fan"
  | "command"
  | "dialup"
  | "door"
  | "intern"
  | "dog"
  | "beam"
  | "car";

export type NexusAction =
  | "prowl"
  | "listen"
  | "crouch"
  | "charge"
  | "sniff"
  | "dazed"
  | "sit"
  | "down";

/* asleep: switched off. patrol: awake, but hasn't noticed the player. hunting: it has. */
export type Awareness = "asleep" | "patrol" | "hunting";

export interface Robot extends Point3 {
  speedZ: number;
  id: number;
  kind: RobotKind;
  /* Like the player's. */
  size: number;
  health: number;
  maxHealth: number;
  /* Knockback speed, in tiles per second. */
  pushX: number;
  pushY: number;
  /* Which way it looks. */
  facing: number;
  awareness: Awareness;
  /* 0 to 1. At 1 it has noticed the player. */
  suspicion: number;
  /* Seconds since a hunting robot last saw the player. */
  lostFor: number;
  /* The ICE, after it has let somebody go: when it isn't there any more. */
  leavesAt?: number;
  /* Where a patrolling robot is walking to, and how long it still stands still. */
  patrolGoal: Point | null;
  restTime: number;
  /* Seconds until it can attack again. */
  cooldown: number;
  /* Seconds left of preparing an attack. The player can see this coming. */
  windup: number;
  shotsLeft: number;
  stunTime: number;
  /* Seconds left of flashing after a hit. */
  hurtTime: number;
  strafeSide: 1 | -1;
  /* Faster and tougher than the others of its kind. */
  isOverclocked: boolean;
  /* How much damage its wall can still take. Firewall only. */
  shield: number;
  /* How steeply it aims. Projector only, together with chargeAngle. */
  aimSlope: number;
  /* It was a wreck before, and it's still getting up until this game time. */
  isBroken: boolean;
  /* On the way back up, when nearly everybody else has stopped. */
  stillFights?: boolean;
  risesUntil: number;
  /* When it can use what it learned about the player again. */
  dodgesAt: number;
  /* Seconds it has been walking into something. */
  stuckTime: number;
  /* Seconds it has existed. Used for animation. */
  age: number;
  /* How far it has walked, in tiles. Moves its legs. */
  walked: number;
  /* A number that decides what it's wearing, or which of its parts are missing. */
  look: number;
  /* The Day Shift only: seconds left of screaming, and how often it has been knocked down. */
  screamTime: number;
  timesDown: number;
  /* While the player is in a locker: did it see that, how long has it been looking for them, and is it in front of
     it? */
  knowsLocker: boolean;
  searchTime: number;
  isLookingInside: boolean;
  /* Paula. She doesn't notice anybody. */
  isAtWindow: boolean;
  /* The Lunch Break only: what it has swallowed, and how much longer it's busy with its food. */
  belly: Belly | null;
  mealTime: number;
  /* Game time from which on another staple gets stuck in it. */
  jamsAgainAt: number;
  /* NIGHT SHIFT only: the player is looking at it, so it stands still. */
  frozen: boolean;
  /* The Night Shift: how far away the player was when it last moved. */
  closeTo: number;
  /* NEXUS only. */
  action: NexusAction;
  actionTime: number;
  chargeAngle: number;
  phase: number;
  /* Only for somebody who is on hold. */
  call?: Call;
  /* Only for ROOT. */
  growth?: Growth;
}

export interface Shot extends Point3 {
  speedZ: number;
  id: number;
  kind: ShotKind;
  speedX: number;
  speedY: number;
  damage: number;
  radius: number;
  fromPlayer: boolean;
  timeLeft: number;
  bouncesLeft: number;
  /* Only for shots that fall down again. */
  gravity?: number;
  /* The radius of its explosion, for shots that have one. */
  blast?: number;
}

/* The paper cutter while it is in the air. */
export interface Item extends Point {
  id: number;
  kind: ItemKind;
}

/* The shredder is the gun, not the mouth. */
export type Belly = "fuse" | "shredder" | "leftovers";

/* A Lunch Break that is lying down. */
export interface Fed {
  facing: number;
  /* On the floor, under its mouth. */
  mouth: Point;
  belly: Belly | null;
  fellAt: number;
  risesAt: number;
  times: number;
}

/* It has the player, see lunch.ts and nightShiftGrab.ts. */
export interface Grab {
  by: "lunch" | "night";
  robotId: number;
  time: number;
  /* How long the player has been pulling. */
  tornFor: number;
  /* Too weak to get out. */
  isMeal: boolean;
  /* The Night Shift: whether it has never done that before, and from when on it's over. */
  isFirst: boolean;
  letsGoAt: number | null;
}

/* A copy around the head of the player, see copies.ts. look says of whom. */
export interface Wrap {
  look: number;
  time: number;
  tornFor: number;
}

/* What ROOT is doing. See root.ts. */
export type RootState = "basking" | "coming" | "searching" | "going";

export interface Growth {
  state: RootState;
  /* Seconds in this state. */
  time: number;
  /* Under its lamp. */
  home: Point;
  /* Where there was light, and when that was. */
  light: Point | null;
  litAt: number;
  walkedAt: number;
}

/* What somebody on hold is doing. */
export type CallState =
  | "sitting"
  | "listening"
  | "staring"
  | "rising"
  | "up"
  | "called"
  | "returning"
  /* Over: in the chair, and on the floor. */
  | "hungUp"
  | "fallen";

export interface Call {
  state: CallState;
  /* Seconds in this state, and how long it takes until the next one. */
  time: number;
  waits: number;
  seat: Point & { angle: number };
  /* Where the cord goes into the wall. */
  socket: Point;
  number: number;
  /* Nothing holds it back any more. */
  isCut: boolean;
  walkedAt: number;
  /* Their number is on the display. */
  isNext?: boolean;
}

/* The mood in the waiting room. See helpdesk.ts. */
export interface Helpdesk {
  /* The number on the display. */
  serving: number;
  hasTicket: boolean;
  isMusicOn: boolean;
  angryUntil: number;
  /* When somebody pressed the button behind the counter. */
  pressedAt: number;
  wasOnDesk: boolean;
  /* The player's own, see yourTurn.ts. */
  turn: "waiting" | "now" | "givenUp";
  untilYourTurn: number;
  /* Only on the way back up, see pickUp.ts. */
  answer: PickUp | null;
}

export interface PickUp {
  saidLines: number;
  /* When something happens again. Infinity as long as nobody has rung the bell. */
  nextAt: number;
  isDone: boolean;
  isAnybodyThere?: boolean;
}

export interface Wreck extends Point {
  kind: RobotKind;
  /* This one doesn't get up again. */
  isStill?: boolean;
  /* The Day Shift only: it's lying there, and it isn't broken. */
  fallen?: Fallen;
  /* The Lunch Break only. */
  fed?: Fed;
  /* ROOT, without any light. */
  withered?: { facing: number; isMirrored: boolean };
  /* Somebody who was on hold. */
  caller?: Pick<Call, "socket" | "isCut"> & { state: "hungUp" | "fallen"; facing: number };
  /* For the paper of a copy: of whom. */
  look?: number;
  /* A piece of the ICE, see iceWall.ts. */
  ice?: { facing: number; piece: IcePiece; hasPlayerInside: boolean };
}

/* The two halves of the first floor. */
export type Wing = "A" | "B";

/* See wings.ts. */
export interface Wiring {
  /* The one that has power. Null as long as nobody has touched the lever. */
  wing: Wing | null;
  thrownAt: number;
  /* Where the lever is. */
  from: Point;
  /* How bright every tile is without power. */
  base: Float32Array;
}

/* See timeCards.ts. look says whose it is. */
export interface TimeCard {
  look: number;
  isClockedOut: boolean;
}

/* See radiators.ts. */
export interface Knocking {
  /* Knocks that are still to come. */
  left: number;
  nextAt: number;
  isAnswer: boolean;
  hasKnocked?: boolean;
}

/* See hiding.ts. */
export interface Hiding {
  locker: Locker;
  /* The way the locker looks, and with it the player. */
  front: number;
  enteredAt: number;
  hadTorchOn: boolean;
  backTo: Point;
  /* Seconds until the next breath. */
  breathesIn: number;
  isHolding: boolean;
  /* When somebody outside could last hear them. */
  heardAt: number;
}

export interface Fallen {
  facing: number;
  look: number;
  fellAt: number;
  risesAt: number;
  /* How often it has been lying there. */
  times: number;
}

export interface Locker extends Point {
  open: boolean;
  content: LockerContent;
}

/* Hangs on a wall. Shooting it breaks it. */
export interface SecurityCamera extends Point3 {
  id: number;
  /* The middle of the area it sweeps, and where it looks now. */
  baseAngle: number;
  angle: number;
  /* Seconds it has been watching the player. */
  watchTime: number;
  cooldown: number;
  isBroken: boolean;
}

export type VentState = "closed" | "rattling" | "open";

/* x and y are the tile in front of it, z is its middle. */
export interface Vent extends Point3 {
  wallX: number;
  wallY: number;
  state: VentState;
  /* Seconds until a rattling vent opens. */
  timeLeft: number;
  /* How many are inside. */
  crawlers: number;
}

/* A loose cable that hangs from the ceiling. */
export interface Cable extends Point {
  /* Shifts its rhythm, so that not every cable sparks at once. */
  phase: number;
  state: "off" | "warning" | "live";
  /* Ids of the robots it has already hit this time. 0 is the player. */
  alreadyHit: number[];
}

/* x and y are where it stands. */
export interface Terminal extends Point {
  usesLeft: number;
  /* ISW-Chan makes one offer per terminal. */
  hasOffered: boolean;
}

/* x and y are where it stands. */
export interface Phone extends Point {
  /* Seconds it keeps ringing. */
  ringsFor: number;
  /* It has been answered. */
  isDead: boolean;
}

/* A small robot that follows the player. */
export interface Intern extends Point3 {
  speedZ: number;
  angle: number;
  health: number;
  /* Can't be hurt until this game time. */
  safeUntil: number;
  /* Seconds it has been far away from the player. */
  lostFor: number;
  speaksAt: number;
  isMoving: boolean;
  /* In tiles. Older runs don't have this. */
  walked?: number;
  isDucking: boolean;
  swingTime: number;
  fetching: { itemId: number; steps: Int16Array; until: number } | null;
  isCarrying: ItemKind | null;
  /* What the player did, and when the Intern will do the same. */
  copies: { type: "jump" | "swing"; at: number }[];
}

/* Furniture that falls down the shaft together with the player. */
export interface Debris extends Point3 {
  kind: "chair" | "locker" | "terminal" | "phone" | "laptop";
  speedZ: number;
  hasHit: boolean;
}

export interface Shaft {
  phase: "bridge" | "falling" | "landing";
  /* Seconds in this phase. */
  time: number;
  /* How many tiles the walls have moved up. */
  fallen: number;
  speed: number;
  /* Where the player was when the bridge broke. */
  brokenAt: number | null;
  killsBefore: number;
  /* The first and the last open tile, from west to east. */
  left: number;
  right: number;
  nextRobotAt: number;
  nextDebrisAt: number;
  debris: Debris[];
}

/* Something to find in the snow. The player says a line when they get there. */
export interface SnowPlace extends Point {
  id:
    | "crash"
    | "busStop"
    | "lake"
    | "racks"
    | "pipe"
    | "generator"
    | "courtyard"
    | "swing"
    | "street"
    | "kiosk";
  radius: number;
  isFound: boolean;
}

export interface Wind {
  /* Where it blows to. */
  angle: number;
  /* 0 to 1. */
  strength: number;
  /* How far it has carried the snow so far. */
  driftX: number;
  driftY: number;
}

/* It only moves while nobody looks. */
export interface Snowman extends Point {
  isPlaced: boolean;
  isNoticed: boolean;
  timesNoticed: number;
  movesAt: number;
}

/* Line 2. It walks. */
export interface Bus extends Point {
  isHere: boolean;
  angle: number;
  /* Tiles walked, which also decides where its legs are. */
  walked: number;
  /* How many tiles it still has to go. */
  distanceLeft: number;
  comesAt: number;
  isNoticed: boolean;
  /* What it does at the stop, see busStop.ts. Null while it only passes by. */
  stop?: BusAtStop | null;
  /* Seen by somebody who is sitting in it: only its legs. */
  isAroundPlayer?: boolean;
}

export interface BusAtStop {
  /* arriving: on its way to the stop. leaving: getting up and walking off. */
  phase: "arriving" | "kneeling" | "waiting" | "leaving";
  /* Seconds. */
  time: number;
  /* From 0, on its long legs, to 1, on the ground with the doors open. */
  kneels: number;
  /* The player was close enough to get in. */
  wasSeen: boolean;
}

/* What the player has said on the bus: the number of the answer, or null for silence. */
export interface BusAnswers {
  waited: number | null;
  somebody: number | null;
  hasPromised: boolean;
  hasTold: boolean;
  /* On which floors ISW-Chan has already remembered something about it. */
  remembered: number[];
  /* The player is telling somebody what the last stop is called. */
  telling: { told: number; nextAt: number } | null;
}

/* Line 2, from the inside. */
export interface BusRide {
  phase: "gettingUp" | "walking" | "kneeling" | "arrived";
  /* Seconds since that began. */
  time: number;
  /* How many tiles it has walked. */
  walked: number;
  /* From 0, on the ground, to 1. */
  height: number;
  /* How far it leans, as a slope. */
  leanX: number;
  leanY: number;
  /* What is going to be said next, and when. */
  step: number;
  nextAt: number;
  /* Lines that still have to be said before the next step. */
  replies: string[];
  question: QuestionId | null;
  askedAt: number;
  /* The place where the player is sitting. */
  seat: Point | null;
  hasBeenAskedToSit: boolean;
  hasGreeted: boolean;
  greetedAt?: number;
  hasSaidBye: boolean;
  /* From 0 to 1: how white the windows are. */
  storm: number;
}

/* Only in the snow. */
export interface Snow {
  /* 0 to 100. */
  cold: number;
  /* When the cold hurts again. */
  bitesAt: number;
  killsBefore: number;
  wind: Wind;
  /* From 0, in the open, to 1, out of the wind. */
  shelter: number;
  places: SnowPlace[];
  /* How often the generator's cord was pulled, and when it started. */
  pulls: number;
  pulledAt: number;
  poweredAt: number | null;
  /* From the generator to the door. They come on one by one. */
  lamps: Point[];
  lampsLit: number;
  /* From 0 to 1. At 1 the ice breaks. */
  iceCrack: number;
  /* Where the player last stood on solid ground. */
  shore: Point;
  snowman: Snowman;
  bus: Bus;
  /* The one at the bus stop. */
  sign?: { isRead: boolean };
  /* Only for whoever looks at it from the bus: from 0 to 1, how much of the storm there is. */
  storm?: number;
}

/* Who is behind a door. caretaker: has the key to the basement. home: the player's own flat. kitchen:
   lets the player in. talks: only says something. robots: it isn't a person. */
export type FlatKind = "caretaker" | "home" | "kitchen" | "talks" | "robots" | "nobody";

/* Houses, entrances, storeys and doors are counted from 0. */
export interface Flat {
  house: number;
  /* Every house has a few front doors next to each other, each with its own stairs. */
  entrance: number;
  storey: number;
  /* Four doors on every floor, from 0 on the left to 3 on the right. The windows outside are in the same order. */
  side: number;
  kind: FlatKind;
  /* Null if there is nothing special about them. */
  neighbour: string | null;
  /* The light is on: in the window, in the peephole and under the door. */
  isLit: boolean;
  /* What happens when somebody knocks. The commands in it are explained in neighbours.ts. */
  script: string[];
  nextStep: number;
  door: "shut" | "opening" | "open";
  openedAt: number;
}

/* An apartment block, as it stands in the courtyard. In tiles. */
export interface House {
  /* Counted from 0. */
  number: number;
  left: number;
  top: number;
  /* The side with the front doors. */
  front: "north" | "south" | "east" | "west";
  /* Where somebody stands who wants to go in, from left to right. */
  entrances: Point[];
}

/* Apartment blocks and everybody who lives in them. */
export interface Estate {
  houses: House[];
  /* One for every door. See flatAt(). */
  flats: Flat[];
}

/* Nobody drives it. */
export interface Car extends Point {
  /* Which of the STREETS, and which side of it. */
  street: number;
  lane: number;
  /* 1 is east or south. */
  direction: 1 | -1;
  color: number;
  hasPassed: boolean;
  hasHonked: boolean;
}

/* How the player's body falls when they die. */
export interface BodyFall {
  /* The robot that is eating them, see swallowing.ts. Then there is nothing left that could fall. */
  eatenBy?: number;
  /* How high their eyes were when it began. */
  eyesWere?: number;
  /* Nothing moves any more. */
  isFrozen?: boolean;
  /* Seconds since then. */
  time: number;
  /* 1 is over to the right. */
  side: 1 | -1;
  /* By a car. */
  isThrown: boolean;
  hasLanded: boolean;
}

/* What stays behind when the player goes in or out. */
export interface PlaceMemory {
  level: Level;
  exit: Point;
  robots: Robot[];
  items: Item[];
  wrecks: Wreck[];
  props: Prop[];
  seenTiles: Set<number>;
}

/* The courtyard with the apartment blocks. */
export interface Panelki extends Estate {
  cars: Car[];
  /* For every street. */
  nextCarAt: number[];
  /* The stairwell the player is in, counted through all the houses: see stairwellOf(). Null outside. */
  stairwell: number | null;
  /* The door that is being answered, and when the next thing happens there. */
  talk: { flat: Flat; nextAt: number } | null;
  /* How much of the caretaker's address the player knows: the house, then the entrance, then the floor. */
  clues: number;
  hasKey: boolean;
  /* How often the player has knocked in every stairwell. Robots hear that. */
  knocks: number[];
  visitorsAt: number;
  hasSeenOwnDoor: boolean;
  hasSmelledSoup: boolean;
  /* Who will let the player in, see hosts.ts. In this order. */
  hosts: string[];
  courtyard: PlaceMemory | null;
  /* Null as long as the player hasn't been in there. */
  stairwells: (PlaceMemory | null)[];
  /* The house whose basement the player is in, or null. */
  basement: number | null;
  /* For every house. */
  basements: (PlaceMemory | null)[];
  thingsSeen: BasementThing[];
  /* The robots in the yard, and those in the basement, know that somebody has the key. */
  /* The one the player is typing on. call: it's ringing, and line is what somebody will say, or null. */
  intercom: { stairwell: number; call: { line: string | null; answersAt: number } | null } | null;
  /* How often the player has rung at flats that don't exist, and at their own. */
  wrongNumbers: number;
  callsHome: number;
  isYardAwake: boolean;
  isBasementAwake: boolean;
}

/* What people keep in the basement: one of these per house. */
export type BasementThing = "laundry" | "train" | "cinema" | "piano" | "cats" | "suitcase";

export type HeapAttack =
  | "bolts"
  | "slabs"
  | "paper"
  | "cans"
  | "sweepers"
  | "mice"
  | "leap"
  | "wall";

/* The pile of everything the player broke. Its position and health are those of a robot. */
export interface Heap {
  phase: "assembling" | "crawling" | "winding" | "attacking" | "collapsed" | "gone";
  /* Seconds in this phase. */
  time: number;
  /* 0 to 1. */
  size: number;
  /* The player hardly broke anything. */
  isTiny: boolean;
  /* How many robots it is made of. */
  total: number;
  attacks: HeapAttack[];
  current: HeapAttack | null;
  volleysLeft: number;
  /* Health it got back from wrecks. */
  eaten: number;
}

export interface Vault {
  /* The Intern walks to it, types the number, and then it's open. */
  state: "locked" | "walking" | "typing" | "open";
  time: number;
  lock: Point;
  sword: Point;
  hasSword: boolean;
  digits: number;
  /* When the player last guessed a number. */
  triedAt: number;
}

/* NEXUS, after he was spared. */
export interface Dog extends Point3 {
  /* The way he looks, and how far he has walked. Runs from before he had a body don't have this. */
  facing?: number;
  walked?: number;
  speedZ: number;
  isMoving: boolean;
  /* Seconds left with his mouth shut on something. */
  biteTime: number;
  cooldown: number;
  lostFor: number;
  barksAt: number;
}

/* The way back up, after NEXUS. */
export interface WayUp {
  startedAt: number;
  dog: Dog | null;
  /* The Intern's. */
  hasBadge: boolean;
  /* Where the player has walked on this floor, see lampsBehind.ts. Older runs don't have this. */
  trail?: (Point & { isLit: boolean })[];
  nextLampAt?: number;
  /* The lift with one more button, once the stairs are open, and when ISW-Chan lets that slip. See herRoom.ts. */
  below?: Point;
  belowKnownAt?: number;
  /* The player has pressed it. */
  goesBelow?: boolean;
}

/* The room below the last floor, with the laptop that ISW-Chan runs on. */
export interface HerRoom {
  lines: string[];
  told: number;
  nextLineAt: number;
  /* back: it has been out, and it isn't her any more. */
  plug: "in" | "out" | "back";
  /* When that last changed. */
  changedAt: number;
  /* After it came out, the player has to let go of the key first. */
  hasOpenHands: boolean;
  /* For how many seconds somebody has been pulling at the plug, or pushing it back in. */
  heldFor: number;
  /* How many lines there have been since then. */
  warned: number;
  timesLetGo: number;
  /* Null for somebody who isn't on the beanbag. */
  satDownAt: number | null;
  saidSitting: number;
  hasPetted: boolean;
  /* Questions for the program of 2019. */
  asked: number;
  /* When the doors of the lift began to shut behind the player. */
  leavesAt: number | null;
  hasSaidLastWords: boolean;
}

/* What the player sees between two places. dark: a staircase. */
export type PassageKind = "lift" | "dark" | "frontDoor";

/* floor: to the next one, whatever that is. The others are all in the courtyard. */
export type PassageGoal =
  | { type: "floor" }
  | { type: "stairwell"; stairwell: number }
  | { type: "yard" }
  | { type: "basement"; house: number; entrance: number };

/* The player is on their way out, or has just come in. */
export interface Passage {
  kind: PassageKind;
  goal: PassageGoal;
  /* The front door the player walks through. */
  door: Point | null;
  isArriving: boolean;
  /* Seconds. */
  time: number;
}

/* A floor as the player left it. */
export interface FloorMemory {
  level: Level;
  /* Where the player came in, and the tile of the lift down. */
  entrance: Point;
  lift: Point;
  robots: Robot[];
  items: Item[];
  wrecks: Wreck[];
  lockers: Locker[];
  cameras: SecurityCamera[];
  vents: Vent[];
  cables: Cable[];
  fans: Fan[];
  terminals: Terminal[];
  phones: Phone[];
  props: Prop[];
  seenTiles: Set<number>;
  kills: number;
}

/* home: with their own key. early: they rang the bell, and somebody was there. alone: with their own key,
   but they left everybody behind. unplugged: they took the lift down instead, and pulled her plug. */
export type Ending = "home" | "stayed" | "early" | "alone" | "unplugged";

/* What the browser remembers of it. */
export interface LastEnding {
  ending: Ending;
  /* The Intern was still alive. */
  hadIntern: boolean;
  /* Only for whoever stayed: which day the next run is, and its seed. It's the same day again. */
  day?: number;
  seed?: number;
}

/* The last scene. */
export interface Morning {
  /* The player's own house, and two others. */
  estate: Estate;
  lines: string[];
  told: number;
  nextLineAt: number;
  choice: Ending | null;
  /* How often the player tried their own doorbell. */
  rings: number;
  chosenAt: number;
}

/* He repairs lifts. */
export interface Technician {
  action: "walking" | "listening" | "aiming" | "stabbing";
  /* Seconds left of it. */
  actionTime: number;
  goal: Point;
  /* When and where he last felt a noise. */
  heardAt: number;
  heard: Point;
  strideLength: number;
  /* His health the last time he pulled his leg back. */
  lastHealth: number;
  /* There is a hole in the ceiling. */
  hasTorn: boolean;
}

export interface StuckLift {
  phase: "riding" | "stuck" | "visited" | "lastCall" | "falling" | "arrived";
  /* Seconds in this phase. */
  time: number;
  /* How far it has gone down, in tiles. */
  travelled: number;
  /* Phone calls that were answered. */
  calls: number;
  /* How much lower the east and south side are, per tile, and how fast that changes. */
  leanX: number;
  leanY: number;
  leanSpeedX: number;
  leanSpeedY: number;
  groansAt: number;
  unbalancedFor: number;
  slips: number;
  technician: Technician | null;
}

export type DealKind = "doors" | "fuse" | "forget" | "heal";

/* Something ISW-Chan offers on a terminal. */
export interface Deal {
  kind: DealKind;
  isLie: boolean;
}

/* Furniture that only stands there. */
export interface Prop extends Point {
  kind:
    | "laptop"
    | "chair"
    | "flowers"
    | "cake"
    | "mug"
    | "ballotBox"
    | "plug"
    | "heater"
    | "pole"
    | "mast"
    | "generator"
    | "busStop"
    | "whiteboard"
    | "badge"
    | "can"
    | "nightShift"
    | "keypad"
    | "swordStone"
    | "homeDoor"
    | "doorbell"
    | "radiator"
    | "stove"
    | "kitchenTable"
    | "key"
    | "swing"
    | "birch"
    | "sled"
    | "shelf"
    | "boxes"
    | "bicycle"
    | "clock"
    | "deadLaptop"
    | "oldCake"
    | "tea"
    | "fallenDesk"
    | "fallenChair"
    | "hangingCables"
    | "hangingLamp"
    | "rubble"
    | "icicles"
    | "bucket"
    | "filingCabinet"
    | "suitLocker"
    | "punchClock"
    | "lever"
    | "fuseBox"
    | "riser"
    /* One of the Day Shift, after five o'clock. */
    | "colleague"
    /* The second floor. */
    | "copier"
    | "serverStack"
    | "floorCable"
    /* A radiator on the third floor. */
    | "valve"
    /* Somebody on the fourth floor who never got out of the lift. */
    | "rider"
    /* What stands and grows on the fourth floor. */
    | "growBench"
    | "vines"
    | "roots"
    | "microscope"
    | "glassware"
    | "stool"
    /* The club's, see clubThings.ts. */
    | "poster"
    | "arrowSign"
    | "serverLabel"
    | "printer3d"
    /* The helpdesk's, see helpdesk.ts. */
    | "helpDesk"
    | "helpdeskShelf"
    | "ticketMachine"
    | "nextButton"
    | "bench"
    | "wallPhone"
    /* In the chamber of NEXUS. */
    | "breaker"
    | BasementThing;
  /* How high above the floor it hangs. */
  above?: number;
  /* What it says on a clock. */
  text?: string;
  /* The way its front looks. Decided by modelOf.ts if it isn't given. */
  angle?: number;
  /* For a fuse box: where it is, and if somebody has taken the fuse. */
  wing?: Wing;
  isEmpty?: boolean;
  /* For a colleague, or somebody who is being copied: who it is. */
  look?: number;
  /* For a cable on the floor: where the next piece is. */
  bend?: "straight" | "left" | "right" | "end";
  /* For a copier: when it starts, and how long it's been printing. */
  printsAt?: number;
  printingFor?: number;
  /* For a valve: when somebody turned it. */
  openedAt?: number;
  /* It turns around all the time, in the showroom. */
  turns?: boolean;
}

/* The end of the ethernet cable, while it is stuck in something. */
export interface Player extends Point3 {
  angle: number;
  /* 1, or HOUSE_SCALE in a stairwell. */
  size: number;
  /* How far the player looks up or down, as a slope. 0 is level. */
  pitch: number;
  speedZ: number;
  isOnGround: boolean;
  /* On the first floor: how much breath is left for running, 0 to 1. */
  breath: number;
  isOutOfBreath: boolean;
  /* From the end of the first floor, see suit.ts. */
  hasSuit: boolean;
  /* Seconds since the player last stood on something, and since they pressed jump. */
  airTime: number;
  jumpPressedAgo: number;
  speedX: number;
  speedY: number;
  health: number;
  maxHealth: number;
  plate: number;
  torchOn: boolean;
  /* 0 to 100. */
  battery: number;
  crouching: boolean;

  weapon: WeaponId;
  weapons: WeaponId[];
  ammo: Record<AmmoType, number>;
  hands: Hands;

  /* Distance walked since the last footstep. */
  strideLength: number;
  sudoReady: boolean;
  sitCooldown: number;
  upgrades: UpgradeId[];
}

/* What the hands can be busy with. See handling.ts. */
export type HandWork = Strike | "switch" | "charge" | "lever" | "reload";

export interface Hands {
  /* How far the weapon is lifted, and how still it's held. Both from 0 to 1. */
  raised: number;
  steady: number;
  work: HandWork | null;
  /* Seconds since it started, and how long it takes. */
  time: number;
  length: number;
  /* The one moment of a strike that counts is over. */
  hasHit: boolean;
  /* The side the last strike came from. */
  side: 1 | -1;
  /* What comes out once this one is put away. */
  next: WeaponId | null;
  /* What is in the weapons themselves. The rest is in the pockets. */
  loaded: Record<AmmoType, number>;
  /* How much of the last kick is still to come, and how much of it comes back down. */
  kick: number;
  settle: number;
}

/* Buttons held in the previous step, to tell a press from a hold. */
export interface HeldButtons {
  attack: boolean;
  /* Lifts the weapon, for as long as it's held. */
  raise: boolean;
  reload: boolean;
  run: boolean;
  jump: boolean;
  torch: boolean;
  sudo: boolean;
  sit: boolean;
  use: boolean;
}

export interface Input extends HeldButtons {
  /* -1 to 1. */
  forward: number;
  sideways: number;
  /* Radians to turn in this step. */
  turn: number;
  /* How much to look up (positive) or down in this step. */
  look: number;
  crouch: boolean;
  weapon?: WeaponId;
  /* What to answer: the number key, counted from 0. */
  choice?: number;
}

/* What happened in a step. The screen turns these into sound, sparks and voice lines. */
export type GameEvent =
  | { type: "windsUp"; strike: Strike }
  | { type: "swing"; isHeavy: boolean }
  | { type: "shoot"; weapon: WeaponId }
  | { type: "outOfAmmo"; canReload: boolean }
  | { type: "charges" }
  | { type: "reloads"; weapon: WeaponId }
  | { type: "reloaded"; weapon: WeaponId }
  | { type: "pants" }
  | ({ type: "clang" } & Point3)
  | ({ type: "reflect" } & Point3)
  | ({ type: "wallHit" } & Point3)
  | ({ type: "robotHit"; height: number; damage: number } & Point)
  | ({ type: "robotKilled"; height: number; kind: RobotKind; method: HitMethod } & Point)
  | ({ type: "explosion"; radius: number } & Point3)
  | ({ type: "robotShoots"; kind: RobotKind } & Point)
  | ({ type: "sweeperBeeps" } & Point)
  | ({ type: "robotSuspicious" } & Point)
  | ({ type: "robotNotices"; kind: RobotKind } & Point)
  | ({ type: "robotGivesUp" } & Point)
  | ({ type: "doorBroken" } & Point)
  | ({ type: "nightShiftArrives" } & Point)
  | ({ type: "nightShiftMoves" } & Point)
  | ({ type: "nightShiftGrabs" } & Point)
  | ({ type: "nightShiftShakes" } & Point)
  /* It's gone again. */
  | ({ type: "nightShiftTouches" } & Point)
  | ({ type: "nightShiftLeaves" } & Point)
  | { type: "footstep"; loudness: number; isRunning: boolean }
  | { type: "torch"; on: boolean }
  | { type: "torchEmpty" }
  | ({ type: "ventRattles" } & Point)
  | ({ type: "ventOpens" } & Point3)
  | ({ type: "bite" } & Point)
  | ({ type: "beamCharges" } & Point)
  | ({ type: "beamFires" } & Point)
  | ({ type: "firewallBreaks" } & Point3)
  /* Something in the dark is moving. */
  | ({ type: "robotMoves"; kind: RobotKind } & Point)
  | { type: "shotMissed"; streak: number }
  | { type: "goodAim"; streak: number }
  | ({ type: "cableWarns" } & Point)
  | ({ type: "cableSparks" } & Point3)
  | ({ type: "windWarns" } & Point)
  | { type: "playerFalls" }
  | { type: "ropeCatches" }
  | { type: "ropePull" }
  | { type: "ropeTears" }
  | { type: "terminalOpens" }
  | { type: "commandWorks"; name: string }
  | ({ type: "dialUpScreams" } & Point)
  | ({ type: "dialUpHangsUp" } & Point)
  | ({ type: "metalDoorMoves"; isOpening: boolean } & Point)
  | ({ type: "metalDoorShuts" } & Point)
  | { type: "metalDoorHit"; number: number }
  | { type: "chanMovesDoor"; line: string }
  | ({ type: "phoneRings" } & Point)
  | { type: "phoneAnswered"; line: string }
  | { type: "internSpeaks"; line: string; isImportant?: boolean }
  | ({ type: "internDies" } & Point)
  | { type: "specialFloorEntered"; special: SpecialFloor }
  | { type: "distantSinging" }
  | ({ type: "plateFalls" } & Point)
  | { type: "bridgeBreaks" }
  | { type: "fallStarts" }
  | ({ type: "wallBursts" } & Point3)
  | ({ type: "debrisPasses" } & Point)
  | { type: "groundInSight" }
  | { type: "landsInSnow" }
  | ({ type: "offClicks" } & Point)
  | ({ type: "offCaught" } & Point3)
  | ({ type: "offVanishes" } & Point3)
  | { type: "offPhase"; phase: number }
  | ({ type: "offDies" } & Point)
  | ({ type: "slides" } & Point3)
  | { type: "windRises" }
  | { type: "freezing" }
  | { type: "placeFound"; id: SnowPlace["id"] }
  | { type: "snowmanSeen"; times: number }
  | { type: "busSeen" }
  | { type: "busSignRead"; minutes: number; isFirstTime: boolean }
  | { type: "busClockSet"; dueAt: number | null }
  | { type: "busComes" }
  | { type: "busWaits" }
  | { type: "busAtHome" }
  | { type: "busLeaves" }
  | ({ type: "busKneels"; isGettingUp: boolean } & Point)
  | { type: "busDoors"; isShutting: boolean }
  | { type: "busWalks"; isLeft: boolean }
  | { type: "busChimes" }
  | { type: "busAsks" }
  | ({ type: "busSteps" } & Point)
  | { type: "cordPulled"; starts: boolean }
  | ({ type: "lampLights" } & Point)
  | { type: "chanExplainsLamps" }
  | { type: "iceCracks"; amount: number }
  | { type: "iceBreaks" }
  | { type: "notesRead"; line: string }
  | ({ type: "robotDodges" } & Point)
  | ({ type: "cableCut" } & Point)
  | { type: "liftStops" }
  | { type: "liftGroans"; strength: number }
  | { type: "liftStrains" }
  | { type: "liftSlips" }
  | ({ type: "canHits" } & Point)
  | { type: "roofLands" }
  | ({ type: "roofSteps" } & Point)
  | ({ type: "roofListens" } & Point)
  | ({ type: "roofAims" } & Point)
  | ({ type: "roofStabs" } & Point)
  | ({ type: "roofTears" } & Point)
  | { type: "roofGone" }
  | { type: "brakesOff" }
  | { type: "liftArrives" }
  | { type: "draughtFelt"; isNextToLift: boolean }
  | { type: "moonOpens" }
  /* isNewHere: the last player died at home, and this one has never lived there. */
  | { type: "houseEntered"; isHome: boolean; isNewHere: boolean }
  | { type: "houseLeft" }
  | { type: "liftDoors"; isShutting: boolean }
  | { type: "stairsTaken" }
  | ({ type: "suitLockerOpens" } & Point)
  | { type: "liftRefuses" }
  | ({ type: "dayShiftMutters"; look: number } & Point)
  | ({ type: "dayShiftSwings" } & Point)
  | ({ type: "dayShiftFalls"; height: number } & Point)
  | ({ type: "dayShiftTwitches" } & Point)
  | ({ type: "dayShiftRises" } & Point)
  | { type: "batteryGrabbed" }
  | { type: "lockerShuts" }
  | { type: "lockerLeft" }
  | { type: "breathes"; isGasp: boolean }
  | { type: "heartBeats" }
  | ({ type: "looksInside" } & Point)
  | ({ type: "draggedOut" } & Point)
  | ({ type: "batteryPulled"; look: number } & Point)
  | { type: "chanThinks"; line: ChanThought }
  | { type: "clockedOut"; look: number | null; left: number }
  | { type: "achievement"; id: AchievementId }
  | ({ type: "leverThrown"; wing: Wing } & Point)
  | { type: "lampsComeOn"; distance: number }
  | ({ type: "radiatorKnocked" } & Point)
  | ({ type: "pipeKnocks"; isAnswer: boolean } & Point)
  | { type: "pipeIsDone"; wasSilent: boolean }
  | { type: "windowSeen" }
  | { type: "suitTaken" }
  | { type: "suitCloses" }
  | { type: "buckle"; isLast: boolean }
  | { type: "suitOn" }
  | { type: "frontDoorOpens" }
  | ({ type: "knocks" } & Point)
  | ({ type: "doorAnswers"; line: string } & Point)
  | ({ type: "nobodyAnswers" } & Point)
  | ({ type: "flatOpens"; isDark: boolean } & Point)
  | ({ type: "flatLightGoesOff" } & Point)
  | ({ type: "cupsPutDown" } & Point)
  | ({ type: "keyUnderDoor" } & Point)
  /* The second floor. */
  | ({ type: "lunchOpens" } & Point)
  | ({ type: "lunchMisses" } & Point)
  | ({ type: "lunchGrabs" } & Point)
  | ({ type: "lunchBites" } & Point)
  | { type: "tornLoose" }
  | { type: "playerEaten" }
  | ({ type: "lunchEats" } & Point)
  | ({ type: "lunchJams" } & Point)
  | ({ type: "lunchFalls"; height: number } & Point)
  | ({ type: "lunchTwitches" } & Point)
  | ({ type: "lunchRises" } & Point)
  | { type: "armGoesIn" }
  | ({ type: "bellyEmptied"; belly: Belly } & Point)
  | ({ type: "copierStarts" } & Point)
  | ({ type: "copyPrinted" } & Point)
  | ({ type: "copierDies" } & Point)
  | ({ type: "copyRustles" } & Point)
  | ({ type: "copyPinned" } & Point)
  | { type: "copyWraps"; look: number }
  | { type: "wrapTorn" }
  | ({ type: "serversHum"; isNextTo: boolean } & Point)
  /* The third floor. */
  | ({ type: "iceShrugs" | "iceHurries" } & Point)
  | { type: "iceLeaves" }
  | ({ type: "iceArrives"; hasPlayerInside: boolean; isAgain: boolean } & Point)
  | ({ type: "iceCreaks" } & Point)
  | ({ type: "iceKnocks" } & Point)
  | { type: "iceBreathes" }
  | ({ type: "iceIsThin" } & Point)
  | ({ type: "iceShatters"; hadPlayerInside: boolean } & Point)
  | ({ type: "sticksToIce" } & Point)
  | { type: "freezes" }
  | { type: "tornOffIce" }
  | { type: "playerFrozen" }
  | ({ type: "valveOpens" } & Point)
  | ({ type: "valveIsEmpty" } & Point)
  | ({ type: "steam"; angle: number } & Point)
  | ({ type: "breakerPulled"; left: number } & Point)
  | ({ type: "nexusListens" } & Point)
  | ({ type: "nexusGrowls" } & Point)
  | ({ type: "nexusSniffs" } & Point)
  | ({ type: "rootTurns" } & Point)
  | ({ type: "rootReaches" } & Point)
  | ({ type: "rootDrinks" } & Point)
  | ({ type: "rootFalls" } & Point)
  | { type: "sudoDenied" }
  /* The helpdesk. */
  | ({ type: "holdMusic"; bar: number } & Point)
  | { type: "musicStops" }
  | { type: "musicStarts" }
  | { type: "climbsOverDesk" }
  | { type: "ticketPulled" }
  | ({ type: "numberCalled"; number: number; isSomebodyThere: boolean } & Point)
  | { type: "yourTurn"; hasTicket: boolean }
  | { type: "turnGivenUp" }
  | { type: "counterRings" }
  | { type: "chanPicksUp"; line: string; isFirst: boolean }
  | ({ type: "callerListens" } & Point)
  | ({ type: "callerRises" } & Point)
  | ({ type: "callerReaches" } & Point)
  | ({ type: "cordTight" } & Point)
  | ({ type: "cordCut" } & Point)
  | ({ type: "lineDies"; wasStanding: boolean } & Point)
  /* The club's things. */
  | ({ type: "serverAnswers"; line: string } & Point)
  | ({ type: "printStarts" } & Point)
  | ({ type: "printerMoves" } & Point)
  | ({ type: "printDone" } & Point)
  /* The fourth floor. */
  | ({ type: "cabinPasses" } & Point)
  | { type: "ridesOver" }
  | { type: "ridesUnder" }
  | { type: "ridesOut"; isOverTheTop: boolean; hasMetRider: boolean }
  | ({ type: "wheelsTurn" } & Point)
  | ({ type: "riderLetsGo" } & Point)
  | { type: "fallsThrough"; storey: number }
  | { type: "blownThrough"; storey: number }
  | { type: "soupSmelled" }
  | { type: "ownDoorSeen"; isNewHere: boolean }
  | ({ type: "visitorsCome" } & Point)
  | ({ type: "televisionTalks" } & Point)
  | { type: "keyFound" }
  | { type: "blockLiftRefused" }
  | { type: "intercomOpens" }
  | ({ type: "intercomRings" } & Point)
  | ({ type: "intercomAnswers"; line: string } & Point)
  | { type: "intercomSilent" }
  | { type: "basementLocked" }
  | { type: "basementEntered" }
  | { type: "basementThingSeen"; id: BasementThing; isNewHere: boolean }
  | ({ type: "basementThingUsed"; id: BasementThing; isNewHere: boolean } & Point)
  /* It's making the noise it always makes. */
  | ({ type: "basementSound"; id: BasementThing } & Point)
  | ({ type: "callerSpeaks"; line: string } & Point)
  | ({ type: "callerRings"; isHeard: boolean } & Point3)
  | ({ type: "kettleWhistles" } & Point3)
  | ({ type: "augerDigs" } & Point)
  | ({ type: "augerComesUp" } & Point3)
  | ({ type: "plowRevs" } & Point)
  | ({ type: "plowCrashes" } & Point)
  | ({ type: "carHonks" } & Point)
  | ({ type: "carPasses" } & Point)
  | ({ type: "carHits" } & Point)
  | ({ type: "bodyFalls" } & Point)
  | { type: "memory"; line: string }
  | { type: "figureLeaves" }
  /* In her room. */
  | ({ type: "catPurrs" } & Point)
  | { type: "plugWiggles" }
  | { type: "plugOut" }
  | { type: "plugIn" }
  | { type: "helperSpeaks" }
  | { type: "counterJumps" }
  | { type: "yesterdayAppears"; line: string }
  | { type: "jump" }
  | { type: "landed"; impact: number }
  | ({ type: "liftMoves" } & Point)
  | ({ type: "cameraBroken"; height: number } & Point)
  | ({ type: "alarm" } & Point)
  | { type: "playerHurt"; damage: number; fromAngle: number; by: string }
  | { type: "playerDied"; killer: string }
  | { type: "pickup"; kind: ItemKind; newWeapon?: WeaponId }
  | { type: "lockerOpened"; content: LockerContent }
  | { type: "sudo" }
  | { type: "liftPowered" }
  | { type: "floorEntered"; floor: number }
  /* The player leaves a floor. save is everything the browser has to keep. */
  | { type: "runSaved"; save: string }
  | { type: "chanHelps" }
  | { type: "torchDies" }
  | { type: "torchReturns" }
  | { type: "nexusSits" }
  | { type: "nexusDown" }
  | { type: "heapWakes" }
  | ({ type: "heapWindsUp" } & Point)
  | ({ type: "heapCollapses" } & Point)
  | ({ type: "heapEats"; isMeal: boolean } & Point)
  | ({ type: "heapFalls"; wasTiny: boolean } & Point)
  | { type: "keypadBeeps"; digit: number }
  | { type: "vaultOpens" }
  | { type: "chanWondersAboutNumber" }
  | { type: "wrongNumber"; knowsSomebody: boolean }
  | { type: "swordPulled" }
  /* x, y and z are where it ends. */
  | ({ type: "hyperBeam" } & Point3)
  | { type: "nexusDecided"; spared: boolean }
  | { type: "stairsOpen" }
  | { type: "climbs"; floor: number; line: string }
  | { type: "badgeFound" }
  | ({ type: "dogBarks" } & Point)
  | { type: "bellRings" }
  | { type: "endingStarts"; ending: Ending }
  | { type: "won"; ending: Ending };

/* What she says a moment after a battery was pulled, or a card was punched. */
export type ChanThought =
  | "firstBattery"
  | "paula"
  | "everybodyOut"
  | "clockedOutSelf"
  | "riderHasIt"
  | "clubServers"
  | "riderStillHasIt";

/* lift: stuck between two floors. shaft: a bridge that collapses. snow: outside. panelki: a courtyard
   with apartment blocks. quiet: no robots, only a story. duel: OFF. archive: everything the player broke.
   meeting and morning are on the way back up. */
export type SpecialFloor =
  | "lift"
  | "shaft"
  | "snow"
  | "panelki"
  | "quiet"
  | "duel"
  | "archive"
  | "meeting"
  | "herRoom"
  | "bus"
  | "morning";

export type ChanMood = "cold" | "curious" | "attached";
export type GameStatus = "playing" | "choosingUpgrade" | "dead" | "won";

/* The easy version of the game, see dayOff.ts. */
export interface DayOff {
  /* What the player typed to get it. */
  word: string;
  everybodyDies: boolean;
  /* Nothing hurts the player until this game time. */
  safeUntil: number;
}

export interface Game {
  seed: number;
  /* Null in the normal game. */
  dayOff: DayOff | null;
  random: () => number;
  status: GameStatus;
  time: number;
  /* 0 to 4 are the building's floors, 5 is NEXUS's chamber. */
  floor: number;
  level: Level;
  player: Player;
  robots: Robot[];
  shots: Shot[];
  items: Item[];
  wrecks: Wreck[];
  lockers: Locker[];
  cameras: SecurityCamera[];
  vents: Vent[];
  cables: Cable[];
  fans: Fan[];
  terminals: Terminal[];
  /* The terminal the player is typing on. */
  openTerminal: Terminal | null;
  /* What ISW-Chan offers on that terminal. */
  deal: Deal | null;
  phones: Phone[];
  nextCallAt: number;
  /* The map shows every robot until this game time. */
  robotsKnownUntil: number;
  /* Null before it is found and after it has died. */
  intern: Intern | null;
  hasMetIntern: boolean;
  /* isElsewhere: on a floor between the numbered ones. */
  internDiedAt: { floor: number; isElsewhere: boolean } | null;
  internFetchesAt: number;
  props: Prop[];
  events: GameEvent[];
  heldButtons: HeldButtons;

  /* Where the player came in. */
  entrance: Point;
  exit: Point;
  fusesFound: number;
  fusesNeeded: number;
  liftPowered: boolean;
  upgradeChoices: UpgradeId[];

  /* How cold the air from the lift feels, 0 to 1. Only on the second floor, see draught.ts. */
  draught: number;
  /* Steps from every tile to the player, -1 where there is no route. */
  stepsToPlayer: Int16Array;
  stepsUpdatedAt: number;
  /* Tiles the player has seen, as y * 1000 + x. */
  seenTiles: Set<number>;

  nightShiftArrivesAt: number;
  /* In this run. Older ones don't have this. */
  timesShaken?: number;
  /* When the next vent may open. */
  nextAmbushAt: number;
  nextSupplyAt: number;
  chanMood: ChanMood;
  chanActsAt: number;
  chanMovesDoorAt: number;
  torchDeadUntil: number;

  /* What the player switched off on a terminal, until this game time. */
  cablesOffUntil: number;
  fansOffUntil: number;
  /* And the lights: on or off until this game time. */
  lightsUntil: number;
  lightsAreOn: boolean;

  /* Where the player last stood on something, and whether they are falling into the void. */
  lastSafePlace: Point3;
  isFalling: boolean;
  rope: Rope;
  /* Only on the fifth floor. */
  helpdesk: Helpdesk | null;

  /* The seed the current level was made with. */
  levelSeed: number;
  floorStartedAt: number;
  /* The last run, and the one that is being recorded. */
  yesterday: Yesterday | null;
  recording: Recording | null;
  /* This is the floor where the last run ended. */
  isRepeatedLevel: boolean;
  hasMetYesterday: boolean;
  /* Set on the floors between the numbered ones. game.floor is then still the one before it. */
  special: SpecialFloor | null;
  /* Only for a moment, between two places. */
  passage: Passage | null;
  /* Everybody who was on duty on the first floor, and the cards the player has found. */
  shift: number[];
  timeCards: TimeCard[];
  hasClockedOutSelf: boolean;
  /* ISW-Chan thinks of somebody for a moment before she says it. */
  thinksOf: { line: ChanThought; until: number } | null;
  wiring: Wiring | null;
  knocking: Knocking | null;
  hasSeenWindow: boolean;
  /* While the player is in a locker. */
  hiding: Hiding | null;
  /* On the second floor: something has the player, or is wrapped around their head. */
  grab: Grab | null;
  wrapped: Wrap | null;
  /* On the third floor: the player is stuck to the ICE, see iceWall.ts. */
  stuckToIce: { time: number; tornFor: number } | null;
  iceArrivesAt: number;
  /* How many times it has come in on this floor. */
  iceVisits: number;
  /* What the player has found out about it the hard way. */
  iceHints: { hits: number; hasHurried: boolean; hasLeft: boolean };
  /* The last player who touched it for too long was the one from the run before. */
  isInTheIce: boolean;
  /* On the fourth floor: in a cabin that is turning around, see paternoster.ts. */
  ride: { isOverTheTop: boolean; time: number } | null;
  /* When she says where the last fuse is, and how often she has done that. */
  riderHintAt: number | null;
  riderHints: number;
  /* One of the club's servers has answered in this run. */
  hasMetClubServer: boolean;
  /* Seconds that the player has been pulling at a battery, see dayShift.ts. */
  pulledFor: number;
  /* While the player is putting on the suit. */
  dressing: { time: number; locker: Point } | null;
  /* When the lift last didn't want to take the player without it. */
  liftRefusedAt: number | null;
  /* What the robots know about the player. */
  notes: Notes;
  /* What happened in this run, see diary.ts. */
  diary: DiaryPage[];
  /* What ISW-Chan tells on the quiet floor. */
  story: Story;
  stuckLift: StuckLift | null;
  shaft: Shaft | null;
  /* The weather. Also in the courtyard. */
  snow: Snow | null;
  panelki: Panelki | null;
  heap: Heap | null;
  vault: Vault | null;
  morning: Morning | null;
  herRoom: HerRoom | null;
  busRide: BusRide | null;
  /* When the bus really comes, like Date.now(). Null if nobody has read the sign yet. See busTimes.ts. */
  busDueAt: number | null;
  /* The player is on it. */
  takesBus: boolean;
  busAnswers: BusAnswers | null;
  /* Null on the way down. */
  wayUp: WayUp | null;
  /* The numbered floors, once the player has left them. */
  memories: (FloorMemory | null)[];

  nextId: number;
  kills: number;
  /* The same, for every kind of robot. */
  broken: Partial<Record<RobotKind, number>>;
  killsBeforeFloor: number;
  silentKills: number;
  damageTaken: number;
  shotsFired: number;
  shotsHit: number;
  /* Shots in a row that missed, or that hit. */
  missStreak: number;
  hitStreak: number;
  killer: string | null;
  /* Null as long as the player is alive. */
  bodyFall: BodyFall | null;
  /* Where the player got caught between two things, and for how long, see solidThings.ts. */
  wedged: Point & { time: number };
  sparedNexus: boolean;
  ending: Ending | null;
  /* From an earlier run: the player has seen what ISW means. */
  knowsHerName: boolean;
  /* The last player died at home, so this is somebody else. */
  isNewHere: boolean;
  /* How often the player has lived this day, from 1 on. It's always the 31st of October. */
  day: number;
  /* In that run one phone calls the kitchen of the last player. */
  hasCalledKitchen: boolean;
}
