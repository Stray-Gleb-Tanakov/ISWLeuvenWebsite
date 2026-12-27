/* The numbers behind the floors between the numbered ones: the fall, the snow and OFF. */

export const STUCK_LIFT = {
  /* Three metres. Close enough to hear him breathe. */
  ceiling: 1.12,
  light: 0.85,
  emergencyLight: 0.26,
  /* Seconds of music before it stops, and tiles per second. */
  rideTime: 9,
  speed: 2.6,
  jolt: 0.42,
  firstCallAfter: 6,
  ringTime: 17,
  landsAfterCall: 11,
  firstPause: 3.5,
  /* He gives up after this long. */
  visitTime: 85,

  /* How he moves, in tiles and seconds. */
  walkSpeed: 0.95,
  stride: 0.55,
  listenTime: 1.1,
  aimTime: 0.95,
  legStaysFor: 1.15,
  legReach: 0.52,
  legDamage: 19,
  /* He remembers a noise this long. Without one he guesses now and then. */
  remembersFor: 2.4,
  guessChance: 0.3,
  /* How far the ceiling bends, and how high the hole is that he makes. */
  dent: 0.1,
  holeHeight: 6,

  /* The leaning, as slopes per tile from the middle. */
  playerWeight: 0.018,
  technicianWeight: 0.055,
  springiness: 26,
  damping: 1.4,
  maxLean: 0.14,
  stepPush: 0.05,
  groanSpeed: 0.045,
  groanPause: 0.6,
  slipsAt: 0.074,
  slipWarning: 1,
  slipAfter: 2.7,
  slipDamage: 9,
  canSpeed: 15,
  slidePull: 9,

  lastRingTime: 14,
  fallSpeed: 13,
  fallTime: 5.2,
  beamAfter: 2.4,
};

export const SHAFT = {
  ceiling: 9,
  /* Where the plates start to fall, and where the whole bridge goes. */
  creaksAt: 15,
  breaksAt: 30,
  /* Seconds between the noise and the fall. */
  breakDelay: 0.7,
  collapseSpeed: 40,
  fallsBelow: -1.5,
  /* During the fall there is nothing above. */
  noCeiling: 500,
  /* In tiles per second, and in seconds. */
  speed: 15,
  duration: 30,
  /* In the pocket at least. */
  staples: 12,
  staplesPerKill: 4,
  healPerKill: 12,
  halfLength: 7,
  light: 0.12,
  extraLight: 0.3,
  robotPause: 7,
  maxRobots: 2,
  robotFloatSpeed: 1.6,
  debrisPause: 1.7,
  debrisStart: 16,
  debrisDamage: 14,
  /* The share that comes straight at the player. */
  aimedDebris: 0.25,
  landingDepth: 52,
  floatRange: 2.4,
  floatSpeed: 4.5,
  acceleration: 6,
};

export const SNOW_FLOOR = {
  sky: 60,
  moonlight: 0.55,
  /* Where the moon hangs, as an angle and a slope, and half its size. */
  moonAngle: -0.42,
  moonHeight: 0.36,
  moonSize: 0.13,
  /* Seconds between two looks, and how long one lasts. */
  eyePause: 38,
  eyeOpenTime: 9,
  /* How far the player can see, normally and in the middle of a gust. */
  clearSight: 27,
  blizzardSight: 7,
  gustPause: 27,
  heaterLight: 0.55,
  heaterRange: 4.5,
  /* This close it's warm. */
  heaterReach: 2.4,
  lampLight: 0.4,
  lampRange: 5,
  /* Walking through deep snow, as a share of the normal speed. */
  walkingSpeed: 0.85,
  /* Cold per second, in the suit: 100 is too much. */
  coolsDown: 0.42,
  extraColdInGust: 0.9,
  lessColdInShelter: 0.55,
  warmsUp: 24,
  pipeWarmsUp: 5,
  /* In the storm at the end, without a warm pipe. Twice, three times as cold, and so on. */
  extraColdInStorm: 9,
  warmthPerKill: 7,
  warnsAt: 72,
  biteDamage: 4,
  robots: { auger: 4, caller: 2, plow: 1 },
};

export const WIND = {
  /* Its strength when there is no gust, from 0 to 1. */
  breeze: 0.3,
  /* How hard it pushes somebody who walks, in tiles per second. */
  push: 0.55,
  /* How fast the snow flies, in a breeze and extra in a gust. */
  slowest: 1.6,
  extraSpeed: 7.5,
  /* It dies down this close to where it comes from. */
  calmFrom: 4,
  calmUntil: 12,
  /* Something this close on the windy side gives shelter. */
  shelterRange: 3.5,
};

export const GENERATOR = {
  reach: 1.6,
  /* How often the cord has to be pulled. */
  pulls: 3,
  pullPause: 0.8,
  /* Seconds between two lamps that come on. */
  lampPause: 0.42,
  /* Seconds after it starts before ISW-Chan explains the lamps. */
  explainsAfter: 6.5,
  /* Seconds before the player starts to look around. */
  firstPlaceAfter: 7,
  /* Who hears it start. */
  robots: { auger: 4, caller: 2, kettle: 3, plow: 1 },
};

export const ICE = {
  /* From 0, whole, to 1, broken. Per second. */
  crackRunning: 0.24,
  crackStanding: 0.09,
  healing: 0.16,
  warnings: [0.3, 0.6, 0.85],
  /* What a swim costs. */
  cold: 55,
  damage: 14,
  acceleration: 2,
};

export const SNOWMAN = {
  /* Seconds before it moves again, and how far away it stands then. */
  pause: 9,
  distances: [11, 9, 7],
  /* Outside of this angle the player can't see it. */
  viewAngle: 1.05,
  seenFrom: 13,
};

export const BUS = {
  firstPass: 30,
  pause: 46,
  speed: 2.3,
  /* Tiles between two steps. */
  stride: 3.4,
  /* How far beside the player its road goes. */
  beside: 15,
  footReach: 1.3,
  damage: 70,
  hearingRange: 60,
  /* It can be seen further away than anything else. */
  mostFog: 0.7,
  sight: 62,
};

/* The one place where it stops. Distances in tiles, times in seconds. */
export const BUS_STOP = {
  /* From the stop to the middle of the bus. */
  inFront: 3.4,
  readsSignFrom: 3.2,
  forgetsSignFrom: 12,
  /* Whoever gets here after its time finds it on the ground already. */
  isThereUntil: 3,
  comesFrom: 58,
  goesUntil: 60,
  kneelTime: 4.2,
  seenFrom: 10,
  givesUpAt: 26,
  doorReach: 1.5,
  elbows: 0.3,
  light: 0.8,
  lightRange: 5,
};

export const BUS_RIDE = {
  light: 0.62,
  ceiling: 1.02,
  /* How far one can see from up there. */
  sight: 44,
  /* How big somebody is who's sitting. */
  sitsAt: 0.84,
  /* Tiles per second, and how long it takes to get up and down. */
  speed: 2.1,
  getsUpIn: 5,
  /* How far it leans with every step, as a slope, and how much it goes up and down. */
  lean: 0.03,
  bob: 0.1,
  asksToSitAfter: 24,
  /* For an answer. After that it goes on by itself. */
  waitsForAnswer: 18,
  stormTakes: 9,
  sitReach: 0.75,
  doorReach: 0.95,
  /* In front of the player's own door. */
  getsOffAt: 3.6,
  seesHouseAfter: 3.2,
  waitsAtHome: 7,
};

/* Sliding down a slope while crouching. */
export const SLIDE = {
  /* From this slope on a crouching player starts to slide, and above this speed they keep going. */
  startSlope: 0.32,
  keepSpeed: 2.6,
  pull: 1.15,
  friction: 0.32,
  steering: 1.5,
  maxSpeed: 12,
};

export const ARCHIVE = { ceiling: 4.5, light: 0.13 };

export const HEAP = {
  /* With fewer broken robots than this it is only sad. */
  tinyBelow: 8,
  tinyHealth: 140,
  tinyScale: 0.24,
  /* From this many on it doesn't get any bigger. */
  biggestFrom: 45,
  health: 900,
  extraHealth: 1300,
  parts: 16,
  assembleTime: 4.5,
  /* Seconds of its rhythm: crawling, getting ready, attacking, and lying on the floor. */
  crawlTime: 1.7,
  windupTime: 0.8,
  collapsedTime: 2.2,
  collapsedMultiplier: 1.9,
  crushDamage: 20,
  /* Seconds in front of a shelf before it goes through it. */
  patience: 0.35,
  armLength: 1.15,
  leapSpeed: 26,
  leapSpeedUp: 5.6,
  wallShield: 190,
  mostRobots: 11,
  wreckSpeed: 1.9,
  healPerWreck: 85,
  /* The share of its health that it can get back like that in one fight. */
  mostEaten: 0.3,
};

export const VAULT = {
  typingDistance: 0.55,
  digitTime: 0.55,
  /* Seconds of silence before the Intern speaks up, and before ISW-Chan does after it. */
  internWaits: 5.5,
  chanWaits: 7,
};

/* One tile of a stairwell is about a metre and a half. Everywhere else it's more, so in there people, robots
   and furniture are this many times as big, or they would look like children. */
export const HOUSE_SCALE = 1.75;
/* And they cross fewer tiles in a second. */
export const HOUSE_SPEED = 0.68;

export const PANELKI = {
  houses: 6,
  /* Per house. */
  entrances: 3,
  storeys: 9,
  /* How far the player can see in the courtyard, normally and in the middle of a gust. */
  clearSight: 64,
  blizzardSight: 15,
  /* How much of the fog a lit window lets through. */
  windowFog: 0.35,

  /* Seconds before the player starts to look around. */
  firstPlaceAfter: 6,

  entranceReach: 1.7,
  doorReach: 1.25,
  /* Seconds from knocking until somebody says something. */
  answersAfter: 1.4,
  /* When nobody lives there, or something else does. */
  silence: 2.4,
  doorOpensIn: 0.7,
  /* Whoever walks further away than this has stopped listening. */
  listeningRange: 4.5,
  /* Every so many knocks in one stairwell, somebody comes to see what the noise is about. */
  knocksPerVisit: 4,
  visitorsAfter: 3.5,
  visitors: 3,
  mostHunters: 5,

  /* Cold per second on the stairs, as a share of the cold outside. */
  coldOnStairs: 0.36,
  radiatorEvery: 3,
  brokenWindows: 0.35,
  lampsThatWork: 0.45,
  stairLight: 0.4,
  darkStairs: 0.06,
  brokenWindowLight: 0.2,
  kitchenLight: 0.95,

  /* On the stairs: at least, and at most. */
  stairRobots: [2, 3],
  robotFlatsPerHouse: 3,
  yardRobots: { auger: 3, caller: 2, plow: 1 },
  /* What is waiting outside, once the player has the key. */
  keyRobots: { auger: 4, caller: 2, kettle: 4, plow: 2 },
  /* And who comes up the stairs, this many seconds later. */
  visitorsAfterKey: 2.5,
  /* On the way to the lift, in the dark. */
  basementRobots: { kettle: 3, caller: 1, radiator: 1 },
  /* It's warm down there. */
  basementWarmsUp: 9,
};

/* Apartment blocks from the outside. In tiles. */
export const FLATS = {
  floors: 9,
  floorHeight: 1.6,
};

export const MORNING = {
  light: 0.95,
  sight: 40,
  firstLineAfter: 2.5,
  pause: 0.8,
  seesHomeFrom: 16,
  homeReach: 1.8,
  bellReach: 1.2,
  /* This many seconds before her last line has been read completely. */
  doorOpensEarly: 4,
  doorReach: 1.6,
  lineBeforeFade: 2.6,
  fadeTime: 3.4,
  fadeAfter: 6.6,
};

/* The room below the last floor. Times are in seconds. */
export const HER_ROOM = {
  light: 0.85,
  corridorLight: 0.13,
  ceiling: 1.08,
  /* She mentions the button this long after the stairs have opened. */
  buttonAfter: 7,
  buttonReach: 1.1,
  firstLineAfter: 2.2,
  lastLineAfter: 14,
  /* So nobody walks back out by accident. */
  liftOpensAfterLine: 2,
  plugReach: 1.05,
  /* The beanbag and the cat. */
  restReach: 0.85,
  pauseAfterSitting: 2.5,
  getsLouderAt: 37,
  hintFor: 5,
  laptopReach: 1.3,
  pullTime: 17.5,
  pushTime: 2.2,
  wiggleEvery: 1.3,
  dipFor: 0.8,
  deepestDip: 0.6,
  /* How long there is nothing at all, not even a hint. */
  darkFor: 6,
  /* The program of 2019 needs this long to start, and this is how much light there is then. */
  startTime: 3.4,
  lightLeft: 0.26,
  /* The next question can be asked before the last answer has been read completely. */
  asksEarly: 2,
  liftOpensAnyway: 45,
  turnSpeed: 3,
  /* Whoever sits down looks at her first, and then wherever they like. */
  turnsFor: 1.4,
  /* On the way out, counted from the moment the doors begin to shut. */
  doorsFrom: 0.8,
  doorsUntil: 5.4,
  countsAt: 3,
  lastWordsAt: 6.8,
  overAt: 11,
  question413: 413,
};

export const OFF = {
  /* Seconds before the first strike. */
  firstStrike: 5,
  lurkDistance: 5,
  lurkSpeed: 3.6,
  /* For its three phases: how long after the click it comes, and the pause between two strikes. */
  clickTimes: [1, 0.85, 0.7],
  strikePause: [2.6, 2.1, 1.6],
  lungeTime: 0.7,
  lungeSpeed: 12,
  reach: 0.85,
  damage: 25,
  /* Seconds without a flashlight after a hit, from the second phase on. */
  switchesOffFor: 2.4,
  /* When it's caught in the light. */
  lightDamage: 40,
  stunTime: 3.2,
  stunDistance: 2.6,
  /* How far beside the middle of the view it ends up. Just outside of the light. */
  besideLight: 0.55,
  stunMultiplier: 2.2,
  decoys: [0, 2, 3],
  lightAtTheEnd: 0.6,
  supplyPause: 10,
};
