/* The numbers behind LEGALLY DISTINCT.exe. Change the balance here. */

import type { AmmoType, ItemKind, RobotKind, ShotKind, UpgradeId, WeaponId } from "./types";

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
  bigGun: 13,
  door: 7,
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
};
export const WEAPON_ORDER: WeaponId[] = ["cutter", "stapler", "shredder", "ping"];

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
};

/* Who the "killed by" line names for each kind of shot. */
export const SHOT_OWNER: Record<ShotKind, string> = {
  bolt: "a Security Drone",
  paper: "a paper cut",
  slab: "a Rack Walker",
  can: "a can of warm cola",
  ping: "your own ping",
  bark: "NEXUS",
};

interface FloorConfig {
  fuses: number;
  lockers: number;
  cameras: number;
  vents: number;
  robots: Partial<Record<RobotKind, number>>;
}

/* mouse counts packs, not single mice. */
export const FLOORS: FloorConfig[] = [
  {
    fuses: 2,
    lockers: 6,
    cameras: 3,
    vents: 7,
    robots: {
      sweeper: 12,
      drone: 12,
      printer: 4,
      walker: 2,
      mouse: 4,
      vending: 2,
      firewall: 2,
      projector: 1,
      courier: 1,
    },
  },
  {
    fuses: 2,
    lockers: 7,
    cameras: 3,
    vents: 8,
    robots: {
      sweeper: 12,
      drone: 13,
      printer: 4,
      walker: 3,
      mouse: 4,
      vending: 2,
      firewall: 3,
      projector: 2,
      courier: 1,
    },
  },
  {
    fuses: 2,
    lockers: 7,
    cameras: 4,
    vents: 8,
    robots: {
      sweeper: 13,
      drone: 14,
      printer: 5,
      walker: 5,
      mouse: 5,
      vending: 3,
      firewall: 4,
      projector: 3,
      courier: 2,
    },
  },
  {
    fuses: 3,
    lockers: 8,
    cameras: 5,
    vents: 8,
    robots: {
      sweeper: 14,
      drone: 16,
      printer: 6,
      walker: 6,
      mouse: 6,
      vending: 4,
      firewall: 5,
      projector: 4,
      courier: 2,
    },
  },
  {
    fuses: 3,
    lockers: 8,
    cameras: 6,
    vents: 10,
    robots: {
      sweeper: 16,
      drone: 18,
      printer: 6,
      walker: 7,
      mouse: 6,
      vending: 4,
      firewall: 6,
      projector: 5,
      courier: 2,
    },
  },
];
export const MICE_PER_PACK = 4;
export const LOOSE_ITEMS: ItemKind[] = [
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
export const healthMultiplier = (floor: number) => 1.2 + Math.min(floor, FLOOR_COUNT) * 0.07;
export const damageMultiplier = (floor: number) => 1.5 + Math.min(floor, FLOOR_COUNT) * 0.07;
export const delayMultiplier = (floor: number) => 0.75 - Math.min(floor, FLOOR_COUNT) * 0.02;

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
  givesUpAfter: 8,
  givesUpBeyond: 4,
  asleepChance: 0.2,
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
  firstAmbush: 14,
  minPause: 9,
  extraPause: 9,
};

export const WAVES = {
  /* How far away they start, in steps. */
  minSteps: 9,
  maxSteps: 26,
  /* Never more hunters than this at once on the first floor, and on every floor after it. */
  maxHunters: 14,
  extraHuntersPerFloor: 1,
  maxFirewalls: 4,
  fuseSize: 8,
  extraPerFloor: 1,
  firstPatrol: 20,
  patrolPause: 26,
  shorterPerFloor: 1,
  patrolSize: 4,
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
  damage: 35,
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
