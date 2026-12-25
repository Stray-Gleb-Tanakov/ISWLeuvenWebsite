/* Optional twists for a run, picked on the class screen. */

import type { GameState } from "@/game/types";

export type RunModifier = "none" | "lightsOn" | "blackout" | "overtime" | "hunted";

interface ModifierInfo {
  name: string;
  description: string;
  creditMultiplier: number;
}

export const MODIFIERS: Record<RunModifier, ModifierInfo> = {
  none: {
    name: "Normal",
    description: "Dark floors. Find the fuses and the main switch.",
    creditMultiplier: 1,
  },
  lightsOn: {
    name: "Lights on",
    description: "Somebody paid the power bill. Every floor is lit.",
    creditMultiplier: 1,
  },
  blackout: {
    name: "Blackout",
    description: "No switches. Only your flashlight and spare batteries. Credits x1.5.",
    creditMultiplier: 1.5,
  },
  overtime: {
    name: "Overtime",
    description: "Twice as many enemies. Credits x2.",
    creditMultiplier: 2,
  },
  hunted: {
    name: "Hunted",
    description: "Every floor knows you're coming. Credits x1.5.",
    creditMultiplier: 1.5,
  },
};
export const MODIFIER_ORDER = Object.keys(MODIFIERS) as RunModifier[];

const modifierOf = (state: GameState): RunModifier => state.modifier ?? "none";

export const startsLit = (state: GameState) => modifierOf(state) === "lightsOn";
export const hasMainSwitch = (state: GameState) => modifierOf(state) !== "blackout";
export const hasDoubleEnemies = (state: GameState) => modifierOf(state) === "overtime";
export const isAlwaysHunted = (state: GameState) => modifierOf(state) === "hunted";

export function withModifierBonus(state: GameState, credits: number): number {
  return Math.floor(credits * MODIFIERS[modifierOf(state)].creditMultiplier);
}
