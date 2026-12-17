/* ====================================================
   A rare run she narrates (about 1 in 12): every line of
   the log comes out in her voice instead of the game's.
   It's done when the log is shown, so the game itself
   doesn't change, only how it's told.
   ==================================================== */

export const NARRATED_CHANCE = 1 / 12;

const SNARK = [" ...bravely.", " obviously.", " as one does.", " fascinating.", " wow.", " i'm so proud."];
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const RULES: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^Hit! (\d+) damage\.?$/, (m) => `you hit it. ${m[1]} damage. adequate.`],
  [/^CRITICAL HIT!? ?(.*)$/i, () => "a crit. don't let it go to your head."],
  [/^🎲 Roll: .*$/, () => "you rolled some dice. numbers happened."],
  [/^(.+) misses!$/, (m) => `${m[1].toLowerCase()} missed. tragic. for it.`],
  [/^(.+) hits (?:you )?for (\d+) damage\.?$/, (m) => `${m[1].toLowerCase()} hit you for ${m[2]}. ouch. i felt that. i didn't.`],
  [/^Picked up: (.+)$/, (m) => `you picked up ${m[1].toLowerCase()}. it was on the floor. like you, earlier.`],
  [/^Equipped: (.+)$/, (m) => `you put on ${m[1].toLowerCase()}. fashion.`],
  [/^Door is locked.*$/, () => "locked. like my heart. find a keycard."],
  [/^═══ COMBAT ═══$/, () => "═══ oh no. a fight ═══"],
  [/^═══ AMBUSH! ═══$/, () => "═══ it saw you first. embarrassing ═══"],
  [/^(.+) destroyed! \+(\d+) XP$/, (m) => `${m[1].toLowerCase()} is dead. ${m[2]} xp for you. proud of you. a little.`],
  [/^>>> Descending to (.+) <<<$/, (m) => `>>> down you go: ${m[1].toLowerCase()} <<<`],
  [/^Used (.+)\. HP: (.+)$/, (m) => `you used ${m[1].toLowerCase()}. hp: ${m[2]}. don't waste them.`],
  [/^You escaped!$/, () => "you ran. i saw that."],
  [/^Failed to flee!$/, () => "you tried to run. you didn't."],
];

export function narrate(line: string): string {
  if (!line.trim() || line.startsWith("[ISW-Chan]") || line.startsWith("[xX_")) return line;
  for (const [re, say] of RULES) {
    const m = line.match(re);
    if (m) return say(m);
  }
  const h = hash(line);
  return line.toLowerCase() + (h % 4 === 0 ? SNARK[h % SNARK.length] : "");
}
