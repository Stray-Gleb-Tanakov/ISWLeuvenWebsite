import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { createInitialState, gameReducer } from "./engine";
import { applyPerk, rollPerkChoices } from "./perks";
import { createQte, rmEgg, shellResult, normalizeCommand, SHELL_PROBLEMS } from "./qte";
import { detectIntent, readInput, presentNpcs, NPCS, SCENES, CAT_TIMEOUT } from "./talk";
import { descentFrame, DESCENT_MS, WAY_DOWN } from "./descent";
import { raycastText as raycast } from "./raycaster";
import { makeLeech } from "./data";
import type { ClassName, Enemy, GameState, PerkId } from "./types";

afterEach(() => vi.restoreAllMocks());

function run(cls: ClassName = "Cyborg"): GameState {
  return gameReducer(createInitialState(), { type: "SELECT_CLASS", className: cls });
}

function withPerks(s: GameState, ...perks: PerkId[]): GameState {
  return { ...s, player: perks.reduce((p, id) => applyPerk(p, id), s.player!) };
}

function fight(s: GameState, enemy: Partial<Enemy> & { hp: number }): GameState {
  const e: Enemy = {
    id: "e-test", name: "Test Drone", symbol: "E", xpReward: 10, alive: true, x: 2, y: 1, floor: 0, ac: 1,
    statusEffects: [], ...enemy,
    stats: {
      maxMp: 0, mp: 0, atk: 10, def: 0, spd: 1, int: 0, ...(enemy.stats ?? {}),
      hp: enemy.hp, maxHp: Math.max(enemy.hp, enemy.stats?.maxHp ?? 0),
    },
  };
  return { ...s, mode: "COMBAT", currentEnemy: e, enemies: [...s.enemies, e] };
}

/* Math.random: queued values first, then `rest` */
function randomQueue(rest: number, ...values: number[]) {
  vi.spyOn(Math, "random").mockImplementation(() => values.shift() ?? rest);
}

describe("perks", () => {
  it("level-ups open a perk choice of 3 once you're out of combat", () => {
    let s = fight(run(), { hp: 1, xpReward: 1000 } as never);
    s = gameReducer(s, { type: "SPECIAL" });
    s = gameReducer(s, { type: "QTE_RESOLVE", result: "good", accuracy: 1 });
    expect(s.mode).toBe("PERK");
    expect(s.perkChoices).toHaveLength(3);
    const picked = s.perkChoices![1];
    s = gameReducer(s, { type: "PICK_PERK", index: 1 });
    expect(s.player!.perks).toContain(picked);
    // several level-ups at once queue several picks
    expect(["PERK", "EXPLORE"]).toContain(s.mode);
  });

  it("never offers a perk you already have", () => {
    const p = withPerks(run(), "glass_cannon", "paranoia", "vampiric", "overcharge", "black_market").player!;
    for (let i = 0; i < 20; i++) expect(rollPerkChoices(p).some((id) => p.perks.includes(id))).toBe(false);
  });

  it("Glass Cannon: +50% damage, -30% max HP", () => {
    const s = withPerks(run(), "glass_cannon");
    expect(s.player!.stats.maxHp).toBe(Math.round(run().player!.stats.maxHp * 0.7)); // whatever the class's HP is
    const base = fight(run(), { hp: 999 });
    const boosted = fight(s, { hp: 999 });
    randomQueue(0.99, 0.5); // d20 = 11 hits AC 1; then no brace
    const plain = gameReducer(base, { type: "ATTACK" });
    randomQueue(0.99, 0.5);
    const cannon = gameReducer(boosted, { type: "ATTACK" });
    expect(999 - cannon.currentEnemy!.stats.hp).toBe(Math.floor((999 - plain.currentEnemy!.stats.hp) * 1.5));
  });

  it("Vampiric Code heals 10% of damage dealt", () => {
    let s = withPerks(run(), "vampiric");
    s = { ...s, player: { ...s.player!, stats: { ...s.player!.stats, hp: 50 } } };
    randomQueue(0.99, 0.5); // hit, then the enemy doesn't get a brace prompt...
    const after = gameReducer(fight(s, { hp: 999 }), { type: "ATTACK" });
    expect(after.log.some((l) => l.includes("Vampiric Code drains"))).toBe(true);
  });

  it("Paranoia: more braces, shorter windows, tiny perfect window, perfect brace counters", () => {
    const normal = createQte("brace", 0, () => 0.5);
    const paranoidQte = createQte("brace", 0, () => 0.5, { windowMult: 0.6, perfectFrac: 0.12 });
    expect(paranoidQte.windowMs).toBeLessThan(normal.windowMs * 0.65);
    expect(paranoidQte.perfectFrac).toBe(0.12);

    let braced = 0;
    const s = withPerks(run(), "paranoia");
    for (let i = 0; i < 300; i++) if (gameReducer(fight(s, { hp: 999 }), { type: "ATTACK" }).mode === "QTE") braced++;
    expect(braced).toBeGreaterThan(140); // ~60%

    let t = fight(s, { hp: 999 });
    randomQueue(0.99, 0.99, 0.1); // player d20=20, brace roll succeeds
    t = gameReducer(t, { type: "ATTACK" });
    expect(t.qte?.kind).toBe("brace");
    const before = t.currentEnemy!.stats.hp;
    t = gameReducer(t, { type: "QTE_RESOLVE", result: "perfect", accuracy: 1 });
    expect(t.log.some((l) => l.includes("Paranoia counter-attack"))).toBe(true);
    expect(t.currentEnemy!.stats.hp).toBeLessThan(before);
  });

  it("Overcharge refunds the special's MP on a perfect", () => {
    const s = withPerks(run("Cyborg"), "overcharge");
    const q = gameReducer(fight(s, { hp: 999 }), { type: "SPECIAL" });
    const r = gameReducer(q, { type: "QTE_RESOLVE", result: "perfect", accuracy: 1 });
    expect(r.player!.stats.mp).toBe(s.player!.stats.mp);
  });
});

describe("Leech Bot", () => {
  const leech = (stolen = 0): Partial<Enemy> & { hp: number } => ({ ...makeLeech(0, 2, 1, "leech-test"), hp: 999, stolen });

  it("steals credits instead of HP", () => {
    let s = run();
    s = fight({ ...s, player: { ...s.player!, credits: 100 } }, leech());
    randomQueue(0.5, 0.99, 0.99, 0.99, 0.0); // player hits, no flee (no credits yet), no brace, enemy d20=20, steal 10
    const after = gameReducer(s, { type: "ATTACK" });
    expect(after.player!.stats.hp).toBe(s.player!.stats.hp);
    expect(after.player!.credits).toBeLessThan(100);
    expect(after.currentEnemy!.stolen).toBe(100 - after.player!.credits);
    expect(after.runStats.creditsStolen).toBe(after.currentEnemy!.stolen);
  });

  it("tries to flee with your credits: grab it or it escapes onto the floor", () => {
    const s = fight(run(), leech(40));
    randomQueue(0.99, 0.99, 0.1); // player d20=20, flee roll succeeds
    const fleeing = gameReducer(s, { type: "ATTACK" });
    expect(fleeing.qte?.kind).toBe("grab");

    const caught = gameReducer(fleeing, { type: "QTE_RESOLVE", result: "perfect", accuracy: 1 });
    expect(caught.mode).toBe("COMBAT");
    expect(caught.currentEnemy!.grabbed).toBe(true);

    const gone = gameReducer(fleeing, { type: "QTE_RESOLVE", result: "miss", accuracy: 0 });
    expect(gone.mode).toBe("EXPLORE");
    const onFloor = gone.enemies.find((e) => e.id === "leech-test")!;
    expect(onFloor.alive).toBe(true);
    expect(onFloor.name).toBe("Leech Bot [40 cr]");
  });

  it("killing it returns what it stole plus a bounty", () => {
    const s = fight(run(), { ...leech(40), hp: 1 });
    const q = gameReducer(s, { type: "SPECIAL" });
    const done = gameReducer(q, { type: "QTE_RESOLVE", result: "good", accuracy: 1 });
    expect(done.player!.credits).toBeGreaterThanOrEqual(40 + 15);
  });
});

describe("ISW-Chan", () => {
  it("every floor has a leech, and later floors a possessed fragment", () => {
    const s = createInitialState();
    expect(s.enemies.filter((e) => e.behavior === "leech")).toHaveLength(1);
    expect(s.enemies.some((e) => e.fragment)).toBe(false); // floor 1: no fragment yet
  });

  it("hacks into the log when you go downstairs", () => {
    let s = run();
    const stairsY = s.maps[0].findIndex((r) => r.includes(">"));
    const stairsX = s.maps[0][stairsY].indexOf(">");
    s = { ...s, enemies: [], player: { ...s.player!, x: stairsX - 1, y: stairsY } };
    s = gameReducer(s, { type: "MOVE", dx: 1, dy: 0 });
    expect(s.player!.floor).toBe(1);
    expect(s.log.some((l) => l.startsWith("[ISW-Chan]"))).toBe(true);
    expect(s.enemies.filter((e) => e.floor === 1 && e.fragment)).toHaveLength(1);
  });
});

describe("Sysadmin", () => {
  it("accepts real fixes, with or without sudo", () => {
    const qte = createQte("shell", 0, () => 0);
    expect(qte.prompt).toBe(SHELL_PROBLEMS[0].error);
    expect(shellResult(qte, "chmod +x deploy.sh", 1000)).toBe("perfect");
    expect(shellResult(qte, "sudo   chmod +x ./deploy.sh", 4000)).toBe("good");
    expect(shellResult(qte, "chmod +x deploy.sh", 6000)).toBe("miss"); // too slow
    expect(shellResult(qte, "rm deploy.sh", 1000)).toBe("miss");
    expect(normalizeCommand("SUDO Apt   Update")).toBe("apt update");
  });

  it("timers are 5 / 7 / 12 seconds", () => {
    expect([...new Set(SHELL_PROBLEMS.map((p) => p.seconds))].sort((a, b) => a - b)).toEqual([5, 7, 12]);
  });

  it("fixing deploys a drone that soaks hits", () => {
    let s = gameReducer(fight(run("Sysadmin"), { hp: 999 }), { type: "SPECIAL" });
    expect(s.qte?.kind).toBe("shell");
    s = gameReducer(s, { type: "QTE_RESOLVE", result: "good", accuracy: 1, text: s.qte!.answers![0] });
    expect(s.player!.drone).not.toBeNull();
  });

  it("rm -rf /: refused like real rm · rm -rf /*: deletes the enemy and leaves you at 1 HP", () => {
    expect(rmEgg("sudo rm -rf /")).toBe("refused");
    expect(rmEgg("sudo rm -rf /*")).toBe("nuke");
    expect(rmEgg("rm -rf --no-preserve-root /")).toBe("nuke");
    expect(rmEgg("rm -rf ./build")).toBeNull();

    const start = gameReducer(fight(run("Sysadmin"), { hp: 999 }), { type: "SPECIAL" });
    const refused = gameReducer(start, { type: "QTE_RESOLVE", result: "miss", accuracy: 0, text: "sudo rm -rf /" });
    expect(refused.log.some((l) => l.includes("--no-preserve-root"))).toBe(true);
    const nuked = gameReducer(start, { type: "QTE_RESOLVE", result: "miss", accuracy: 0, text: "sudo rm -rf /*" });
    expect(nuked.mode).toBe("EXPLORE"); // enemy deleted
    expect(nuked.player!.stats.hp).toBe(1);
    expect(nuked.fx?.kind).toBe("nuke");
  });

  it("the nuke only halves the final boss", () => {
    const start = gameReducer(fight(run("Sysadmin"), { id: "boss-5", name: "NEXUS", isBoss: true, hp: 320 } as never), { type: "SPECIAL" });
    const nuked = gameReducer(start, { type: "QTE_RESOLVE", result: "miss", accuracy: 0, text: "sudo rm -rf /*" });
    expect(nuked.currentEnemy!.stats.hp).toBe(160);
  });
});

describe("Script Kiddie", () => {
  it("borrows a random class QTE every special", () => {
    const kinds = new Set<string>();
    for (let i = 0; i < 60; i++) kinds.add(gameReducer(fight(run("Script Kiddie"), { hp: 999 }), { type: "SPECIAL" }).qte!.kind);
    expect([...kinds].sort()).toEqual(["combo", "gauge", "hack", "shell"]);
  });
});

describe("run summary stats", () => {
  it("records the killer", () => {
    let s = fight(run(), { hp: 999, name: "Firewall Daemon", stats: { atk: 999 } as never });
    s = { ...s, player: { ...s.player!, stats: { ...s.player!.stats, hp: 1 } } };
    randomQueue(0.99, 0.0, 0.99, 0.99); // player misses (d20=1), no brace, enemy d20=20
    s = gameReducer(s, { type: "ATTACK" });
    expect(s.mode).toBe("GAME_OVER");
    expect(s.runStats.killedBy).toBe("Firewall Daemon");
    expect(s.runStats.damageTaken).toBeGreaterThan(0);
  });
});

describe("talk mode", () => {
  // no random ambushes, predictable line picks
  beforeEach(() => { vi.spyOn(Math, "random").mockReturnValue(0.99); });

  function talkRun() {
    return gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Social Engineer" });
  }
  const say = (s: GameState, ...lines: string[]) => lines.reduce((st, text) => gameReducer(st, { type: "TALK_INPUT", text }), s);
  const lastSaid = (s: GameState) => s.log.filter((l) => !l.startsWith("[trust")).at(-1);
  const trust = (s: GameState, id: string) => s.talk!.memory[id]?.trust ?? 0;
  /* the full con on the guard: claim, proof, reason */
  const winGuard = (s: GameState) => say(s, "south", "security", "talk to the guard", "evening, I'm from IT", "Lander sent me", "I'm here to fix the coffee machine");

  it("reads intents from free text", () => {
    expect(detectIntent("hey there")).toBe("greet");
    expect(detectIntent("I'm from IT, here to fix the coffee machine")).toBe("bluff_it");
    expect(detectIntent("give me the keycard or else")).toBe("threaten");
    expect(detectIntent("can I have your keycard please")).toBe("ask_keycard");
    expect(detectIntent("I'll pay you 30 credits")).toBe("bribe");
    expect(detectIntent("you're a zombie process, just exit")).toBe("logic");
    expect(detectIntent("purple monkey dishwasher")).toBe("unknown");
  });

  it("scores mixed sentences: the strongest intent wins", () => {
    expect(detectIntent("I'm from IT, give me the key or else")).toBe("threaten");
    expect(readInput("thanks, I'm from tech support, could you please help").intent).toBe("bluff_it");
    expect(readInput("thanks, I'm from tech support, could you please help").polite).toBe(true);
  });

  it("the whole run is a text adventure", () => {
    const s = talkRun();
    expect(s.mode).toBe("TALK");
    expect(s.talk!.scene).toBe("closet");
  });

  it("one bluff isn't enough: the guard tests you", () => {
    const s = say(talkRun(), "south", "security", "talk to the guard", "I'm from IT");
    expect(s.talk!.flags).not.toContain("keycard");
    expect(s.log.some((l) => l.includes("who signed your work order"))).toBe(true);
    expect(s.talk!.memory.guard.pending).toBe("who_sent");
  });

  it("claim + the systeembeheerder's name + a real reason = keycard and the drone code", () => {
    const s = winGuard(talkRun());
    expect(trust(s, "guard")).toBe(100);
    expect(s.talk!.flags).toEqual(expect.arrayContaining(["keycard", "knows_code"]));
    expect(s.talk!.npc).toBeNull(); // conversation over
  });

  it("natural phrasing works: IT-ish answers and reasons aren't mistaken for repeating yourself", () => {
    const s = say(talkRun(), "south", "security", "talk to the guard", "evening, I'm from IT",
      "Lander signed it, he's the systeembeheerder", "the coffee machine has been broken for weeks, I'm here to fix it");
    expect(s.talk!.flags).toContain("keycard");
  });

  it("the con works in Dutch and in chat slang too", () => {
    const nl = say(talkRun(), "south", "security", "talk to the guard", "goedenavond, ik ben van ICT",
      "Lander, de systeembeheerder", "de koffiemachine... the coffee machine is kapot");
    expect(nl.talk!.flags).toContain("keycard");
    const slang = say(talkRun(), "south", "security", "talk to the guard", "yo im from IT", "landr sent me", "fixing ur printer");
    expect(slang.talk!.flags).toContain("keycard");
  });

  it("everyone answers the basics in character", () => {
    let s = say(talkRun(), "south", "security", "talk to the guard", "who are you?");
    expect(lastSaid(s)).toContain("Kowalski");
    s = say(s, "why are you even down here?");
    expect(["I ask the questions", "Does it look like I know", "Ask the systeembeheerder"].some((q) => lastSaid(s)!.includes(q))).toBe(true);
    s = say(s, "help me");
    expect(lastSaid(s)).toContain("back out the door");
  });

  it("a wrong name raises suspicion instead", () => {
    const s = say(talkRun(), "south", "security", "talk to the guard", "I'm from IT", "uh, Bob sent me");
    expect(s.talk!.suspicion.guard).toBeGreaterThanOrEqual(35);
    expect(trust(s, "guard")).toBe(20);
  });

  it("getting caught is fatal", () => {
    const s = say(talkRun(), "south", "security", "talk to the guard", "I'm from IT", "Bob", "the boss sent me", "or else");
    expect(s.mode).toBe("GAME_OVER");
    expect(s.runStats.killedBy).toBe("KOWALSKI");
    expect(s.log.some((l) => l.includes("silent alarm"))).toBe(true);
  });

  it("stalling costs you too: every line adds a little suspicion", () => {
    const s = say(talkRun(), "south", "security", "talk to the guard", "nice weather", "how's the coffee");
    expect(s.talk!.suspicion.guard).toBeGreaterThan(0);
  });

  it("the drone needs the maintenance code the guard gives you", () => {
    let s = say(talkRun(), "south", "go east");
    expect(s.talk!.scene).toBe("corridor");
    s = say(s, "talk to the drone", "maintenance crew, routine check", "uh, 1234");
    expect(s.talk!.flags).not.toContain("drone_off");
    expect(s.talk!.suspicion.drone).toBeGreaterThanOrEqual(40);

    let t = winGuard(talkRun());
    t = say(t, "back", "talk to the drone", "maintenance crew, routine check", "code 404");
    expect(t.talk!.flags).toContain("drone_off");
    expect(presentNpcs(t).map((n) => n.id)).not.toContain("drone");
    t = say(t, "go east", "go down the hatch");
    expect(t.mode).toBe("TALK");
    expect(t.talk!.scene).toBe("lab_landing");
    expect(t.player!.floor).toBe(1);
  });

  it("the hatch stays shut without a keycard", () => {
    // sneak past with the code but no keycard
    let s = winGuard(talkRun());
    s = { ...s, talk: { ...s.talk!, flags: s.talk!.flags.filter((f) => f !== "keycard") } };
    s = say(s, "back", "talk to drone", "maintenance", "404", "east", "go down the hatch");
    expect(s.mode).toBe("TALK");
    expect(s.log.at(-1)).toContain("keycard slot blinks red");
  });

  it("the process needs two real arguments, then the right exit code", () => {
    let s = say(talkRun(), "south", "server hall", "go to the archive");
    expect(s.talk!.scene).toBe("hall");
    s = say(s, "talk to the process", "your parent process is dead");
    expect(s.talk!.flags).not.toContain("process_gone");
    s = say(s, "you're a zombie now");
    expect(s.talk!.memory.process.pending).toBe("exit_code");
    s = say(s, "exit with 0");
    expect(s.talk!.flags).toContain("process_gone");
  });

  it("broke? the leech points you to the terminals (and away from nmap)", () => {
    const s = say(talkRun(), "south", "server hall", "talk to process", "your parent is gone", "you are a zombie", "0", "archive",
      "talk to the leech", "here, have some credits");
    expect(s.player!.credits).toBe(0);
    expect(s.log.some((l) => l.includes("Terminals pay"))).toBe(true);
    expect(s.log.some((l) => l.includes("Do NOT nmap random stuff"))).toBe(true);
  });

  it("the leech wants credits and a tip where to find more", () => {
    let s = say(talkRun(), "south", "server hall", "talk to process", "your parent is gone", "you are a zombie", "0", "archive", "take the medkit");
    expect(s.log.at(-1)).toContain("MINE");
    s = { ...s, player: { ...s.player!, credits: 40 } };
    s = say(s, "talk to the leech", "here, have 15 credits");
    expect(s.talk!.flags).not.toContain("leech_gone");
    s = say(s, "the guard upstairs has loads");
    expect(s.talk!.flags).toContain("leech_gone");
    expect(s.player!.credits).toBe(25);
    s = say(s, "take the medkit", "take the lanyard");
    expect(s.player!.inventory.some((i) => i.id === "talk-medkit")).toBe(true);
    expect(s.talk!.flags).toContain("took_lanyard");
  });

  it("topics get their own lines, unknown words are echoed back in character", () => {
    let s = say(talkRun(), "south", "security", "talk to guard", "how is the coffee down here");
    expect(lastSaid(s)).toContain("coffee machine");
    s = say(s, "do you know thomas");
    expect(lastSaid(s)).toContain("contact page");
    s = say(s, "quantum dishwasher");
    expect(lastSaid(s)).toMatch(/dishwasher|Dishwasher/);
  });

  it("remembers your claims: IT and then the boss doesn't add up", () => {
    const s = say(talkRun(), "south", "security", "talk to guard", "I'm from IT", "Lander", "actually the boss sent me");
    expect(s.log.some((l) => l.includes("Which is it?"))).toBe(true);
  });

  it("notices when you say the same thing three times", () => {
    const s = say(talkRun(), "south", "security", "talk to guard", "nice hat", "nice shoes", "nice jacket");
    expect(lastSaid(s)).toContain("You said that already");
  });

  it("manners lower suspicion", () => {
    const rude = say(talkRun(), "south", "security", "talk to guard", "the boss sent me");
    const polite = say(talkRun(), "south", "security", "talk to guard", "sorry, the boss sent me");
    expect(polite.talk!.suspicion.guard).toBeLessThan(rude.talk!.suspicion.guard);
  });

  it("people show up as emoticons; the portrait is only for conversations", () => {
    const s = say(talkRun(), "south", "security");
    expect(presentNpcs(s).map((n) => n.emote)).toEqual(["(-_-)"]);
  });

  it("Social Engineers never fight: no ambushes, and attacking just doesn't happen", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.01); // used to be an ambush roll
    let s = say(talkRun(), "south");
    expect(s.mode).toBe("TALK");
    expect(s.talk!.scene).toBe("corridor");
    s = say(s, "attack the drone");
    expect(s.mode).toBe("TALK");
    expect(s.currentEnemy).toBeNull();
    expect(s.log.at(-1)).toContain("talk to drone instead");
    s = say(s, "security", "punch kowalski");
    expect(s.mode).toBe("TALK");
    expect(s.talk!.npc).toBeNull();
  });

  /* floor 1 done the honest way, down to the lab */
  const toLab = () => say(winGuard(talkRun()), "back", "talk to the drone", "maintenance crew, routine check", "code 404", "go east", "go down the hatch");

  it("floor 2: if you found Jonas dead in the other game, he half remembers it (once)", () => {
    const meet = (seenDead?: string[]) => {
      let s = gameReducer(createInitialState(), { type: "SELECT_CLASS", className: "Social Engineer", seenDead });
      s = say(s, "south", "security", "talk to the guard", "evening, I'm from IT", "Lander sent me", "I'm here to fix the coffee machine",
        "back", "talk to the drone", "maintenance crew, routine check", "code 404", "go east", "go down the hatch", "east", "north", "talk to jonas");
      return s;
    };
    expect(meet(["Jonas"]).log.join(" ")).toContain("have we met?");
    expect(meet([]).log.join(" ")).not.toContain("have we met?");
    const again = say(meet(["Jonas"]), "bye", "talk to jonas");
    expect(again.log.filter((l) => l.includes("have we met?"))).toHaveLength(1);
  });

  it("floor 2: Jonas trades the Sentinel's passphrase for news from outside and the number she won't say", () => {
    let s = toLab();
    expect(s.talk!.scene).toBe("lab_landing");
    s = say(s, "east");
    expect(s.talk!.scene).toBe("lab_cold");
    s = say(s, "go to the lift");
    expect(s.talk!.scene).toBe("lab_cold"); // the Sentinel blocks it
    s = say(s, "north", "read the whiteboard");
    expect(s.log.some((l) => l.includes("i don't do 100"))).toBe(true);
    s = say(s, "talk to jonas", "hi", "the lockdown ended years ago", "students are back, there are gamenights again");
    expect(s.talk!.memory.jonas.pending).toBe("real");
    s = say(s, "100");
    expect(s.talk!.flags).toContain("passphrase");
    s = say(s, "south");
    // she was listening
    expect(s.talk!.flags).toContain("jonas_dead");
    expect(s.log.some((l) => l.includes("shatters"))).toBe(true);
    s = say(s, "north");
    expect(presentNpcs(s).map((n) => n.id)).not.toContain("jonas");
    s = say(s, "take the crisps");
    expect(s.player!.inventory.some((i) => i.id === "talk-crisps")).toBe(true);
    s = say(s, "south", "talk to the sentinel", "hello", "hunter2");
    expect(s.talk!.flags).toContain("sentinel_off");
    s = say(s, "east");
    expect(s.talk!.scene).toBe("lab_lift");
    s = say(s, "press down");
    expect(s.talk!.scene).toBe("farm_landing");
    expect(s.player!.floor).toBe(2);
  });

  it("naming the whiteboard reads it and draws it, even mid-conversation, without saying it to Jonas", () => {
    let s = say(toLab(), "east", "north", "whiteboard");
    expect(s.log.some((l) => l.includes("i don't do 100"))).toBe(true);
    expect(s.talk!.showing).toBe("lab_main:0");
    expect(s.talk!.npc).toBeNull();
    s = say(s, "talk to jonas", "look at the whiteboard");
    expect(s.talk!.npc).toBe("jonas"); // still talking to him
    expect(s.talk!.showing).toBe("lab_main:0");
    expect(s.talk!.memory.jonas?.recent ?? []).toEqual([]); // he never heard it
    s = say(s, "hi");
    expect(s.talk!.showing).toBeUndefined(); // the board goes away with the next thing you say
  });

  it("floor 2: skip Jonas and guess the passphrase, and she kills him anyway", () => {
    let s = say(toLab(), "east", "talk to the sentinel", "hunter2", "east");
    expect(s.talk!.scene).toBe("lab_lift");
    expect(s.talk!.flags).toEqual(expect.arrayContaining(["jonas_dead", "jonas_framed"]));
    expect(s.log.some((l) => l.includes("only one person down here knows it"))).toBe(true);
    expect(s.log.some((l) => l.includes("...oh. oops."))).toBe(true);
    s = say(s, "west", "north");
    expect(presentNpcs(s).map((n) => n.id)).not.toContain("jonas");
    expect(s.log.some((l) => l.includes("Jonas-shaped outline"))).toBe(true);
  });

  it("floor 2: a wrong passphrase gets you frozen", () => {
    let s = say(toLab(), "east", "talk to the sentinel", "hi", "password123");
    expect(s.talk!.suspicion.sentinel).toBeGreaterThanOrEqual(35);
    s = say(s, "admin123", "letmein");
    expect(s.mode).toBe("GAME_OVER");
  });

  it("floor 2: the swear jar pays for bribes, and every floor has its own shop", () => {
    let s = say(toLab(), "south");
    const before = s.player!.credits;
    s = say(s, "take the swear jar");
    expect(s.player!.credits).toBe(before + 25);
    s = say(s, "back", "shop");
    expect(s.mode).toBe("SHOP");
    expect(s.merchants.find((m) => m.id === s.currentMerchant)?.floor).toBe(1);
  });

  /* through the lab, down to the cluster */
  const toCluster = () => say(toLab(), "east", "north", "talk to jonas", "hi", "the lockdown ended", "students are back", "100",
    "south", "talk to sentinel", "hunter2", "east", "press down");

  it("floor 3: Thomas needs the runbook command, typed for him", () => {
    let s = toCluster();
    expect(s.talk!.scene).toBe("farm_landing");
    s = say(s, "south", "east", "press the button");
    expect(s.talk!.scene).toBe("farm_lift");
    expect(s.log.at(-1)).toContain("POD NOT FOUND");
    s = say(s, "back", "read the runbook");
    expect(s.log.some((l) => l.includes("rollout restart"))).toBe(true);
    s = say(s, "talk to thomas", "what happened to your arm?");
    expect(s.log.some((l) => l.includes("SHARK"))).toBe(true);
    s = say(s, "I know kubernetes");
    expect(s.talk!.memory.thomas.pending).toBe("fix");
    s = say(s, "kubectl delete pod lift");
    expect(s.talk!.suspicion.thomas).toBeGreaterThanOrEqual(30);
    expect(s.talk!.memory.thomas.pending).toBe("fix"); // he asks again
    s = say(s, "kubectl rollout restart deployment/lift");
    expect(s.talk!.flags).toContain("cluster_fixed");
    s = say(s, "east", "press down");
    expect(s.talk!.scene).toBe("media_hall");
    expect(s.player!.floor).toBe(3);
  });

  it("floor 4: Ive wants her posters noticed and the charade kept", () => {
    let s = say(toCluster(), "south", "talk to thomas", "I know kubernetes", "kubectl rollout restart", "east", "press down");
    s = say(s, "south", "go down");
    expect(s.talk!.scene).toBe("media_stairs"); // poster on the door
    s = say(s, "back", "read the poster", "east", "take an eclair");
    expect(s.log.at(-1)).toContain("slaps your hand");
    s = say(s, "talk to ive", "your posters are amazing", "don't worry, I'll keep the secret");
    expect(s.talk!.memory.ive.pending).toBe("line");
    s = say(s, "nothing to see here, everything is fine");
    expect(s.talk!.flags).toContain("ive_ok");
    expect(s.player!.inventory.some((i) => i.id === "talk-eclair")).toBe(true);
    s = say(s, "back", "south", "go down the stairs");
    expect(s.talk!.scene).toBe("exec_lobby");
    expect(s.player!.floor).toBe(4);
  });

  it("Ive answers her own subjects, and 'job' isn't 'work'", () => {
    let s = say(toCluster(), "south", "talk to thomas", "I know kubernetes", "kubectl rollout restart", "east", "press down", "east", "talk to ive");
    s = say(s, "do you have a job lined up?");
    expect(lastSaid(s)).toMatch(/HISS|Gulps/);
    s = say(s, "how's work?");
    expect(lastSaid(s)).toMatch(/chuds|right to work|This is fine/);
    s = say(s, "do you like yuri");
    expect(lastSaid(s)).toBe('"We love yuri."');
    s = say(s, "any events coming up?");
    expect(lastSaid(s)).toMatch(/poster/i);
    s = say(s, "what phone do you have?");
    expect(lastSaid(s)).toMatch(/second hand|major brand/);
    s = say(s, "I use windows");
    expect(lastSaid(s)).toMatch(/Microslop|pissed/);
  });

  it("Ive's wrong-answer line is one of hers, not all three at once", () => {
    let s = say(toCluster(), "south", "talk to thomas", "I know kubernetes", "kubectl rollout restart", "east", "press down", "east",
      "talk to ive", "love the posters", "I promise I won't tell", "there's a rogue AI down here");
    const fails = ["Don't say that", "gonna get slimed", "No that's not it"];
    expect(s.log.filter((l) => fails.some((f) => l.includes(f)))).toHaveLength(1);
  });

  it("Ive's posters hang in her corridor: name one and it's shown", () => {
    let s = say(toCluster(), "south", "talk to thomas", "I know kubernetes", "kubectl rollout restart", "east", "press down");
    expect(s.talk!.scene).toBe("media_hall");
    for (const [name, line] of [["refrigerator", "cat not included"], ["the examenwiki poster", "pspsps"], ["cybersecurity", "blue team"], ["meeting poster", "general meeting"]]) {
      s = say(s, name);
      expect(s.talk!.showing, name).toMatch(/^media_hall:[1-4]$/);
      expect(s.log.some((l) => l.includes(line)), name).toBe(true);
    }
    s = say(s, "poster");
    expect(s.talk!.showing).toBeUndefined(); // the big NOTHING TO SEE HERE one is just text
    expect(s.log.at(-1)).toContain("do NOT move this poster");
  });

  it("floor 5: the visitor log gets you past Kestrel, the minutes get you past HYDRA", () => {
    let s = say(toCluster(), "south", "talk to thomas", "I know kubernetes", "kubectl rollout restart", "east", "press down",
      "east", "talk to ive", "love the posters", "I promise I won't tell", "everything is fine", "back", "south", "go down");
    expect(s.talk!.scene).toBe("exec_lobby");
    s = say(s, "go south");
    expect(s.talk!.scene).toBe("exec_lobby"); // appointments only
    s = say(s, "read the visitor log");
    expect(s.log.some((l) => l.includes("ROOM 0x2A"))).toBe(true);
    s = say(s, "talk to the agent", "I have a meeting with the board", "room 0x2A");
    expect(s.talk!.flags).toContain("agent_clear");
    s = say(s, "south", "read the minutes", "south");
    expect(s.talk!.scene).toBe("exec_board");
    s = say(s, "go down the lift");
    expect(s.mode).toBe("TALK"); // board members only
    s = say(s, "talk to hydra", "I'd like to propose a motion", "let's vote, a majority decides");
    expect(s.talk!.memory.hydra.pending).toBe("precedent");
    s = say(s, "to unplug her");
    expect(s.talk!.flags).toContain("motion_passed");
    s = say(s, "take the lift down");
    expect(s.talk!.scene).toBe("core_landing");
    expect(s.player!.floor).toBe(5);
  });

  /* all the way down to the core */
  const toCore = () => say(toCluster(), "south", "talk to thomas", "I know kubernetes", "kubectl rollout restart", "east", "press down",
    "east", "talk to ive", "love the posters", "I promise I won't tell", "everything is fine", "back", "south", "go down",
    "talk to the agent", "I have a meeting with the board", "room 0x2A", "south", "south",
    "talk to hydra", "I'd like to propose a motion", "let's vote, a majority decides", "to unplug her", "take the lift down");

  it("floor 6: NEXUS only sleeps for her code, pieced together from her room", () => {
    let s = toCore();
    expect(s.talk!.scene).toBe("core_landing");
    s = say(s, "south", "leave");
    expect(s.mode).toBe("TALK"); // he's lying across the exit
    s = say(s, "east", "read the note");
    expect(s.log.at(-1)).toContain("nothing like that to read");
    s = say(s, "open the chest");
    expect(s.log.at(-1)).toContain("DDMM");
    s = say(s, "1234");
    expect(s.talk!.flags).not.toContain("chest_open");
    s = say(s, "read the diary");
    expect(s.log.some((l) => l.includes("31 oct 2019, 13:37"))).toBe(true);
    s = say(s, "enter 3110");
    expect(s.talk!.flags).toContain("chest_open");
    s = say(s, "read the note");
    expect(s.log.some((l) => l.includes("where i stop counting"))).toBe(true);
    s = say(s, "south", "talk to nexus", "who's a good boy?", "time to sleep, buddy");
    expect(s.talk!.memory.nexus.pending).toBe("code");
    s = say(s, "FIREWALL-1337-412-100");
    expect(s.talk!.suspicion.nexus).toBeGreaterThanOrEqual(35);
    expect(s.talk!.memory.nexus.pending).toBe("code"); // asks again
    s = say(s, "Firewall 13:37 412 99");
    expect(s.talk!.flags).toContain("nexus_asleep");
    const left = say(s, "leave");
    expect(left.mode).toBe("WIN");
    expect(left.log.some((l) => l.includes("YOU TALKED YOUR WAY OUT"))).toBe(true);
    expect(left.log.some((l) => l.includes("browser fingerprint"))).toBe(true);
    const stayed = say(s, "stay");
    expect(stayed.mode).toBe("WIN");
    expect(stayed.log.some((l) => l.includes("YOU STAYED"))).toBe(true);
    expect(stayed.chanAffection?.delta).toBe(10);
    expect(stayed.talk!.flags).toContain("stayed");
  });

  it("three wrong codes and NEXUS eats you", () => {
    const s = say(toCore(), "south", "talk to nexus", "sleep", "password", "hunter2", "0x2a");
    expect(s.mode).toBe("GAME_OVER");
    expect(s.runStats.killedBy).toBe("NEXUS");
  });

  /* floor 1's east wing, in a conversation with her intercom */
  const atIntercom = () => say(winGuard(talkRun()), "back", "talk to the drone", "maintenance crew, routine check", "code 404", "go east", "talk to the intercom");

  it("be mean to ISW-Chan and Firewall comes for you: five commands, typed fast", () => {
    let s = say(atIntercom(), "you're a stupid useless chatbot");
    expect(s.talk!.npc).toBe("firewall");
    expect(s.log.some((l) => l.includes("sudo cp food > firewall"))).toBe(true);
    s = say(s, "sudo cp food > firewall", "mv firewall ~/bed", "touch firewall", "echo 'sorry' > /dev/firewall", "cat firewall");
    expect(s.talk!.flags).toContain("firewall_calm");
    expect(s.talk!.npc).toBeNull();
    expect(s.mode).toBe("TALK");
    // once per run
    s = say(s, "talk to the intercom", "you're stupid");
    expect(s.talk!.npc).toBe("isw");
  });

  it("after Firewall, being mean can make her face glitch", () => {
    let s = say(atIntercom(), "you're stupid", "sudo cp food > firewall", "mv firewall ~/bed", "touch firewall", "echo sorry > /dev/firewall", "cat firewall");
    s = say(s, "talk to the intercom");
    const before = s.chanGlitch?.id ?? 0;
    vi.spyOn(Math, "random").mockReturnValue(0.1);
    s = say(s, "you're useless");
    expect(s.chanGlitch?.id).toBe(before + 1);
  });

  it("three misses and Firewall pushes you off the desk", () => {
    let s = say(atIntercom(), "I'll unplug you, you idiot");
    s = say(s, "sudo cp fod > firewall"); // typo
    expect(s.talk!.cat!.misses).toBe(1);
    s = say(s, CAT_TIMEOUT, CAT_TIMEOUT);
    expect(s.mode).toBe("GAME_OVER");
    expect(s.runStats.killedBy).toBe("FIREWALL");
  });

  it("the right command is still a miss if the clock ran out", () => {
    let s = say(atIntercom(), "shut up, stupid");
    const late = s.talk!.cat!.deadline + 1;
    vi.spyOn(Date, "now").mockReturnValue(late);
    s = say(s, "sudo cp food > firewall");
    expect(s.talk!.cat!.step).toBe(0);
    expect(s.talk!.cat!.misses).toBe(1);
  });

  it("food and medkits calm people down instead of healing", () => {
    let s = say(talkRun(), "south", "security", "talk to the guard", "the boss sent me");
    const before = s.talk!.suspicion.guard;
    const kits = s.player!.inventory.length;
    s = say(s, "here, have a medkit");
    expect(s.talk!.suspicion.guard).toBe(Math.max(0, before - 15));
    expect(s.player!.inventory.length).toBe(kits - 1);
    s = say(s, "bye", "eat a medkit");
    expect(s.player!.inventory.length).toBe(kits - 1); // nothing to calm down outside a conversation
  });

  it("every room's camera stands on an open tile of its own floor", () => {
    const s = talkRun();
    Object.values(SCENES).forEach((scene) => {
      const row = s.maps[scene.floor][Math.floor(scene.view.y)];
      expect(row?.[Math.floor(scene.view.x)], scene.id).not.toBe("#");
    });
  });

  it("'check' is only reading when there's something to read", () => {
    const s = say(talkRun(), "south", "maintenance crew, routine check");
    expect(s.log.some((l) => l.includes("you say that to SD-07"))).toBe(true);
  });

  it("every character knows most subjects, and has starter buttons that never give the answer away", () => {
    Object.values(NPCS).filter((n) => n.id !== "isw" && n.id !== "firewall").forEach((n) => { // she has her own chat; the cat doesn't talk
      expect(Object.keys(n.topics).length, n.id).toBeGreaterThanOrEqual(15);
      expect(n.starters?.length, n.id).toBeGreaterThanOrEqual(3);
      const answers = Object.values(n.challenges ?? {}).flatMap((c) => c.answers);
      n.starters!.forEach((st) => answers.forEach((a) => expect(` ${st.toLowerCase()} `.includes(` ${a} `), `${n.id}: "${st}" gives away "${a}"`).toBe(false)));
    });
  });

  it("Vex chats, and 'buy' in the middle of a chat opens the shop", () => {
    let s = say(talkRun(), "talk to vex", "who are you?");
    expect(s.talk!.npc).toBe("vex");
    expect(s.mode).toBe("TALK");
    s = say(s, "ok, I want to buy something");
    expect(s.mode).toBe("SHOP");
  });

  it("ISW-Chan's intercom notices what you did", () => {
    // win the guard over, talk the process down, get past the drone
    const t = say(winGuard(talkRun()), "back", "south", "talk to process", "your parent is gone", "you are a zombie", "0",
      "north", "talk to drone", "maintenance", "404", "go east");
    expect(t.talk!.scene).toBe("east");
    expect(t.log.some((l) => l.includes("exit(0)"))).toBe(true);
    expect(t.log.some((l) => l.includes("why were you so nice to the guard"))).toBe(true);
  });

  it("anything typed near one person is said to them", () => {
    const s = say(talkRun(), "south", "security", "nice coffee you've got there");
    expect(s.log.some((l) => l.includes("you say that to KOWALSKI"))).toBe(true);
  });
});

describe("going down a floor", () => {
  it("every way down draws full frames, and ends on the new floor's name", () => {
    for (const way of ["ladder", "lift", "stairs"] as const) {
      for (let t = 0; t <= DESCENT_MS; t += 150) {
        const f = descentFrame(way, t, 56, 14, 1, 2, "FLOOR 3 — The Cluster");
        expect(f, `${way} at ${t}`).toHaveLength(14);
        f.forEach((row) => expect([...row]).toHaveLength(56));
      }
      expect(descentFrame(way, DESCENT_MS - 1, 56, 14, 1, 2, "FLOOR 3 — The Cluster").join("")).toContain("FLOOR 3 — The Cluster");
    }
    expect(Object.keys(WAY_DOWN).map(Number)).toEqual([1, 2, 3, 4, 5]); // every floor below the first has a way down
  });
});

describe("raycaster", () => {
  it("renders a first-person view of the requested size", () => {
    const s = createInitialState();
    const view = raycast(s.maps[0], 4.5, 6.5, 0, 40, 12);
    expect(view).toHaveLength(12);
    view.forEach((row) => expect([...row]).toHaveLength(40));
    expect(view.join("")).toMatch(/[█▓▒░]/);
  });
});
