/* ====================================================
   CYBERPUNK TERMINAL RPG — Type Definitions
   ==================================================== */

import type { RunModifier } from "./modifiers";
import type { EndingState, EndingId } from "./ending";
import type { Convo, ChanContext } from "./chanconvo";
import type { ChanMessage } from "./chanai";

export type GameMode =
  | "CLASS_SELECT"
  | "EXPLORE"
  | "COMBAT"
  | "DIALOGUE"
  | "INVENTORY"
  | "GAME_OVER"
  | "WIN"
  | "PUZZLE"
  | "QTE"       // timed reaction prompt (class specials and Brace)
  | "LOCKDOWN"  // final boss phase: timed cipher
  | "SHOP"
  | "UPLINK"    // terminal where hidden website flags are entered
  | "PERK"      // level-up: pick 1 of 3 perks
  | "TALK"      // Social Engineer: text-adventure mode
  | "ENDING"    // secret ending: ISW-Chan after NEXUS falls (ending.ts)
  | "HER_ROOM"  // the other secret: every secret lift in one run, and the last one doesn't stop (HerRoom.tsx)
  | "SHRINE"    // behind the worn wall on floor 2: her shrine, a room you search by clicking (ShrineRoom.tsx)
  | "QUIZ";     // she stopped you for a pop quiz (quiz in engine.ts, questions in exam.ts)

export type ClassName = "Netrunner" | "Cyborg" | "Ghost" | "Sysadmin" | "Script Kiddie" | "Social Engineer";

/* ----- Perks (picked on level-up) ----- */
export type PerkId =
  | "glass_cannon" | "paranoia" | "vampiric" | "overcharge"
  | "black_market" | "credit_miner" | "steady_hands" | "lucky_dice";

/* ----- Screen effects, picked up by the UI ----- */
export type FxKind = "hit" | "crit" | "perfect" | "backfire" | "nuke";

/* ----- Status effects ----- */
export type StatusType = "poison" | "burn" | "stun" | "slow" | "bleed" | "exposed"; // exposed: takes double damage

export interface StatusEffect {
  type: StatusType;
  turnsLeft: number;
  damage?: number; // per-turn damage for DoTs
}

export interface Stats {
  maxHp: number;
  hp: number;
  maxMp: number;
  mp: number;
  atk: number;
  def: number;
  spd: number;
  int: number;
}

export interface Skill {
  name: string;
  mpCost: number;
  cooldown: number;
  currentCooldown: number;
  description: string;
}

export interface Player {
  shoveCooldown?: number;   // turns until you can shove again
  className: ClassName;
  stats: Stats;
  level: number;
  xp: number;
  xpToNext: number;
  inventory: Item[];
  x: number;
  y: number;
  floor: number;
  hasKeycard: boolean;
  statusEffects: StatusEffect[];
  skills: Skill[];
  stealth: number;       // 0-100, stealth meter
  stealthMode: boolean;  // actively sneaking
  comboCount: number;    // consecutive hits for combo bonus
  credits: number;       // merchant currency, lost on death
  perks: PerkId[];
  pendingPerks: number;  // level-ups whose perk hasn't been picked yet
  drone: { hp: number; maxHp: number } | null; // Sysadmin's helper
  modsBought?: { atk?: number; def?: number }; // stat mods bought this run: each one costs more (merchant.ts)
}

export interface Enemy {
  id: string;
  name: string;
  symbol: string;
  stats: Stats;
  xpReward: number;
  alive: boolean;
  x: number;
  y: number;
  floor: number;
  loot?: Item;
  isBoss?: boolean;
  ac: number;
  statusEffects: StatusEffect[];
  onHitEffect?: StatusType; // enemies can inflict status effects
  lockdownPhase?: number;   // final boss: lockdowns already triggered
  behavior?: "leech";       // steals credits instead of HP, tries to flee
  stolen?: number;          // leech: credits it carries
  grabbed?: boolean;        // leech: pinned by a Grab QTE, can't flee anymore
  fragment?: boolean;       // possessed by ISW-Chan: stronger, taunts
  trait?: Trait;            // traits.ts: armored, berserk, medic, shielded, quick, volatile
  intent?: Intent;          // what it does next (shown in the fight)
  turns?: number;           // turns it has taken
  armorHits?: number;       // armored: hits left that only do half
  shield?: boolean;         // shielded: the next hit does nothing
  heavy?: boolean;          // this attack is a heavy one
  swarm?: { count: number; unitHp: number }; // a swarm: many small ones sharing one HP pool
  chasing?: number;         // steps it keeps chasing you after losing sight of you (sight.ts)
  bounty?: boolean;         // a courier bot (events.ts): triple credits
}
export type Trait = "armored" | "berserk" | "medic" | "shielded" | "quick" | "volatile";
export type Intent = "attack" | "heavy" | "heal" | "shield" | "double";

export interface Item {
  id: string;
  name: string;
  description: string;
  type: "heal" | "weapon" | "keycard" | "emp" | "armor" | "mana" | "antidote" | "diary" | "gift" | "stash" | "fuse" | "battery";
  value: number;
}

/* ----- Side jobs (sidejobs.ts) ----- */
export interface SideJob {
  floor: number; kind: "reboot" | "fetch" | "clear"; need: number; done: number; complete: boolean;
  targets?: { x: number; y: number }[]; item?: { x: number; y: number; name: string };
}

/* ----- Floor events (events.ts) ----- */
export interface FloorEvent { floor: number; kind: "surge" | "alarm" | "blackout" | "courier"; at: number; until: number; started: boolean }

/* ----- Hide and seek (hide.ts) ----- */
export interface HideGame { floor: number; x: number; y: number; steps: number; status: "hiding" | "found" | "lost" }

/* ----- The NEXUS fight ----- */
export interface Arena {
  him: number;         // where he is around you: 0-7, clockwise from north
  facing: number;      // where you're looking: 0-7
  charge: number;      // 1: he's crouched, about to charge (dodge it!)
  calm: number;        // turns left lying down after "sit"
  sits: number;        // how often you've tried (works less each time)
  enraged: boolean;    // you hit him while he was lying down
  falling?: number;    // the floor broke: turns left before you both hit the bottom
  fell: boolean;       // the floor already broke
}

/* ----- The race (rival.ts) ----- */
export interface Rival {
  x: number; y: number; floor: number;
  wins: number;        // floors she got to the stairs first
  ahead: boolean;      // she's at this floor's stairs, waiting
  tick: number;        // her steps on this floor (she skips every third)
  idle: number;        // steps left on her "sandwich break"
  over?: "sulking" | "bored" | "finished";
}

/* ----- Dialogue ----- */
export interface DialogueChoice {
  label: string;
  response: string[];
}

export interface DialogueNode {
  npcText: string[];
  choices?: DialogueChoice[];
}

export interface NPC {
  id: string;
  name: string;
  symbol: string;
  dialogue: string[];
  dialogueTree: DialogueNode[];
  x: number;
  y: number;
  floor: number;
  talkCount: number;
}

export interface GroundItem extends Item {
  x: number;
  y: number;
  floor: number;
  picked: boolean;
}

export interface Door {
  x: number;
  y: number;
  floor: number;
  locked: boolean;
}

/* ----- Puzzle ----- */
export type PuzzleType =
  | "caesar" | "reverse" | "substitution" | "vigenere" | "atbash" | "railfence" | "base64" | "hex" | "binary"
  | "double" | "rot47" | "xor" | "morse" | "octal" | "triple" | "beaufort" | "affine" | "columnar" | "playfair"
  | "polybius" | "autokey" | "bacon" | "bifid" | "adfgvx" | "quadruple" | "nightmare"
  | "sha1" | "keypad" | "book_acrostic" | "book_about" | "book_events" | "book_members"
  | "logic" | "memory" | "bug" | "wires"; // clicked, not ciphers (terminals.ts)

export interface Puzzle {
  id: string;
  x: number;
  y: number;
  floor: number;
  solved: boolean;
  type: PuzzleType;
  plainText: string;
  cipherText: string;
  hint: string;
  reward: Item | null;
  rewardXp: number;
  data?: unknown; // the clicked terminals' racks / sequence / code / wires (terminals.ts)
}

/* ----- Quick-time events ----- */
export type QteKind = "hack" | "gauge" | "combo" | "brace" | "grab" | "shell";
export type QteResult = "perfect" | "good" | "miss";

export interface Qte {
  kind: QteKind;
  context: "special" | "brace" | "grab";
  prompt: string;       // hack: characters to type; combo: arrows as U/D/L/R; shell: the error message
  windowMs: number;     // time to respond (after the cue / memorize phase)
  memorizeMs?: number;  // combo: how long the arrows are shown
  cueDelayMs?: number;  // brace: wait before the cue, pressing early is a miss
  zone?: { good: [number, number]; perfect: [number, number] }; // gauge: needle positions 0..1
  perfectFrac?: number; // brace: fraction of the window that counts as perfect (default 0.45)
  presses?: number;     // grab: presses needed
  answers?: string[];   // shell: accepted commands
  hint?: string;        // shell: nudge for people who don't know Linux yet
}

/* ----- Social Engineer talk mode ----- */
export interface TalkState {
  scene: string;
  npc: string | null;   // who you're talking to, if anyone
  suspicion: Record<string, number>; // per NPC, 0-100, 100 = alarm
  flags: string[];      // story progress
  visited: string[];
  // per NPC: what you claimed, your last intents, how convinced they are, an open question, trust already earned
  memory: Record<string, { claims: string[]; recent: string[]; trust: number; pending: string | null; used: string[] }>;
  chan?: Convo;         // talking to ISW-Chan uses her full conversation (chanconvo.ts)
  chanHistory?: ChanMessage[]; // the last few lines with her, for her AI voice (chanai.ts)
  cat?: { step: number; deadline: number; misses: number }; // Firewall's typing challenge, while it lasts
  showing?: string;     // a readable drawn in the view ("scene:index"), until the next command
}

/* ISW-Chan had only a filler line: the UI asks her AI voice and answers with CHAN_AI_REPLY */
export interface ChanAsk {
  id: number;
  message: string;
  context: string;
  history: ChanMessage[];
  fallback: string[]; // her own filler lines, if the AI doesn't answer
  mode?: "code";      // a basic coding question: more room and more time
}

export interface RunStats {
  perfects: number;
  lockdownsCracked: number;
  creditsEarned: number;
  creditsStolen: number;
  creditsSpent: number;
  bracesFaced: number;
  perfectBraces: number;
  damageDealt: number;
  damageTaken: number;
  killedBy: string | null;
}

/* ----- Merchant ----- */
export interface Merchant {
  id: string;
  floor: number;
  x: number;
  y: number;
  visits: number;
  purchases: number;
  haggle: "none" | "won" | "lost";
  soldOut?: string[]; // one of each stat mod per merchant
}

export interface Haggle {
  cipherText: string;
  shift: number;
  answer: string;
}

export interface TrapTile {
  x: number;
  y: number;
  floor: number;
  triggered: boolean;
}

export interface GameState {
  mode: GameMode;
  player: Player | null;
  enemies: Enemy[];
  npcs: NPC[];
  groundItems: GroundItem[];
  maps: string[][];
  log: string[];
  currentEnemy: Enemy | null;
  currentNPC: NPC | null;
  dialogueIndex: number;
  dialogueChoices: DialogueChoice[] | null;
  doors: Door[];
  turnCount: number;
  spawnTimer: number;
  puzzles: Puzzle[];
  currentPuzzle: Puzzle | null;
  puzzleInput: string;
  traps: TrapTile[];
  qte: Qte | null;
  lockdownMs: number;             // time limit of the active lockdown
  merchants: Merchant[];
  uplinks: { x: number; y: number; floor: number }[];
  currentMerchant: string | null; // id
  haggle: Haggle | null;
  shopLine: string;               // what the merchant just said
  seed: number;                   // item/enemy placement seed of this run
  liftRide?: number;              // goes up by one each time you ride (or fall down) the secret lift
  liftsTaken?: number;            // secret lifts ridden this run (all five, and the last one doesn't stop)
  giftsGiven?: number;            // éclairs left out for ISW-Chan this run (each one counts for less)
  graves?: { cls: string; floor: number; by: string }[]; // how your earlier runs ended (scribbled on the walls where it happened)
  seenDead?: string[];            // board members you found dead in the regular game (they half remember it in the talk run)
  rival?: Rival;                  // the race: her fake runner (rival.ts)
  polaroid?: string[];            // the photo you took in her room, in an earlier run (taped to a rack on floor 1)
  leaks?: string[];               // things you told her in the talk run, scratched into racks (floors 2-4)
  chanTyped?: { text: string; good: boolean; id: number }; // she grabbed your keyboard (engine.ts: herHands): for the screen to show
  arena?: Arena;                  // the NEXUS fight happens in first person (engine.ts, NEXUS ARENA)
  hide?: HideGame;                // hide and seek, once per run (hide.ts)
  darkFloor?: number;             // she's cold with you and switched this floor's lights off
  quiz?: { q: string; options: string[]; answer: string; floor: number; stepsIn: number; asked: number[] }; // her pop quizzes this run
  birthday?: boolean;             // 31 October: her birthday (calendar.ts)
  narrated?: boolean;             // a rare run she narrates (narrator.ts)
  floorEvent?: FloorEvent;        // what's going to happen on this floor (events.ts)
  floorSteps?: number;            // steps taken on this floor
  slammed?: { x: number; y: number; floor: number; at: number }; // she's cold: a door slammed behind you (at: turnCount)
  camerasOff?: string[];          // cameras whose cable you pulled (cameras.ts ids)
  powerOut?: { floor: number; x: number; y: number; on: boolean; fusesNeeded?: number }; // this floor's lights and the wall with the main switch (power.ts)
  fuses?: number;                 // fuses you're carrying on this floor
  flashlight?: { on: boolean; battery: number }; // battery in percent (flashlight.ts)
  modifier?: RunModifier;         // the twist picked on the class screen (modifiers.ts)
  giftSeen?: boolean;             // you've walked into the room she prepared (giftRoom.ts)
  giftOpened?: "gift" | "trap";   // ...and opened the box
  sideJob?: SideJob;              // this floor's optional job (sidejobs.ts)
  facing?: number;                // which way you look (0-7, clockwise from north), from the screen
  onMap?: boolean;                // first person: fights happen on the map (engine.ts, FIGHTS ON THE MAP)
  huntedFloor?: number;           // she won the last floor: this one's enemies know you're coming
  flagsFound: number;             // hidden site flags, merchants comment on them
  runStats: RunStats;
  perkChoices: PerkId[] | null;
  fx: { kind: FxKind; id: number } | null;
  talk: TalkState | null;
  shrineFound?: boolean;          // walked into ISW-Chan's hollow wall this run
  iswAffection?: number;          // her affection from the memory panel, fixed for the run
  iswHelpedFloor?: number;        // attached mood: the floor she last healed you on
  ending?: EndingState | null;     // the secret ending conversation
  endingId?: EndingId;             // which secret ending this run got
  diaryFound?: number[];           // ISW-Chan diary pages picked up this run (by floor)
  chanAffection?: { delta: number; id: number }; // her latest change of heart (talk mode), applied to her memory by the UI
  chanGlitch?: { id: number };    // you hurt her: her portrait glitches for a moment (talk mode)
  chanAsk?: ChanAsk | null;       // waiting for her AI voice (talk mode intercom)
}


export type GameAction =
  | { type: "SELECT_CLASS"; className: ClassName; flagsFound?: number; affection?: number; graves?: { cls: string; floor: number; by: string }[]; seenDead?: string[]; rival?: boolean; polaroid?: string[]; leaks?: string[]; narrated?: boolean; modifier?: RunModifier;
      today?: { clock?: string | null; day?: "birthday" | "exams" | null; chanPicked?: boolean; quizzed?: boolean } }
  | { type: "ENDING_SAY"; text: string }
  | { type: "MOVE"; dx: number; dy: number }
  | { type: "OPEN_LIFT"; x: number; y: number } // the hollow rack: call the secret lift
  | { type: "OPEN_VENT"; x: number; y: number } // a loose vent grate: crawl through (mapgen.ts vents)
  | { type: "CUT_CAMERA"; x: number; y: number } // pull a security camera's cable (cameras.ts)
  | { type: "RESTORE_POWER"; x: number; y: number } // flip the breaker (power.ts)
  | { type: "SYNC_AFFECTION"; affection: number }
  | { type: "PULL_PLUG" }                         // her room: the only way out
  | { type: "ARENA_TURN"; by: 1 | -1 }            // the NEXUS fight: turn to face him (free)
  | { type: "ARENA_DODGE" }                       // ...sidestep his charge (costs your turn)
  | { type: "ARENA_SIT" }                         // ..."sit." (he's a dog. he's her dog.)
  | { type: "SHRINE_SOLVED" }                     // her shrine: you opened the box
  | { type: "SEEK"; x: number; y: number }        // hide and seek: is she in this rack? (hide.ts)
  | { type: "QUIZ_ANSWER"; index: number }        // her pop quiz
  | { type: "TOUCH_RACK"; x: number; y: number }  // E on a rack: hide and seek, side-job reboots
  | { type: "SET_FACING"; facing: number }        // the screen tells the game which way you look (0-7)
  | { type: "SET_VIEW"; firstPerson: boolean }    // ...and whether you're playing in first person
  | { type: "TOGGLE_FLASHLIGHT" }
  | { type: "SHOVE" }                             // fights on the map: push what you face, into a rack if there is one
  | { type: "STEP_BACK" }                         // fights on the map: back off a tile
  | { type: "SHRINE_LEAVE" }  // her memory of you changed mid-run (she read something, you gave her something)
  | { type: "ATTACK" }
  | { type: "SPECIAL" }
  | { type: "SKILL"; skillIndex: number }
  | { type: "FLEE" }
  | { type: "USE_ITEM"; itemIndex: number }
  | { type: "ADVANCE_DIALOGUE" }
  | { type: "SELECT_DIALOGUE_CHOICE"; choiceIndex: number }
  | { type: "TOGGLE_INVENTORY" }
  | { type: "TOGGLE_STEALTH" }
  | { type: "PUZZLE_INPUT"; char: string }
  | { type: "PUZZLE_SUBMIT" }
  | { type: "PUZZLE_BACKSPACE" }
  | { type: "PUZZLE_QUIT" }
  | { type: "PUZZLE_SET"; value: string }
  | { type: "QTE_RESOLVE"; result: QteResult; accuracy: number; text?: string }
  | { type: "PICK_PERK"; index: number }
  | { type: "TALK_INPUT"; text: string }
  | { type: "CHAN_AI_REPLY"; id: number; text: string | null }
  | { type: "LOCKDOWN_TIMEOUT" }
  | { type: "SHOP_BUY"; index: number }
  | { type: "SHOP_HAGGLE" }
  | { type: "SHOP_LEAVE" }
  | { type: "UPLINK_RESULT"; input: string; title: string | null; flagsFound: number }
  | { type: "RESTART" }
  | { type: "LOAD_RUN"; state: GameState }; // continue a saved run (save.ts)
