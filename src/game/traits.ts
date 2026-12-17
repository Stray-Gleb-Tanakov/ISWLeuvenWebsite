/* ====================================================
   Not every fight should feel the same. About half the
   ordinary enemies get a trait, and you can see what
   they're about to do next (their intent):
   - armored:  the first two hits only do half
   - berserk:  under half HP it hits much harder
   - medic:    every third turn it heals instead of attacking
   - shielded: every third turn it raises a shield that eats your next hit
   - quick:    every third turn it attacks twice
   - volatile: it explodes when it dies, and you're standing right there
   Anything with a trait sometimes winds up a heavy attack (brace!).
   And sometimes it isn't one enemy but a swarm: a pool of
   small ones, every hit knocks some out, fewer left means
   weaker attacks, and specials (which hit wide) do more.
   ==================================================== */

import type { Enemy, Trait, Intent } from "@/game/types";

export const TRAIT_CHANCE = 0.5;
export const SWARM_CHANCE = 0.15;
const TRAITS: Trait[] = ["armored", "berserk", "medic", "shielded", "quick", "volatile"];

export const TRAIT_LABEL: Record<Trait, string> = {
  armored: "⛨ armored", berserk: "‼ berserk", medic: "✚ medic", shielded: "◈ shielded", quick: "» quick", volatile: "✹ volatile",
};
export const INTENT_LABEL: Record<Intent, string> = {
  attack: "⚔ attack", heavy: "⚠ heavy attack (brace!)", heal: "✚ heal itself", shield: "◈ raise a shield", double: "⚔⚔ attack twice",
};

/* Give an ordinary enemy a trait (or turn it into a swarm). Bosses, leeches and her possessed ones stay as they are. */
export function flavourEnemy(e: Enemy, rng: () => number = Math.random): Enemy {
  if (e.isBoss || e.behavior === "leech" || e.fragment) return e;
  const r = rng();
  if (r < SWARM_CHANCE) {
    const count = 4 + Math.floor(rng() * 3);
    const unitHp = Math.max(6, Math.round(e.stats.maxHp * 0.3));
    return {
      ...e, name: `${e.name} swarm`, swarm: { count, unitHp }, xpReward: Math.round(e.xpReward * 1.5),
      stats: { ...e.stats, maxHp: count * unitHp, hp: count * unitHp, atk: Math.round(e.stats.atk * 1.2) }, intent: "attack", turns: 0,
    };
  }
  if (r < SWARM_CHANCE + TRAIT_CHANCE) {
    const trait = TRAITS[Math.floor(rng() * TRAITS.length)];
    return { ...e, trait, intent: "attack", turns: 0, armorHits: trait === "armored" ? 2 : undefined };
  }
  return e;
}

export const swarmLeft = (e: Enemy) => (e.swarm ? Math.max(0, Math.ceil(e.stats.hp / e.swarm.unitHp)) : 1);

/* What it does on its next turn (turns counts the ones it already took) */
export function nextIntent(e: Enemy, rng: () => number = Math.random): Intent {
  const t = (e.turns ?? 0) % 3;
  if (e.trait === "medic" && t === 2 && e.stats.hp < e.stats.maxHp) return "heal";
  if (e.trait === "shielded" && t === 2) return "shield";
  if (e.trait === "quick" && t === 2) return "double";
  if ((e.trait || e.swarm) && rng() < 0.2) return "heavy";
  return "attack";
}

/* How hard this attack lands, on top of the normal roll */
export function attackScale(e: Enemy): number {
  let k = 1;
  if (e.trait === "berserk" && e.stats.hp < e.stats.maxHp / 2) k *= 1.5;
  if (e.swarm) k *= 0.4 + 0.6 * (swarmLeft(e) / e.swarm.count);
  if (e.heavy) k *= 1.4;
  return k;
}
