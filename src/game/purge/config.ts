/* The numbers behind LEGALLY DISTINCT.exe. Change the balance here. */

import type {
  AmmoType,
  Game,
  ItemKind,
  RobotKind,
  ShotKind,
  SpecialFloor,
  UpgradeId,
  WeaponId,
} from "./types";

export const FLOOR_COUNT = 5;
export const NEXUS_FLOOR = FLOOR_COUNT;
export const TURN = Math.PI * 2;

export const PLAYER = {
  body: { radius: 0.22, height: 0.75 },
  crouchedBody: { radius: 0.22, height: 0.5 },
  eyeHeight: 0.62,
  crouchedEyeHeight: 0.4,
  /* Where robots aim. */
  chestHeight: 0.4,
  health: 100,
  maxPlate: 100,
  maxBattery: 100,
  airAcceleration: 3.5,
  gravity: 14.5,
  /* A jump still counts this long after running off an edge or before landing. */
  jumpForgiveness: 0.12,
  /* The steepest angle to look up or down, as a slope. */
  maxPitch: 1.1,
  itemReach: 0.6,
  useReach: 1.4,
};

/* See walking.ts. In tiles per second, and shares of a full breath. */
export const WALK = {
  speed: 1.95,
  runSpeed: 3.6,
  sneakSpeed: 1.1,
  backwards: 0.68,
  sideways: 0.85,
  acceleration: 6,
  /* High enough for a table or a crate, and far enough for a gap in a bridge. */
  jumpSpeed: 5,
  strideLength: 0.98,
  breathPerSecond: 0.19,
  /* For somebody who trained: the same breath lasts a third longer. */
  breathOnLegDay: 0.75,
  breathBack: 0.15,
  breathPerJump: 0.16,
  canRunAgainFrom: 0.4,
  pantsEvery: 0.95,
};

/* The Day Shift, see dayShift.ts. Distances in tiles, times in seconds. */
export const DAY_SHIFT = {
  /* The player survives two of these. */
  damage: 34,
  push: 2,
  /* It starts to swing when it's this close, and throws itself forward. Stepping back doesn't help, stepping aside
     does: it can't change its mind halfway. */
  swingsWithin: 1.4,
  lungeSpeed: 2.3,
  closest: 0.5,
  reach: 1.2,
  arc: 0.7,
  swingTime: 0.4,
  pause: 0.85,
  stepsPerSecond: 4.4,
  screamTime: 0.9,
  /* Nobody gets to hit it while it's screaming. If somebody is this close, it stops screaming. */
  screamsBeyond: 1.9,
  /* Any other one that is closer than this wakes up from it. */
  wakesWithin: 8,
  /* A staple or a heavy blow stops it for a moment. */
  flinch: 0.42,
  toWall: 0.12,
  /* It talks to itself, and that can be heard from here. */
  muttersEvery: 5.2,
  mutterRange: 9,
  liesFor: 38,
  liesForSpread: 26,
  twitchesFor: 7,
  twitchesEvery: 0.7,
  riseTime: 2.2,
  healthAfter: 0.75,
  /* If the player is still there when it gets up. */
  remembersWithin: 7,
  pullTime: 1.8,
  pullReach: 0.95,
  /* What's left in the battery is good for the flashlight. */
  charge: 35,
  apart: 6,
};

/* The two halves of the first floor, see wings.ts. */
export const WINGS = {
  toWall: 0.42,
  elbowRoom: 1.3,
  /* In steps from the lever. */
  nearest: 16,
  furthest: 44,
  /* In tiles from the line between the wings. */
  fromMiddle: 5,
  dislikesCabinets: 14,
  lamps: { apart: 5, reach: 3, light: 0.6, between: 0.3 },
  /* Tiles per second, from the switch room outwards. */
  lampsPerSecond: 17,
  lampsTake: 3.2,
  walksToWall: 6,
  isAtWall: 0.35,
};

/* Next to the lift, see timeCards.ts. */
export const PUNCH_CLOCK = { toWall: 0.42, nextToLift: 1.45, elbowRoom: 0.9, thinksFor: 3.4 };

/* On the radiators, see radiators.ts. */
export const KNOCKING = {
  radiators: 5,
  apart: 9,
  elbowRoom: 1.1,
  toWall: 0.42,
  answersAfter: 2.1,
  between: 0.62,
  /* Until somebody knocks without being asked. */
  first: 40,
  pause: 55,
  pauseSpread: 45,
};

/* Under the ground, see windowBelow.ts. */
export const WINDOW = { fromStart: 16, elbowRoom: 1.2, seenFrom: 5, noticedFrom: 4.5, sill: 0.47 };

/* In a locker. Distances in tiles, times in seconds. */
export const HIDING = {
  doorTime: 0.4,
  turns: 0.5,
  looks: 0.35,
  breathEvery: 1.7,
  /* From a full breath that's about six seconds. */
  breathPerSecond: 0.165,
  breathBack: 0.16,
  canHoldAgainFrom: 0.3,
  /* Whoever saw the player less than this long ago has seen them climb in. */
  remembersFor: 0.35,
  standsWithin: 1.05,
  hearsWithin: 1.7,
  searchSpeed: 0.5,
  /* On its way there the time runs slower. */
  walkingCounts: 0.3,
  searchesFor: 3.4,
  searchesLonger: 0.7,
  othersSearchFor: 1.8,
  /* Before it hits again. */
  pauseAfter: 1.4,
  nightShiftWaits: 13,
  nightShiftIsNear: 5,
};

/* The suit at the end of the first floor. Distances in tiles, and moments in seconds after taking it. */
export const SUIT = {
  nextToLift: 1.45,
  elbowRoom: 1,
  againstWall: 0.3,
  /* The one in its locker. */
  lamp: { light: 0.62, range: 2.6 },
  refusesEvery: 9,
  turnSpeed: 7,
  offTheHanger: 0.3,
  /* The cloth comes down over the eyes, somebody does up the buckles, and then the eyes are free again. */
  clothFrom: 0.55,
  darkFrom: 1.15,
  saysAt: 1.4,
  /* The last one is tight. */
  buckles: [2.5, 2.95, 3.4, 4.2],
  lightFrom: 4.8,
  time: 5.5,
};

export const TORCH = {
  strength: 1.35,
  /* The size of the circle: half its width in radians, and as a share of half the screen. */
  beamAngle: 0.33,
  beamRadius: 0.36,
  range: 16,
  /* A full battery lasts 45 seconds, and takes over a minute to charge. */
  drainPerSecond: 2.2,
  chargePerSecond: 1.5,
  minimumToSwitchOn: 8,
  batteryItem: 50,
};

/* How far sounds carry, in tiles. */
export const LOUDNESS = {
  walking: 2,
  running: 5.5,
  panting: 2.6,
  /* In a locker. */
  breathing: 1.4,
  gasp: 3.4,
  landing: 4.5,
  bladeOnWall: 5,
  locker: 3.5,
  stapler: 7,
  knocking: 5.5,
  bigGun: 13,
  typing: 2.5,
  door: 7,
  metalDoor: 9,
  explosion: 9,
  sudo: 12,
};
/* From this loudness on, a robot that hears it attacks at once instead of just getting suspicious. */
export const ALARMING_LOUDNESS = 6;

interface WeaponConfig {
  name: string;
  description: string;
}

export const WEAPONS: Record<WeaponId, WeaponConfig> = {
  cutter: {
    name: "Paper Cutter",
    description: "the arm off an office guillotine. quiet. from behind, it only takes one",
  },
  stapler: {
    name: "Stapler",
    description: "for carpets and cables. six in a strip, and a lever after every one",
  },
  shredder: {
    name: "Shredder",
    description: "two cartridges. loud. everyone will know",
  },
  ping: {
    name: "Ping Cannon",
    description: "one shot. it takes a moment to think about it",
  },
  iswlibur: {
    name: "ISWlibur",
    description: "legally distinct from any other sword in any other stone",
  },
};
export const WEAPON_ORDER: WeaponId[] = ["cutter", "stapler", "shredder", "ping", "iswlibur"];

interface AmmoConfig {
  max: number;
  perBox: number;
  weapon: WeaponId;
}

export const AMMO: Record<AmmoType, AmmoConfig> = {
  staples: { max: 24, perBox: 4, weapon: "stapler" },
  toner: { max: 6, perBox: 2, weapon: "shredder" },
  pings: { max: 3, perBox: 1, weapon: "ping" },
};

export const PING = { speed: 15, bounces: 3, bounceMultiplier: 1.25, radius: 0.12 };
/* The hyper beam. */
export const ISWLIBUR = { damage: 420, nexusDamage: 190, range: 45, width: 0.5, kick: 4, recovery: 1.6 };
export const SUDO = { range: 12, time: 4.5 };

export const HEAL_AMOUNT = 20;
export const PLATE_AMOUNT = 40;
/* Share of each hit that armour plate takes. */
export const PLATE_ABSORBS = 0.6;

interface RobotConfig {
  name: string;
  health: number;
  radius: number;
  speed: number;
  /* Height of the robot, and how far it floats above the floor. */
  height: number;
  floats: number;
  /* Its lamps can be seen in the dark. For the others that's only just before they attack. */
  glows: boolean;
}

export const ROBOTS: Record<RobotKind, RobotConfig> = {
  /* It takes five swings from the front. From behind it takes one, because that does exactly this much. */
  dayshift: {
    name: "the Day Shift",
    health: 240,
    radius: 0.24,
    speed: 2.85,
    height: 0.8,
    floats: 0,
    glows: true,
  },
  sweeper: {
    name: "Sweeper",
    health: 26,
    radius: 0.3,
    speed: 2.7,
    height: 0.42,
    floats: 0,
    glows: false,
  },
  drone: {
    name: "Security Drone",
    health: 45,
    radius: 0.32,
    speed: 1.9,
    height: 0.5,
    floats: 0.42,
    glows: true,
  },
  walker: {
    name: "Rack Walker",
    health: 180,
    radius: 0.42,
    speed: 1.5,
    height: 0.96,
    floats: 0,
    glows: false,
  },
  printer: {
    name: "Printer",
    health: 80,
    radius: 0.38,
    speed: 0,
    height: 0.62,
    floats: 0,
    glows: true,
  },
  courier: {
    name: "Courier Bot",
    health: 45,
    radius: 0.3,
    speed: 2.9,
    height: 0.55,
    floats: 0,
    glows: false,
  },
  crawler: {
    name: "Cable Crawler",
    health: 42,
    radius: 0.27,
    speed: 3,
    height: 0.42,
    floats: 0,
    glows: false,
  },
  mouse: {
    name: "Mouse",
    health: 8,
    radius: 0.14,
    speed: 2.9,
    height: 0.18,
    floats: 0,
    glows: false,
  },
  vending: {
    name: "Vending Machine",
    health: 170,
    radius: 0.4,
    speed: 0,
    height: 1.15,
    floats: 0,
    glows: true,
  },
  firewall: {
    name: "Firewall",
    health: 120,
    radius: 0.36,
    speed: 1.3,
    height: 1,
    floats: 0,
    glows: false,
  },
  projector: {
    name: "Projector",
    health: 45,
    radius: 0.26,
    speed: 0,
    height: 0.36,
    floats: 0,
    glows: false,
  },
  dialup: {
    name: "Dial-Up",
    health: 420,
    radius: 0.32,
    speed: 2.8,
    height: 1.35,
    floats: 0,
    glows: false,
  },
  /* It can't be broken for good, see lunch.ts. */
  lunch: {
    name: "the Lunch Break",
    health: 310,
    radius: 0.34,
    speed: 1.42,
    height: 0.86,
    floats: 0,
    glows: false,
  },
  onhold: {
    name: "somebody on hold",
    health: 230,
    radius: 0.24,
    speed: 1.6,
    height: 0.78,
    floats: 0,
    glows: false,
  },
  root: {
    name: "ROOT",
    health: 420,
    radius: 0.24,
    speed: 1.62,
    height: 0.95,
    floats: 0,
    glows: false,
  },
  copy: {
    name: "a copy of somebody",
    health: 18,
    radius: 0.14,
    speed: 1.6,
    height: 0.74,
    floats: 0,
    glows: false,
  },
  /* It melts, see iceWall.ts. */
  ice: {
    name: "the ICE",
    health: 900,
    radius: 0.42,
    speed: 1.3,
    height: 1.4,
    floats: 0,
    glows: false,
  },
  echo: {
    name: "Yesterday's You",
    health: 230,
    radius: 0.24,
    speed: 5,
    height: 0.86,
    floats: 0,
    glows: false,
  },
  night: {
    name: "the Night Shift",
    health: Infinity,
    radius: 0.28,
    speed: 2.3,
    height: 1,
    floats: 0,
    glows: false,
  },
  off: {
    name: "OFF",
    health: 1900,
    radius: 0.3,
    speed: 0,
    height: 1.3,
    floats: 0,
    glows: true,
  },
  roof: {
    name: "the technician",
    health: 420,
    radius: 0.24,
    speed: 0,
    height: 2,
    floats: 0,
    glows: true,
  },
  heap: {
    name: "everything you broke",
    health: 1000,
    radius: 0.7,
    speed: 1.5,
    height: 1.6,
    floats: 0,
    glows: true,
  },
  nexus: {
    name: "NEXUS",
    health: 6600,
    radius: 0.75,
    speed: 2.5,
    height: 1.25,
    floats: 0,
    glows: true,
  },
  auger: {
    name: "Ice Auger",
    health: 70,
    radius: 0.28,
    speed: 2.6,
    height: 1.1,
    floats: 0,
    glows: false,
  },
  plow: {
    name: "Snowplow",
    health: 260,
    radius: 0.5,
    speed: 1.8,
    height: 1.1,
    floats: 0,
    glows: true,
  },
  caller: {
    name: "Cold Caller",
    health: 34,
    radius: 0.24,
    speed: 2,
    height: 0.56,
    floats: 0.45,
    glows: true,
  },
  kettle: {
    name: "Kettle",
    health: 36,
    radius: 0.24,
    speed: 2.7,
    height: 0.5,
    floats: 0,
    glows: false,
  },
  radiator: {
    name: "Radiator",
    health: 130,
    radius: 0.34,
    speed: 1.4,
    height: 0.7,
    floats: 0,
    glows: false,
  },
};

/* Who the "killed by" line names for each kind of shot. */
export const SHOT_OWNER: Record<ShotKind, string> = {
  bolt: "a Security Drone",
  paper: "a paper cut",
  slab: "a Rack Walker",
  can: "a can of warm cola",
  staple: "you. yesterday",
  ping: "your own ping",
  bark: "NEXUS",
};

interface FloorConfig {
  fuses: number;
  lockers: number;
  cameras: number;
  vents: number;
  cables: number;
  terminals: number;
  /* How many rooms wide the void is. It is always two rooms deep. */
  voidWidth: number;
  robots: Partial<Record<RobotKind, number>>;
  /* What lies around, if it's something else than on the other floors, and how much is in a box of staples. */
  looseItems?: ItemKind[];
  staplesPerBox?: number;
}

/* mouse counts packs, not single mice. */
export const FLOORS: FloorConfig[] = [
  {
    fuses: 2,
    lockers: 7,
    cameras: 1,
    vents: 1,
    cables: 2,
    terminals: 3,
    voidWidth: 2,
    looseItems: ["heal", "heal", "staples", "plate", "battery", "battery"],
    staplesPerBox: 6,
    /* Every one of them is a problem, not a target. */
    robots: { dayshift: 5, sweeper: 2 },
  },
  /* The canteen. It has its own rooms, see canteenPlan.ts, and the fuses have been eaten. */
  {
    fuses: 2,
    lockers: 6,
    cameras: 0,
    vents: 0,
    cables: 2,
    terminals: 2,
    voidWidth: 0,
    looseItems: ["staples", "staples", "heal", "heal", "plate", "battery", "battery"],
    staplesPerBox: 6,
    robots: { lunch: 4 },
  },
  /* Warm, and something in it is very cold. The ICE counts for a few of them, see iceWall.ts. */
  {
    fuses: 2,
    lockers: 7,
    cameras: 2,
    vents: 3,
    cables: 3,
    terminals: 3,
    voidWidth: 3,
    looseItems: ["heal", "heal", "heal", "staples", "staples", "plate", "battery", "battery"],
    robots: { dayshift: 2, walker: 1, dialup: 1, vending: 1 },
  },
  /* Three storeys on top of each other: it has to be quiet enough to hear them walk upstairs. */
  {
    fuses: 3,
    lockers: 8,
    cameras: 2,
    vents: 3,
    cables: 3,
    terminals: 4,
    voidWidth: 3,
    looseItems: ["heal", "heal", "heal", "staples", "staples", "toner", "plate", "battery", "battery", "battery"],
    robots: { dayshift: 2, walker: 1, dialup: 1 },
  },
  /* The helpdesk. Everybody who is on hold comes with the chairs, see helpdesk.ts. */
  {
    fuses: 3,
    lockers: 6,
    cameras: 0,
    vents: 0,
    cables: 2,
    terminals: 2,
    voidWidth: 0,
    looseItems: ["heal", "heal", "staples", "staples", "toner", "pings", "plate", "battery", "battery"],
    robots: { dayshift: 2 },
  },
];
export const MICE_PER_PACK = 3;
export const LOOSE_ITEMS: ItemKind[] = [
  "heal",
  "heal",
  "heal",
  "staples",
  "staples",
  "toner",
  "battery",
  "battery",
  "battery",
];
export const LOCKED_ROOM_ITEMS: ItemKind[] = ["plate", "toner", "heal"];

/* Robots get tougher, hit harder and act faster on deeper floors. */
export const healthMultiplier = (floor: number) => 1 + Math.min(floor, FLOOR_COUNT) * 0.06;
/* There are only a few of them, so every single one hurts. Most of all where the player has nothing yet. */
export const damageMultiplier = ({ floor, special }: Pick<Game, "floor" | "special">): number => {
  return special === null && floor < 2 ? 1.7 : 1;
};
export const delayMultiplier = (floor: number) => 0.96 - Math.min(floor, FLOOR_COUNT) * 0.03;

export const AWARENESS = {
  /* How far away a robot can see the player. */
  sightInLight: 12,
  sightInDark: 5,
  crouchMultiplier: 0.65,
  /* Half the width of its view, in radians. */
  sightAngle: 1,
  /* Closer than this it notices the player whichever way it looks, unless they crouch. */
  touchRange: 1.3,
  touchHeight: 2,
  suspicious: 0.35,
  noiseSuspicion: 0.45,
  givesUpAfter: 6,
  givesUpBeyond: 4,
  asleepChance: 0.3,
};

export const VENTS = {
  /* Above the floor. */
  height: 1.7,
  /* Rooms lower than this have no vents. */
  minRoomHeight: 2.1,
  minDistance: 2.2,
  maxDistance: 8,
  /* How far to the side or behind the player it has to be, in radians. */
  behindAngle: 1.3,
  /* The rattling is the player's warning. */
  rattleTime: 0.85,
  doubleChance: 0.25,
  firstAmbush: 50,
  minPause: 45,
  extraPause: 45,
};

/* The bottomless part of a floor. */
export const VOID = {
  /* Too deep for any light. */
  floor: -40,
  ceiling: 7,
  /* Falling this far is the end. From panicHeight on the player starts to scream. */
  deathHeight: -13,
  panicHeight: -0.8,
  pillars: 3,
  updrafts: 1,
  updraftTop: 2.6,
  ventilatorChance: 0.6,
  /* Seconds before the Night Shift is back after falling into it. */
  nightShiftReturns: 25,
};

export const CABLE = {
  /* Seconds: the whole rhythm, how long it sparks first, and how long it bites. */
  cycle: 3.4,
  warningTime: 0.7,
  liveTime: 0.7,
  radius: 0.95,
  /* Jumping higher than this is safe. */
  height: 0.5,
  damage: 20,
  robotDamage: 110,
};

export const FAN = {
  liftAcceleration: 36,
  liftSpeed: 7.5,
  /* Seconds: the whole rhythm of a ventilator, its warning, and how long it blows. */
  cycle: 6,
  warningTime: 0.9,
  blowTime: 1.8,
  windSpeed: 4.5,
  robotWindSpeed: 5.5,
  bladeRadius: 0.8,
  bladeDamage: 60,
};

export const TERMINAL = {
  uses: 3,
  range: 22,
  maxKills: 3,
  killDamage: 9999,
  effectTime: 25,
  /* Time goes slower while the player types. Not much slower. */
  timeScale: 0.6,
};

export const METAL_DOOR = {
  openGap: 1.62,
  /* Seconds to slide up or down. */
  openTime: 1.1,
  closeTime: 0.42,
  /* Per floor. The hallways of the sealed room count too. */
  maxClosed: 4,
  open: 4,
  nightShiftReturns: 30,
};

/* When ISW-Chan moves a door near the player. In seconds and tiles. */
export const CHAN_DOORS = {
  first: 18,
  pause: 24,
  extraPause: 20,
  retry: 0.5,
  range: 9,
  /* This many robots have to be on the other side before she helps. */
  rescueFrom: 2,
};

export const PHONE = {
  perFloor: 3,
  first: 28,
  /* Seconds between two calls. */
  pause: 34,
  extraPause: 26,
  range: 26,
  ringTime: 17,
  ringPause: 2.4,
  lureRange: 13,
  reach: 1.4,
  /* How long the map shows every robot. */
  knownFor: 20,
};
export const MISSING_ROBOT_NAME = "something";

export const INTERN = {
  body: { radius: 0.15, height: 0.4 },
  health: 5,
  hurtByBlast: 2,
  /* It keeps up with somebody who runs. */
  speed: 3.8,
  damage: 6,
  reach: 1.1,
  copyDelay: 0.45,
  followDistance: 1.35,
  /* It hides behind the player when something comes this close. */
  hidesFrom: 4.5,
  hidesBehind: 1,
  /* After this long, this far away, it takes a shortcut. */
  lostDistance: 11,
  lostTime: 5,
  speaksEvery: 32,
  fetchPause: 6,
  fetchRange: 10,
  safeTime: 1,
  deathHeight: -8,
  /* How much light it gives, and how far. */
  light: 0.16,
  lightRange: 2.6,
};

export const DEAL = {
  chance: 0.7,
  lieRange: 24,
  /* Seconds without light. */
  darkness: 60,
};

/* What a new run gets from the last ending: seconds with all the lamps on. */
export const LAST_ENDING = { lampsFor: 80 };

/* The way back up after NEXUS. */
export const WAY_UP = {
  /* Seconds after NEXUS. */
  stairsOpenAfter: 6,
  healPerFloor: 20,
  /* The share of the light that's left. */
  lightLeft: 0.4,
  phoneAfter: 9,
  /* How many of the Day Shift still fight, on every floor from the first one on. Nobody else does. */
  lamps: [3, 1, 2, 2, 0],
  /* They don't stand closer than this to where the player arrives. */
  lampsFrom: 9,
  /* The lamps that come on behind the player: how far apart, how far behind, and how many seconds between two. */
  lampsApart: 3.4,
  lampsBehind: 4.5,
  lampsEvery: 0.5,
  lampReach: 4.6,
  lampLight: 0.62,
  badgeReach: 0.9,
  /* What the heap throws. */
  brokenSpeed: 0.85,
  meetingLight: 0.95,
};

/* NEXUS, on the player's side. */
export const DOG = {
  body: { radius: 0.4, height: 0.7 },
  speed: 5.7,
  followDistance: 1.7,
  huntingRange: 6,
  reach: 1.15,
  damage: 95,
  biteCooldown: 0.75,
  biteTime: 0.28,
  barkPause: 5,
  lostDistance: 10,
  lostTime: 3,
  fallsBelow: -4,
};

/* The meetings the robots have about the player. */
export const NOTES = {
  mostLessons: 3,
  /* The share of a habit that still counts on the next floor. */
  keepsPerFloor: 0.35,
  /* Seconds before ISW-Chan reads it out loud. */
  readAfter: 7,
  readingDistance: 2.6,
};

/* What they do with it. */
export const LESSON = {
  dodgePause: 1.5,
  stepsBackWithin: 2.6,
  stepBackSpeed: 6,
  slowStepBack: 4,
  sideSpeed: 6,
  looksBehindWithin: 11,
  lookPause: 4,
  looksFor: 1.1,
  /* How much of the player's movement they count on, and the most they aim beside them. */
  leadShare: 0.75,
  mostLead: 0.55,
  batteryPerHit: 16,
};

export const DIAL_UP = {
  /* It hears this many times better than other robots. */
  hearing: 1.9,
  screamTime: 1.3,
  listenTime: 3,
  /* Faster than somebody who walks, and slower than somebody who runs. */
  chaseSpeed: 2.6,
  wanderSpeed: 0.8,
  reach: 0.95,
  damage: 36,
  /* After it has hit the player. */
  offlineFor: 3.6,
  robotDamage: 300,
  cooldown: 1.1,
};

export const RECORDING = {
  /* Seconds between two steps of a recording, and how many are kept: about 8 minutes. */
  interval: 0.125,
  maxSteps: 4000,
  /* Shorter runs aren't worth meeting again. */
  minSteps: 80,
};

export const YESTERDAY = {
  /* Seconds after the player arrives. Later if they're close by or looking, but not forever. */
  delay: 9,
  latest: 30,
  keepsAway: 4,
  waitTime: 3,
  sightRange: 9,
  reach: 1.35,
  bladeDamage: 32,
  shootingRange: 11,
  shotsPerBurst: 4,
};
export const ACCURACY_IS_BAD = 0.35;

/* The floors that come after a numbered one, in order. */
export const SPECIAL_FLOORS: Partial<Record<number, SpecialFloor[]>> = {
  0: ["lift"],
  1: ["shaft", "snow", "panelki"],
  2: ["quiet"],
  3: ["duel"],
  4: ["archive"],
};

/* How much damage a Firewall's wall can take before it falls apart. */
export const FIREWALL_SHIELD = 110;

/* Every miss in a row from here on can get a comment from ISW-Chan. */
export const MISSES_BEFORE_MOCKING = 4;
export const HITS_BEFORE_PRAISE = 12;

/* Chance of a tougher version of an ordinary robot. */
export const OVERCLOCKED = { chancePerFloor: 0.04, health: 1.5 };

export const CAMERA = {
  range: 8,
  /* Half the width of its view, and how far it turns to each side, in radians. */
  halfAngle: 0.42,
  sweepAngle: 0.8,
  sweepSpeed: 0.7,
  /* How high it hangs above the floor, and how big it is to shoot at. */
  mountHeight: 1.45,
  radius: 0.26,
  /* Seconds of being watched before the alarm goes off. */
  patience: 0.9,
  /* Robots this many steps away come running. */
  alarmSteps: 34,
  cooldown: 9,
};

export const NIGHT_SHIFT = {
  /* It counts as watched when it is this close to the middle of the view, in radians. */
  watchAngle: 0.5,
  watchRangeInLight: 12,
  watchRangeInDark: 3.5,
  touchRange: 0.75,
  /* Of all four shakes together. */
  damage: 30,
  /* It takes longer once it doesn't let go by itself any more. */
  tearTime: 1.2,
  tearTimeAgain: 1.9,
  /* Seconds before it comes back after touching the player, or after sudo. */
  backAfterTouch: 70,
  backAfterSudo: 60,
};

export const NEXUS = {
  /* One on every side of the chamber. */
  breakers: [
    { x: 13.5, y: 1.08, angle: Math.PI / 2 },
    { x: 25.92, y: 9.5, angle: Math.PI },
    { x: 13.5, y: 18.92, angle: -Math.PI / 2 },
    { x: 1.08, y: 9.5, angle: 0 },
  ],
  breakerLoudness: 11,
  darkerEveryTime: 0.62,
  /* How many times better he hears than others. */
  hearing: 1.7,
  hearsMoreEveryTime: 0.4,
  /* From this loudness on he doesn't have to hear it twice. */
  sureFrom: 5,
  listenTime: 2.4,
  crouchTime: 0.62,
  chargeSpeed: 8.8,
  longestCharge: 2.2,
  turns: 2.6,
  stepsPerSecond: 2.6,
  changesGoalAfter: 9,
  feelsWithin: 1.25,
  bites: 1.15,
  /* After a charge he goes after the scent, and this close he's sure. */
  followsWithin: 7,
  smellsWithin: 1.9,
  sniffSpeed: 1.5,
  wavers: 0.9,
  sniffTime: 6.5,
  damage: 38,
  push: 9,
  pause: 2.6,
  chews: 1.9,
  sitTime: 3.2,
  sitCooldown: 22,
  dazedTime: 2.4,
  mercyRange: 2.4,
};

interface UpgradeConfig {
  name: string;
  effect: string;
}

export const UPGRADES: Record<UpgradeId, UpgradeConfig> = {
  whetstone: { name: "Whetstone", effect: "the blade does half as much damage again" },
  socks: { name: "Two pairs of socks", effect: "robots only hear you from half as far" },
  bikeLight: { name: "Bike light", effect: "your flashlight lasts twice as long" },
  coffee: { name: "Night-shift coffee", effect: "40 more health" },
  staples: { name: "Industrial staples", effect: "every staple hits twice as hard" },
  grip: { name: "Work gloves with grip", effect: "weapons come up faster and kick less" },
  vest: { name: "Laminated vest", effect: "you take a fifth less damage" },
  legDay: { name: "Leg day", effect: "you can run a third longer, and jump higher" },
  lightFingers: { name: "Light fingers", effect: "every locker holds something extra" },
};

/* NEXUS's chamber. Digits are blocks to jump on: 1 is low, 3 is high. */
export const ARENA = [
  "###########################",
  "#######.............#######",
  "####...................####",
  "###.....................###",
  "##......1123...3211......##",
  "##.....##.........##.....##",
  "#......##.........##......#",
  "#.........................#",
  "#...11...............11...#",
  "#...22......###......22...#",
  "#...22......###......22...#",
  "#...11...............11...#",
  "#.........................#",
  "#......##.........##......#",
  "##.....##.........##.....##",
  "##......1123...3211......##",
  "###.....................###",
  "####...................####",
  "#######.............#######",
  "###########################",
];
export const ARENA_PLAYER_START = { x: 13.5, y: 17.5 };
export const ARENA_NEXUS_START = { x: 13.5, y: 6.5 };
