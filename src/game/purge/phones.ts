/* Old office phones. Now and then one of them rings, and every robot nearby goes to have a look. So
   letting it ring is a good distraction. Picking it up is a gamble: it can be anybody. */

import { MISSING_ROBOT_NAME, PHONE, ROBOTS } from "./config";
import { angleDifference, angleTo, distanceBetween } from "./geometry";
import { closedDoors, doorCentre, moveMetalDoor } from "./metalDoors";
import { dropItem } from "./spawn";
import { pickUpInLift } from "./stuckLift";
import type { Game, Phone, Robot } from "./types";
import { sendWave } from "./waves";
import { isJonasCalling, JONAS_LAST_CALL } from "./wayUp";

export function updatePhones(game: Game, seconds: number) {
  for (const phone of game.phones) {
    if (phone.ringsFor > 0) ring(game, phone, seconds);
  }
  if (game.time < game.nextCallAt) return;
  game.nextCallAt = game.time + PHONE.pause + game.random() * PHONE.extraPause;
  const inEarshot = game.phones.filter((phone) => {
    return !phone.isDead && distanceBetween(phone, game.player) < PHONE.range;
  });
  const phone = inEarshot[Math.floor(game.random() * inEarshot.length)];
  if (phone) phone.ringsFor = PHONE.ringTime;
}

function ring(game: Game, phone: Phone, seconds: number) {
  const ringsBefore = Math.ceil(phone.ringsFor / PHONE.ringPause);
  phone.ringsFor -= seconds;
  const isNextRing = Math.ceil(phone.ringsFor / PHONE.ringPause) !== ringsBefore;
  if (!isNextRing) return;
  game.events.push({ type: "phoneRings", x: phone.x, y: phone.y });
  for (const robot of game.robots) {
    if (canBeLured(robot) && distanceBetween(robot, phone) < PHONE.lureRange) lure(robot, phone);
  }
}

/* Robots that can see the player have better things to do. */
function canBeLured(robot: Robot): boolean {
  const isBusy = robot.awareness === "hunting" && robot.lostFor < 0.8;
  return !isBusy && ROBOTS[robot.kind].speed > 0 && !["night", "echo", "nexus"].includes(robot.kind);
}

function lure(robot: Robot, phone: Phone) {
  robot.awareness = "patrol";
  robot.patrolGoal = { x: phone.x, y: phone.y };
  robot.restTime = 0;
}

export function phoneInReach(game: Game): Phone | null {
  const { player } = game;
  const phone = game.phones.find((candidate) => {
    const angle = angleDifference(angleTo(player, candidate), player.angle);
    const isClose = distanceBetween(player, candidate) < PHONE.reach;
    return candidate.ringsFor > 0 && isClose && angle < 0.9;
  });
  return phone ?? null;
}

/* ---------- who is calling ---------- */

type Caller = (game: Game, phone: Phone) => string;

/* The same tell as on the terminals: when she lies, she smiles. */
const helpfulChan: Caller = (game, phone) => {
  const [door] = closedDoors(game.level).sort((first, second) => {
    return distanceBetween(doorCentre(first), phone) - distanceBetween(doorCentre(second), phone);
  });
  if (door) {
    moveMetalDoor(game, door, true);
    return `it's me. door ${door.number} is open now. don't say i never call.`;
  }
  game.robotsKnownUntil = game.time + PHONE.knownFor;
  return "it's me. i put all of them on your map for a bit. hold tab. don't get used to it.";
};

const lyingChan: Caller = (game) => {
  sendWave(game, PHONE.trapSize);
  return "it's me. stay right there, okay? nothing's coming. just keep standing there :)";
};

/* He is still on shift. */
const jonas: Caller = (game, phone) => {
  dropItem(game, "battery", beside(game, phone));
  return (
    "hello? is this IT? it's jonas. from the lab. it's really cold in here. " +
    "...there's a battery taped under this phone. could you tell somebody i'm still on shift?"
  );
};

const yourself: Caller = (game) => {
  const { yesterday } = game;
  game.robotsKnownUntil = game.time + PHONE.knownFor;
  const killer = yesterday?.killer ?? MISSING_ROBOT_NAME;
  const floor = (yesterday?.floor ?? game.floor) + 1;
  return (
    `it's you. from last time. ${killer} got me on floor ${floor}. ` +
    "i remember where they all were. look at your map. quick."
  );
};

const breathing: Caller = (game) => {
  game.nextAmbushAt = game.time;
  return "...  ...  somebody is breathing. it takes you a moment to hear that it's not on the phone.";
};

const wrongNumber: Caller = (game, phone) => {
  dropItem(game, "heal", beside(game, phone));
  return (
    "hi, one large with extra cheese, and- ...this isn't the pizza place, is it. " +
    "you sound awful. there's a first aid box behind the phone. there always is."
  );
};

/* On the way back up he hears somebody on the stairs. */
const jonasAgain: Caller = () => JONAS_LAST_CALL;

/* The last player lived there. */
const kitchen: Caller = (game) => {
  game.hasCalledKitchen = true;
  return "nobody. it's ringing on the other end too. somewhere a phone rings in a kitchen, and nobody picks up.";
};

function pickCaller(game: Game): Caller {
  if (isJonasCalling(game)) return jonasAgain;
  if (game.isNewHere && !game.hasCalledKitchen) return kitchen;
  const callers: Caller[] = [helpfulChan, helpfulChan, jonas, breathing, wrongNumber];
  if (game.yesterday) callers.push(yourself, yourself);
  callers.push(...Array<Caller>(game.chanMood === "attached" ? 1 : 2).fill(lyingChan));
  return callers[Math.floor(game.random() * callers.length)];
}

/* Every phone works once. */
export function answerPhone(game: Game, phone: Phone) {
  phone.ringsFor = 0;
  phone.isDead = true;
  if (game.stuckLift) {
    pickUpInLift(game);
    return;
  }
  const line = pickCaller(game)(game, phone);
  game.events.push({ type: "phoneAnswered", line });
}

function beside(game: Game, phone: Phone) {
  const { player } = game;
  return { x: (phone.x + player.x) / 2, y: (phone.y + player.y) / 2 };
}
