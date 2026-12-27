/* ISW-Chan likes to bargain. When the player opens a terminal she sometimes makes an offer. She can be
   lying, and there is a way to tell: she always smiles when she does. A lie ends in ":)". */

import { startHunting, stopHunting } from "./awareness";
import { DEAL } from "./config";
import { damagePlayer } from "./damage";
import { distanceBetween } from "./geometry";
import { isDoorShut, moveMetalDoor } from "./metalDoors";
import type { ChanMood, Deal, DealKind, Game, Terminal } from "./types";

interface Offer {
  text: string;
  /* What the player gives. The same whether she lies or not. */
  pay: (game: Game) => void;
  honest: (game: Game) => string;
  lie: (game: Game) => string;
}

const OFFERS: Record<DealKind, Offer> = {
  doors: {
    text: "i'll open every metal door on this floor. it costs you 25 health",
    pay: (game) => takeHealth(game, 25),
    honest: (game) => {
      for (const door of game.level.metalDoors) moveMetalDoor(game, door, true);
      return "there. all of them. see, i can be nice.";
    },
    lie: (game) => {
      for (const door of game.level.metalDoors) {
        if (!isDoorShut(door)) moveMetalDoor(game, door, false);
      }
      return "oh. those were the CLOSE buttons. oops.";
    },
  },
  fuse: {
    text: "i know where the next fuse is. i'll draw it on your map. give me your battery",
    pay: (game) => {
      game.player.battery = 0;
    },
    honest: (game) => {
      markFuseOnMap(game);
      return "it's on your map. hold tab. now walk. in the dark. good luck.";
    },
    lie: () => "it's in this building. there. that's all i know. thanks for the battery.",
  },
  forget: {
    text: "i'll make every robot here forget about you. it costs you all of your style",
    pay: (game) => {
    },
    honest: (game) => {
      const hunters = game.robots.filter((robot) => robot.awareness === "hunting");
      for (const robot of hunters) stopHunting(game, robot);
      return "who? never heard of you. neither have they.";
    },
    lie: (game) => {
      const nearby = game.robots.filter((robot) => {
        return robot.kind !== "night" && distanceBetween(robot, game.player) < DEAL.lieRange;
      });
      for (const robot of nearby) startHunting(game, robot);
      return "i told them everything. your name. your shoe size.";
    },
  },
  heal: {
    text: "i'll patch you up completely. but all the lights stay off for a while",
    pay: (game) => {
      game.lightsAreOn = false;
      game.lightsUntil = game.time + DEAL.darkness;
    },
    honest: (game) => {
      game.player.health = Math.max(game.player.health, game.player.maxHealth);
      return "good as new. mostly. don't read into it.";
    },
    lie: (game) => {
      game.player.health += 1;
      return "there. one health. ONE. you're welcome.";
    },
  },
};

const LIE_CHANCE: Record<ChanMood, number> = { cold: 0.65, curious: 0.4, attached: 0.15 };

/* She only interrupts once per terminal. */
export function maybeOfferDeal(game: Game, terminal: Terminal) {
  game.deal = null;
  if (terminal.hasOffered || game.random() > DEAL.chance) return;
  terminal.hasOffered = true;
  const kinds = (Object.keys(OFFERS) as DealKind[]).filter((kind) => isUseful(game, kind));
  const kind = kinds[Math.floor(game.random() * kinds.length)];
  if (!kind) return;
  game.deal = { kind, isLie: game.random() < LIE_CHANCE[game.chanMood] };
}

function isUseful(game: Game, kind: DealKind): boolean {
  switch (kind) {
    case "doors":
      return game.level.metalDoors.some(isDoorShut);
    case "fuse":
      return game.items.some((item) => item.kind === "fuse");
    case "forget":
      /* It has to cost something. */
      return game.robots.length > 0;
    case "heal":
      return game.player.health < game.player.maxHealth - 20;
  }
}

/* How she says it. The smile is the only difference. */
export function dealText({ kind, isLie }: Deal): string {
  return `[ISW-Chan] ${OFFERS[kind].text}${isLie ? " :)" : "."} type: deal`;
}

export function acceptDeal(game: Game): string {
  const deal = game.deal!;
  game.deal = null;
  const offer = OFFERS[deal.kind];
  offer.pay(game);
  return `[ISW-Chan] ${deal.isLie ? offer.lie(game) : offer.honest(game)}`;
}

/* Never enough to kill. */
function takeHealth(game: Game, amount: number) {
  const { player } = game;
  const plate = player.plate;
  player.plate = 0;
  damagePlayer(game, Math.min(amount, player.health - 1), player, "a bad deal");
  player.plate = plate;
}

const MARKED_RADIUS = 2;

function markFuseOnMap(game: Game) {
  const fuse = game.items.find((item) => item.kind === "fuse");
  if (!fuse) return;
  const centreX = Math.floor(fuse.x);
  const centreY = Math.floor(fuse.y);
  for (let y = centreY - MARKED_RADIUS; y <= centreY + MARKED_RADIUS; y++) {
    for (let x = centreX - MARKED_RADIUS; x <= centreX + MARKED_RADIUS; x++) {
      game.seenTiles.add(y * 1000 + x);
    }
  }
}
