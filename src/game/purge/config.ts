/* The numbers behind LEGALLY DISTINCT.exe. Change the balance here. */

import type {
  AmmoType,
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
  crouchSpeed: 2,
  quietSpeed: 2.9,
  runSpeed: 5.4,
  /* How quickly the running speed changes, on the ground and in the air. */
  acceleration: 12,
  airAcceleration: 3.5,
  /* Jumps about one tile high. */
  jumpSpeed: 5.4,
  gravity: 14.5,
  /* A jump still counts this long after running off an edge or before landing. */
  jumpForgiveness: 0.12,
  dashSpeed: 15,
  dashTime: 0.18,
  dashRecharge: 1,
  dashes: 2,
  /* The steepest angle to look up or down, as a slope. */
  maxPitch: 1.1,
  lungeWindow: 0.4,
  itemReach: 0.6,
  useReach: 1.4,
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
  running: 4,
  landing: 4.5,
  dash: 4,
  bladeOnWall: 5,
  locker: 3.5,
  stapler: 7,
  knocking: 5.5,
  bigGun: 13,
  hook: 3,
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
  ammo: AmmoType | null;
  cooldown: number;
}

export const WEAPONS: Record<WeaponId, WeaponConfig> = {
  cutter: {
    name: "Paper Cutter",
    description: "the arm off an office guillotine. quiet. from behind, it only takes one",
    ammo: null,
    cooldown: 0.34,
  },
  stapler: {
    name: "Stapler",
    description: "better than nothing",
    ammo: "staples",
    cooldown: 0.17,
  },
  shredder: {
    name: "Shredder",
    description: "loud. everyone will know",
    ammo: "toner",
    cooldown: 0.9,
  },
  ping: {
    name: "Ping Cannon",
    description: "bounces. hits harder every time it does",
    ammo: "pings",
    cooldown: 0.6,
  },
  iswlibur: {
    name: "ISWlibur",
    description: "legally distinct from any other sword in any other stone",
    ammo: null,
    cooldown: 0.95,
  },
};
export const WEAPON_ORDER: WeaponId[] = ["cutter", "stapler", "shredder", "ping", "iswlibur"];

interface AmmoConfig {
  max: number;
  perBox: number;
  weapon: WeaponId;
}

export const AMMO: Record<AmmoType, AmmoConfig> = {
  staples: { max: 90, perBox: 18, weapon: "stapler" },
  toner: { max: 24, perBox: 6, weapon: "shredder" },
  pings: { max: 18, perBox: 4, weapon: "ping" },
};

export const BLADE = {
  damage: 40,
  finisherDamage: 80,
  finisherCooldown: 0.55,
  comboWindow: 0.8,
  reach: 1.7,
  finisherReach: 2,
  lungeReach: 2.6,
  lungeMultiplier: 2,
  /* Against a robot that hasn't noticed the player. */
  backstabMultiplier: 6,
  arc: 0.95,
  finisherArc: 1.4,
  /* How far above or below the player the blade still hits. */
  verticalReach: 1.1,
  parryReach: 2,
  parryArc: 1.2,
  parrySpeedMultiplier: 1.7,
  parryDamageMultiplier: 4,
  throwSpeed: 13,
  throwTime: 0.75,
  throwDamage: 45,
  returnSpeed: 15,
  /* The thrown blade can hit the same robot again after this many seconds. */
  rehitTime: 0.28,
};

export const STAPLER = { damage: 15, spread: 0.05, push: 0.8 };
export const SHREDDER = { damage: 15, pellets: 9, spread: 0.3, push: 1.6 };
export const PING = { damage: 65, speed: 15, bounces: 6, bounceMultiplier: 1.25, radius: 0.12 };
/* The hyper beam. */
export const ISWLIBUR = { damage: 420, nexusDamage: 190, range: 45, width: 0.5, kick: 4 };
export const SUDO = { range: 12, damage: 500, nexusDamage: 180 };

export const HEAL_AMOUNT = 20;
export const PLATE_AMOUNT = 40;
/* Share of each hit that armour plate takes. */
export const PLATE_ABSORBS = 0.6;

interface RobotConfig {
  name: string;
  health: number;
  radius: number;
  speed: number;
  score: number;
  /* Height of the robot, and how far it floats above the floor. */
  height: number;
  floats: number;
  /* Its lamps can be seen in the dark. For the others that's only just before they attack. */
  glows: boolean;
}

export const ROBOTS: Record<RobotKind, RobotConfig> = {
  sweeper: {
    name: "Sweeper",
    health: 26,
    radius: 0.3,
    speed: 4.3,
    score: 60,
    height: 0.42,
    floats: 0,
    glows: false,
  },
  drone: {
    name: "Security Drone",
    health: 45,
    radius: 0.32,
    speed: 3.1,
    score: 100,
    height: 0.5,
    floats: 0.42,
    glows: true,
  },
  walker: {
    name: "Rack Walker",
    health: 180,
    radius: 0.42,
    speed: 1.7,
    score: 250,
    height: 0.96,
    floats: 0,
    glows: false,
  },
  printer: {
    name: "Printer",
    health: 80,
    radius: 0.38,
    speed: 0,
    score: 120,
    height: 0.62,
    floats: 0,
    glows: true,
  },
  courier: {
    name: "Courier Bot",
    health: 45,
    radius: 0.3,
    speed: 4.6,
    score: 200,
    height: 0.55,
    floats: 0,
    glows: false,
  },
  crawler: {
    name: "Cable Crawler",
    health: 42,
    radius: 0.27,
    speed: 4.9,
    score: 140,
    height: 0.42,
    floats: 0,
    glows: false,
  },
  mouse: {
    name: "Mouse",
    health: 8,
    radius: 0.14,
    speed: 4.6,
    score: 20,
    height: 0.18,
    floats: 0,
    glows: false,
  },
  vending: {
    name: "Vending Machine",
    health: 170,
    radius: 0.4,
    speed: 0,
    score: 220,
    height: 1.15,
    floats: 0,
    glows: true,
  },
  firewall: {
    name: "Firewall",
    health: 120,
    radius: 0.36,
    speed: 2.1,
    score: 200,
    height: 1,
    floats: 0,
    glows: false,
  },
  projector: {
    name: "Projector",
    health: 45,
    radius: 0.26,
    speed: 0,
    score: 160,
    height: 0.36,
    floats: 0,
    glows: false,
  },
  dialup: {
    name: "Dial-Up",
    health: 420,
    radius: 0.32,
    speed: 5.4,
    score: 600,
    height: 1.35,
    floats: 0,
    glows: false,
  },
  echo: {
    name: "Yesterday's You",
    health: 230,
    radius: 0.24,
    speed: 5,
    score: 1000,
    height: 0.86,
    floats: 0,
    glows: false,
  },
  night: {
    name: "the Night Shift",
    health: Infinity,
    radius: 0.28,
    speed: 4.6,
    score: 0,
    height: 1,
    floats: 0,
    glows: false,
  },
  off: {
    name: "OFF",
    health: 1500,
    radius: 0.3,
    speed: 0,
    score: 0,
    height: 1.3,
    floats: 0,
    glows: true,
  },
  roof: {
    name: "the technician",
    health: 420,
    radius: 0.24,
    speed: 0,
    score: 1500,
    height: 2,
    floats: 0,
    glows: true,
  },
  heap: {
    name: "everything you broke",
    health: 1000,
    radius: 0.7,
    speed: 1.5,
    score: 3000,
    height: 1.6,
    floats: 0,
    glows: true,
  },
  nexus: {
    name: "NEXUS",
    health: 6600,
    radius: 0.75,
    speed: 2.5,
    score: 5000,
    height: 1.25,
    floats: 0,
    glows: true,
  },
  auger: {
    name: "Ice Auger",
    health: 70,
    radius: 0.28,
    speed: 4.2,
    score: 180,
    height: 1.1,
    floats: 0,
    glows: false,
  },
  plow: {
    name: "Snowplow",
    health: 260,
    radius: 0.5,
    speed: 2.6,
    score: 500,
    height: 1.1,
    floats: 0,
    glows: true,
  },
  caller: {
    name: "Cold Caller",
    health: 34,
    radius: 0.24,
    speed: 3.2,
    score: 130,
    height: 0.56,
    floats: 0.45,
    glows: true,
  },
  kettle: {
    name: "Kettle",
    health: 36,
    radius: 0.24,
    speed: 4.4,
    score: 80,
    height: 0.5,
    floats: 0,
    glows: false,
  },
  radiator: {
    name: "Radiator",
    health: 130,
    radius: 0.34,
    speed: 2.1,
    score: 240,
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
}

/* mouse counts packs, not single mice. */
export const FLOORS: FloorConfig[] = [
  {
    fuses: 2,
    lockers: 7,
    cameras: 2,
    vents: 3,
    cables: 3,
    terminals: 3,
    voidWidth: 2,
    /* Only the simple ones. The rest can wait until people know how to hold a paper cutter. */
    robots: {
      sweeper: 5,
      drone: 5,
      printer: 2,
      walker: 1,
      mouse: 1,
      vending: 1,
      courier: 3,
    },
  },
  {
    fuses: 2,
    lockers: 7,
    cameras: 3,
    vents: 5,
    cables: 5,
    terminals: 3,
    voidWidth: 2,
    robots: {
      sweeper: 6,
      drone: 7,
      printer: 3,
      walker: 2,
      mouse: 1,
      vending: 1,
      firewall: 1,
      projector: 1,
      courier: 2,
    },
  },
  {
    fuses: 2,
    lockers: 7,
    cameras: 4,
    vents: 7,
    cables: 9,
    terminals: 3,
    voidWidth: 3,
    robots: {
      sweeper: 9,
      drone: 10,
      printer: 4,
      walker: 4,
      mouse: 2,
      vending: 2,
      firewall: 3,
      projector: 2,
      dialup: 1,
      courier: 2,
    },
  },
  {
    fuses: 3,
    lockers: 8,
    cameras: 5,
    vents: 7,
    cables: 11,
    terminals: 4,
    voidWidth: 3,
    robots: {
      sweeper: 10,
      drone: 11,
      printer: 5,
      walker: 5,
      mouse: 2,
      vending: 3,
      firewall: 4,
      projector: 3,
      dialup: 1,
      courier: 3,
    },
  },
  {
    fuses: 3,
    lockers: 8,
    cameras: 6,
    vents: 9,
    cables: 13,
    terminals: 4,
    voidWidth: 4,
    robots: {
      sweeper: 12,
      drone: 13,
      printer: 5,
      walker: 6,
      mouse: 2,
      vending: 4,
      firewall: 5,
      projector: 4,
      dialup: 2,
      courier: 3,
    },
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

/* On the first two floors, and on the way from one to the other, people are still learning how it works. */
const LEARNING = { damage: [0.65, 0.85], delay: [1.3, 1.1] };
/* Robots get tougher, hit harder and act faster on deeper floors. */
export const healthMultiplier = (floor: number) => 1 + Math.min(floor, FLOOR_COUNT) * 0.06;
export const damageMultiplier = (floor: number) =>
  LEARNING.damage[floor] ?? 0.96 + Math.min(floor, FLOOR_COUNT) * 0.07;
export const delayMultiplier = (floor: number) =>
  LEARNING.delay[floor] ?? 0.96 - Math.min(floor, FLOOR_COUNT) * 0.03;

export const AWARENESS = {
  /* How far away a robot can see the player. */
  sightInLight: 12,
  sightInDark: 5,
  crouchMultiplier: 0.65,
  /* Half the width of its view, in radians. */
  sightAngle: 1,
  /* Closer than this it notices the player whichever way it looks, unless they crouch. */
  touchRange: 1.3,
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
  firstAmbush: 25,
  minPause: 9,
  extraPause: 9,
};

export const WAVES = {
  /* How far away they start, in steps. */
  minSteps: 9,
  maxSteps: 26,
  /* Never more hunters than this at once on the first floor, and on every floor after it. */
  maxHunters: 6,
  extraHuntersPerFloor: 1,
  maxFirewalls: 4,
  fuseSize: 3,
  extraPerFloor: 1,
  firstPatrol: 50,
  patrolPause: 46,
  shorterPerFloor: 1,
  patrolSize: 2,
};

/* The bottomless part of a floor. */
export const VOID = {
  /* Too deep for any light. */
  floor: -40,
  ceiling: 7,
  /* Falling this far is the end. From panicHeight on there's just enough time for the hook. */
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
  damage: 45,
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

export const HOOK = {
  range: 16,
  /* Makes robots easier to hit. */
  extraWidth: 0.25,
  cooldown: 0.55,
  /* It lets go by itself after this many seconds. */
  maxTime: 1.8,
  speed: 13,
  acceleration: 9,
  swingSpeed: 4,
  arrivalDistance: 0.75,
  /* A little jump at the end, to get onto the ledge. */
  arrivalHop: 3.2,
  jumpSpeed: 5.8,
  aboveLedge: 0.55,
  /* Robots wider than this don't move. The player does. */
  maxPulledRadius: 0.35,
  pullsUpTo: 1.1,
  stunTime: 0.9,
};

export const STYLE = {
  /* A move that was used recently is worth this much less every time. */
  repeatMultiplier: 0.6,
  remembersMoves: 5,
  hookedTime: 2,
  multipleKillTime: 1.2,
  keptWhenHurt: 0.75,
  fadePerSecond: 5,
  extraFadePerRank: 4,
  /* From this rank on, every kill gives a bit of health. */
  healingRank: 4,
  healPerKill: 3,
  /* Seconds at the lowest rank before she sends somebody. */
  boredAfter: 40,
  boredWave: 4,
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
  trapSize: 5,
};
export const MISSING_ROBOT_NAME = "something";

export const INTERN = {
  body: { radius: 0.15, height: 0.4 },
  health: 5,
  speed: 5.3,
  damage: 6,
  reach: 1.1,
  copyDelay: 0.45,
  followDistance: 1.35,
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
  scorePerFloor: 750,
  scoreAtTheEnd: 4000,
  healPerFloor: 20,
  /* Dial-Up doesn't wait closer to the stairs than this. */
  quietAroundStairs: 18,
  /* Seconds before the first wreck on a floor moves. */
  wrecksLieStillFor: 4,
  /* The share of the light that's left. */
  lightLeft: 0.4,
  phoneAfter: 9,
  firstAmbush: 12,
  /* The Night Shift comes after this share of its normal time. */
  nightShiftHurry: 0.5,
  badgeReach: 0.9,
  /* Wrecks that get up again. */
  wakesWithin: 5,
  riseChance: 0.45,
  riseTime: 1.3,
  mostRise: 14,
  healthLeft: 0.45,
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
  stepBackSpeed: 8,
  sideSpeed: 8.5,
  cutsCableAfter: 0.3,
  cutsCableWithin: 7,
  /* Seconds before the hook works again. */
  cableIsCutFor: 2.5,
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
  hearing: 2.6,
  screamTime: 1.3,
  listenTime: 3,
  chaseSpeed: 5.4,
  wanderSpeed: 1.2,
  reach: 0.95,
  damage: 48,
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
  dashSpeed: 13,
  dashPause: 1.1,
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
export const OVERCLOCKED = { chancePerFloor: 0.04, health: 1.5, score: 2 };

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
  score: 75,
};

export const NIGHT_SHIFT = {
  /* It counts as watched when it is this close to the middle of the view, in radians. */
  watchAngle: 0.5,
  watchRangeInLight: 12,
  watchRangeInDark: 3.5,
  touchRange: 0.75,
  damage: 30,
  damagePerFloor: 4,
  /* Seconds before it comes back after touching the player, or after sudo. */
  backAfterTouch: 25,
  backAfterSudo: 60,
  firstArrival: 30,
  firstArrivalSpread: 25,
};

export const NEXUS = {
  touchDamage: 30,
  chargeDamage: 50,
  chargeSpeed: 11,
  ringDamage: 22,
  sprayDamage: 18,
  sitTime: 2.8,
  sitCooldown: 14,
  dazedTime: 2,
  /* Damage multiplier while he sits or is dazed. */
  helplessMultiplier: 1.5,
  mercyRange: 2.4,
  spareBonus: 2500,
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
  rebound: { name: "Rebound", effect: "the thrown blade hits twice as hard and returns faster" },
  vest: { name: "Laminated vest", effect: "you take a fifth less damage" },
  legDay: { name: "Leg day", effect: "a third dash, and you jump higher" },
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
export const ARENA_CENTRE = { x: 13.5, y: 9.8 };
export const ARENA_PLAYER_START = { x: 13.5, y: 17.5 };
export const ARENA_NEXUS_START = { x: 13.5, y: 6.5 };
export const ARENA_SUPPLY_POINTS = [
  { x: 5, y: 10 },
  { x: 22, y: 10 },
  { x: 11.5, y: 4.5 },
  { x: 11.5, y: 15.5 },
];
