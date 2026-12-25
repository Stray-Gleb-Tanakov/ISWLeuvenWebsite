/* The data the game works with. One tile is one unit. Angle 0 is east, clockwise. z is up. */

import type { Level } from "./level";

export interface Point {
  x: number;
  y: number;
}

export interface Point3 extends Point {
  z: number;
}

export type WeaponId = "cutter" | "stapler" | "shredder" | "ping";
export type AmmoType = "staples" | "toner" | "pings";
export type ItemKind = "heal" | "plate" | "fuse" | "battery" | AmmoType;
export type RobotKind =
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
  | "night"
  | "nexus";
export type ShotKind = "bolt" | "paper" | "slab" | "can" | "ping" | "bark";
export type LockerContent = ItemKind | "sweeper" | "nothing";
export type UpgradeId =
  | "whetstone"
  | "socks"
  | "bikeLight"
  | "coffee"
  | "staples"
  | "rebound"
  | "vest"
  | "legDay"
  | "lightFingers";

/* How the last hit on a robot was dealt. */
export type HitMethod =
  | "blade"
  | "backstab"
  | "lunge"
  | "thrown"
  | "staple"
  | "shred"
  | "ping"
  | "reflect"
  | "explosion"
  | "sudo";

export type NexusAction =
  | "stalk"
  | "crouch"
  | "charge"
  | "ring"
  | "spray"
  | "dazed"
  | "sit"
  | "down";

/* asleep: switched off. patrol: awake, but hasn't noticed the player. hunting: it has. */
export type Awareness = "asleep" | "patrol" | "hunting";

export interface Robot extends Point3 {
  speedZ: number;
  id: number;
  kind: RobotKind;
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
  /* Seconds it has been walking into something. */
  stuckTime: number;
  /* Seconds it has existed. Used for animation. */
  age: number;
  /* NIGHT SHIFT only: the player is looking at it, so it stands still. */
  frozen: boolean;
  /* NEXUS only. */
  action: NexusAction;
  actionTime: number;
  chargeAngle: number;
  phase: number;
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
export interface ThrownBlade extends Point3 {
  speedZ: number;
  speedX: number;
  speedY: number;
  age: number;
  returning: boolean;
  /* Robot id -> age of the blade when it last hit that robot. */
  hitTimes: Record<number, number>;
}

export interface Item extends Point {
  id: number;
  kind: ItemKind;
}

export interface Wreck extends Point {
  kind: RobotKind;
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

export interface Player extends Point3 {
  angle: number;
  /* How far the player looks up or down, as a slope. 0 is level. */
  pitch: number;
  speedZ: number;
  isOnGround: boolean;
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
  weaponCooldown: number;
  /* 1, 2 or 3: which swing of the combo came last, and how long the combo stays open. */
  combo: number;
  comboTime: number;

  dashTime: number;
  dashesLeft: number;
  /* Game time at which the next dash is back. */
  nextDashAt: number;
  dashX: number;
  dashY: number;
  /* Until this game time a swing counts as a lunge. */
  lungeUntil: number;

  /* Distance walked since the last footstep. */
  strideLength: number;
  sudoReady: boolean;
  sitCooldown: number;
  upgrades: UpgradeId[];
}

/* Buttons held in the previous step, to tell a press from a hold. */
export interface HeldButtons {
  attack: boolean;
  throwBlade: boolean;
  dash: boolean;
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
}

/* What happened in a step. The screen turns these into sound, sparks and voice lines. */
export type GameEvent =
  | { type: "swing"; combo: number }
  | { type: "shoot"; weapon: WeaponId }
  | { type: "outOfAmmo" }
  | { type: "bladeThrown" }
  | { type: "bladeCaught" }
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
  | ({ type: "nightShiftTouches" } & Point)
  | ({ type: "nightShiftLeaves" } & Point)
  | { type: "footstep"; loudness: number }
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
  | { type: "waveComes"; size: number }
  | { type: "shotMissed"; streak: number }
  | { type: "goodAim"; streak: number }
  | { type: "dash" }
  | { type: "jump" }
  | { type: "landed"; impact: number }
  | ({ type: "liftMoves" } & Point)
  | ({ type: "cameraBroken"; height: number } & Point)
  | ({ type: "alarm" } & Point)
  | { type: "playerHurt"; damage: number; fromAngle: number }
  | { type: "playerDied"; killer: string }
  | { type: "pickup"; kind: ItemKind; newWeapon?: WeaponId }
  | { type: "lockerOpened"; content: LockerContent }
  | { type: "sudo" }
  | { type: "liftPowered" }
  | { type: "floorEntered"; floor: number }
  | { type: "chanHelps" }
  | { type: "torchDies" }
  | { type: "torchReturns" }
  | { type: "nexusSits" }
  | { type: "nexusPhase"; phase: number }
  | { type: "nexusDown" }
  | { type: "won"; spared: boolean };

export type ChanMood = "cold" | "curious" | "attached";
export type GameStatus = "playing" | "choosingUpgrade" | "dead" | "won";

export interface Game {
  seed: number;
  random: () => number;
  status: GameStatus;
  time: number;
  /* 0 to 4 are the building's floors, 5 is NEXUS's chamber. */
  floor: number;
  level: Level;
  player: Player;
  robots: Robot[];
  shots: Shot[];
  blade: ThrownBlade | null;
  items: Item[];
  wrecks: Wreck[];
  lockers: Locker[];
  cameras: SecurityCamera[];
  vents: Vent[];
  events: GameEvent[];
  heldButtons: HeldButtons;

  exit: Point;
  fusesFound: number;
  fusesNeeded: number;
  liftPowered: boolean;
  upgradeChoices: UpgradeId[];

  /* Steps from every tile to the player, -1 where there is no route. */
  stepsToPlayer: Int16Array;
  stepsUpdatedAt: number;
  /* Tiles the player has seen, as y * 1000 + x. */
  seenTiles: Set<number>;

  nightShiftArrivesAt: number;
  /* When the next patrol arrives. */
  nextPatrolAt: number;
  /* When the next vent may open. */
  nextAmbushAt: number;
  nextSupplyAt: number;
  chanMood: ChanMood;
  chanActsAt: number;
  torchDeadUntil: number;

  nextId: number;
  score: number;
  kills: number;
  silentKills: number;
  damageTaken: number;
  shotsFired: number;
  shotsHit: number;
  /* Shots in a row that missed, or that hit. */
  missStreak: number;
  hitStreak: number;
  killer: string | null;
  sparedNexus: boolean;
}
