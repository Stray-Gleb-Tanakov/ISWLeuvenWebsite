/* What ISW-Chan says while you play. */

import type { Game, GameEvent, HitMethod, RobotKind } from "./types";

const LINES = {
  badAim: [
    "the robot is the thing you're NOT hitting.",
    "wow. that wall will never recover.",
    "it's standing STILL. how.",
    "my grandma aims better. i don't have a grandma. i made one up for this.",
    "have you tried opening your eyes?",
    "the crosshair goes ON the robot. ON it. on. it.",
    "are you on a trackpad? shoot the floor twice if you're on a trackpad.",
    "ah, the famous 'scare them with the noise' strategy.",
    "you're redecorating. got it. more staples there, maybe.",
    "i've seen printers with better accuracy. YOUR printer.",
    "aim.exe has stopped responding.",
    "they're laughing at you. i taught them how. just now. for this.",
    "do you want me to turn on easy mode? there isn't one. lol.",
    "some people are good at this game. you'd hate them.",
  ],
  terribleAim: [
    "EIGHT. eight in a row. i'm putting this in the newsletter.",
    "statistically you should have hit something by now. by ACCIDENT.",
    "i'm not even mad. i'm taking notes.",
    "put the stapler down. slowly. give it to an adult.",
  ],
  goodAim: ["...okay that was good. don't tell anyone i said that.", "who are you and where's the other one."],
  waveComes: [
    "hear that? they're coming. all of them. well. some of them.",
    "you've been here too long. i called some friends.",
    "more robots! you're welcome.",
    "why would you stand still in a horror game. WHY.",
  ],
  torchEmpty: ["battery's dead. so are you, probably.", "oh no. the dark. where i live."],
  ventOpens: ["behind you.", "don't look up. actually, DO look up.", "i forgot to mention the vents."],
  alarm: [
    "smile. you're on camera.",
    "that camera saw you. now everybody sees you.",
    "you could've shot it, you know. it's right THERE.",
  ],
  cameraBroken: ["hey. that was MY camera.", "rude. i was watching that.", "...fine. i have forty more."],
  liftMoves: ["going up. don't touch the buttons. there are no buttons."],
  start: [
    "legal says this is NOT that other game. in that other game you can't even look up.",
    "building's closed. you're not supposed to be here. neither am i, technically.",
    "power's out. mostly. keep that torch pointed at the floor if you like living.",
    "they patrol at night now. nobody told them to. walk quietly.",
  ],
  floor1: ["labs. nobody's clocked out of here in months. there's someone on shift though."],
  floor2: ["the offices. the carpet hides your footsteps. it hides theirs too."],
  floor3: ["biotech. if it's green, don't lick it. if it's breathing, don't tell me."],
  floor4: ["last one before him. ...eat something."],
  floor5: ["that's NEXUS. he's a good boy. he's also going to try to kill you."],
  liftPowered: ["that's the last fuse. the lift's awake. so is everything else.", "ding. go."],
  fuse: ["got one. and now EVERYONE knows you've got one.", "that hum? that's the fuse. those footsteps? not the fuse."],
  lowHealth: ["you're leaking.", "i can hear your heart from here. so can they."],
  playerDied: ["and that's that. i'll mop.", "you lasted longer than the intern.", "...hello?"],
  sudo: ["you typed that with your whole chest.", "rm -rf. the family recipe."],
  outOfAmmo: ["click. click. it's empty, genius."],
  chanHelps: ["dropped you something. don't read into it.", "found this in my hands. for you."],
  torchDies: ["oops. fuse.", "i work better in the dark. do you?"],
  torchReturns: ["fine. lights."],
  doorBroken: ["that door had a handle. now everybody knows where you are."],
  emptyLocker: ["empty. somebody got here first.", "nothing. there's scratches on the inside, though."],
  lockerSweeper: ["it was waiting in there. for how long, do you think?"],
  nightShiftFirst: [
    "...that's the night shift. facilities swears it was scrapped. don't take your eyes off it.",
  ],
  nightShiftArrives: ["it's on this floor.", "do you hear that? no? good. ...now?"],
  nightShiftTouches: ["it let you go. it always lets you go. once."],
  nexusSits: ["he sat. he SAT. i've been trying that for years.", "good boy. ...not you."],
  nexusPhase: ["now you've annoyed him.", "that sound is his good fan breaking."],
  nexusDown: ["he's done. leave him be, or don't. it's up to you."],
  spared: ["you patted him. he's wagging a cable. i'm not crying, it's coolant."],
  finished: ["...right. well. he was old."],
  shredder: ["that's the shredder. it did HR's paperwork. it's loud. everyone will hear."],
  ping: ["ping cannon. bounces. mind your own face."],
} satisfies Record<string, string[]>;
type LineId = keyof typeof LINES;

const KILL_LINES: Partial<Record<HitMethod, string[]>> = {
  backstab: ["it never even turned around.", "quiet. i like quiet.", "goodnight."],
  thrown: ["you threw it. and it came BACK."],
  reflect: ["return to sender."],
  explosion: ["two for one."],
  ping: ["off the wall and into its face. geometry."],
};

/* Said the first time that kind of robot notices the player. */
const WARNINGS: Partial<Record<RobotKind, string>> = {
  sweeper: "that's a vacuum with a knife on it. RUN when it beeps.",
  walker: "that server rack just stood up. check the other ones.",
  printer: "the printer finally works. of course it does.",
  courier: "that one's carrying supplies, and it's scared of you. be a menace.",
  crawler: "cable crawler. it hates light. keep the flashlight on it. ...if you can.",
  mouse: "MICE. computer mice. don't let them get to your ankles.",
  vending: "the vending machine is throwing cola at you. it's warm cola. that's the worst part.",
  firewall: "that's a Firewall. shooting the wall doesn't work. it's a WALL. get behind it, dash into it, or keep shooting until it falls apart.",
  projector: "see the blue line? that's a projector. get out of the blue line.",
};

/* Misses in a row before she stops being polite about it. */
const TERRIBLE_STREAK = 8;
/* Seconds before she says something unimportant again. */
const PAUSE = 5;
const KILL_COMMENT_CHANCE = 0.3;
const LOW_HEALTH = 30;

export class Voice {
  private quietUntil = 0;
  private lastLines = new Map<string, string>();
  private warnedAbout = new Set<RobotKind>();
  private hasMetNightShift = false;

  constructor(private readonly random: () => number = Math.random) {}

  greet(): string {
    return this.pick("start", LINES.start);
  }

  /* The line for this event, or null if she has nothing to say. */
  react(game: Game, event: GameEvent): string | null {
    switch (event.type) {
      case "floorEntered":
        return event.floor === 0 ? null : this.say(game, `floor${event.floor}` as LineId);
      case "liftPowered":
      case "sudo":
      case "playerDied":
      case "chanHelps":
      case "torchDies":
      case "torchReturns":
      case "nexusSits":
      case "nexusPhase":
      case "nexusDown":
      case "nightShiftTouches":
        return this.say(game, event.type);
      case "alarm":
        return this.say(game, "alarm");
      case "shotMissed":
        return this.mention(game, event.streak >= TERRIBLE_STREAK ? "terribleAim" : "badAim");
      case "goodAim":
      case "torchEmpty":
      case "waveComes":
      case "ventOpens":
        return this.mention(game, event.type);
      case "cameraBroken":
      case "liftMoves":
      case "outOfAmmo":
      case "doorBroken":
        return this.mention(game, event.type);
      case "playerHurt": {
        const { health } = game.player;
        const isLow = health > 0 && health < LOW_HEALTH;
        return isLow ? this.mention(game, "lowHealth") : null;
      }
      case "won":
        return this.say(game, event.spared ? "spared" : "finished");
      case "nightShiftArrives":
        return this.announceNightShift(game);
      case "lockerOpened":
        if (event.content === "sweeper") return this.say(game, "lockerSweeper");
        return event.content === "nothing" ? this.mention(game, "emptyLocker") : null;
      case "pickup":
        if (event.newWeapon === "shredder" || event.newWeapon === "ping") {
          return this.say(game, event.newWeapon);
        }
        return event.kind === "fuse" ? this.mention(game, "fuse") : null;
      case "robotNotices":
        return this.warn(game, event.kind);
      case "robotKilled":
        return this.commentOnKill(game, event.method);
      default:
        return null;
    }
  }

  /* Important: interrupts whatever she was saying. */
  private say(game: Game, id: LineId): string {
    this.quietUntil = game.time + PAUSE;
    return this.pick(id, LINES[id]);
  }

  /* Not important: only when she has been quiet for a while. */
  private mention(game: Game, id: LineId): string | null {
    return game.time < this.quietUntil ? null : this.say(game, id);
  }

  private announceNightShift(game: Game): string {
    if (this.hasMetNightShift) return this.say(game, "nightShiftArrives");
    this.hasMetNightShift = true;
    return this.say(game, "nightShiftFirst");
  }

  private warn(game: Game, kind: RobotKind): string | null {
    const line = WARNINGS[kind];
    if (!line || this.warnedAbout.has(kind) || game.time < this.quietUntil - 3) return null;
    this.warnedAbout.add(kind);
    this.quietUntil = game.time + PAUSE;
    return line;
  }

  private commentOnKill(game: Game, method: HitMethod): string | null {
    const lines = KILL_LINES[method];
    const isTooSoon = game.time < this.quietUntil + 6;
    if (!lines || isTooSoon || this.random() > KILL_COMMENT_CHANCE) return null;
    this.quietUntil = game.time + PAUSE;
    return this.pick(method, lines);
  }

  /* A random line, but never the same one twice in a row. */
  private pick(id: string, lines: string[]): string {
    const newLines = lines.filter((line) => line !== this.lastLines.get(id));
    const choices = newLines.length > 0 ? newLines : lines;
    const line = choices[Math.floor(this.random() * choices.length)];
    this.lastLines.set(id, line);
    return line;
  }
}
