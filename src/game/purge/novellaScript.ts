/* Reads the texts of the endings. How those files work is explained at the top of novella.txt. */

import type { NovellaEffect, NovellaFacts, NovellaLine, NovellaScene, SceneId, Speaker } from "./novella";

const SCENE = /^== (.+) ==$/;
const CONDITION = /^if (.+):$/;
/* An effect can also be on a line of its own, without any text. */
const LINE = /^(?:\[(\w+)\] ?)?(?:(nurse|doctor|chan|isw|her): )?(.*)$/;

const CONDITIONS: Record<string, (facts: NovellaFacts) => boolean> = {
  "the boy is alive": ({ intern }) => intern === "alive",
  "the boy left his badge": ({ intern }) => intern === "badge",
  "the boy is gone": ({ intern }) => intern === "gone",
  "there was never a boy": ({ intern }) => intern === "never met",
  "there was a boy": ({ intern }) => intern !== "never met",
  "the dog is alive": ({ sparedNexus }) => sparedNexus,
  "the dog is dead": ({ sparedNexus }) => !sparedNexus,
  "it's the first day": ({ day }) => day === 1,
  "it's the second day": ({ day }) => day === 2,
  "it's the third day": ({ day }) => day === 3,
  "it's later than that": ({ day }) => day > 3,
};

export function readScript(script: string, facts: NovellaFacts): NovellaScene[] {
  const scenes: NovellaScene[] = [];
  let isShown = true;
  for (const written of script.split(/\r?\n/)) {
    const line = written.trim();
    if (line === "" || line.startsWith("#")) continue;

    const isIndented = written.startsWith(" ");
    if (!isIndented) isShown = true;

    const scene = line.match(SCENE);
    const condition = line.match(CONDITION);
    if (scene) scenes.push({ id: scene[1] as SceneId, lines: [] });
    else if (condition) isShown = isTrue(condition[1], facts);
    else if (isShown) scenes.at(-1)!.lines.push(readLine(line, facts));
  }
  return scenes;
}

function isTrue(condition: string, facts: NovellaFacts): boolean {
  const check = CONDITIONS[condition];
  if (!check) throw new Error(`novella: nobody knows if "${condition}"`);
  return check(facts);
}

function readLine(line: string, facts: NovellaFacts): NovellaLine {
  const [, effect, by, text] = line.match(LINE)!;
  return {
    text: text.replace(/\{broken\}/g, String(facts.broken)),
    by: by as Speaker | undefined,
    effect: effect as NovellaEffect | undefined,
  };
}
