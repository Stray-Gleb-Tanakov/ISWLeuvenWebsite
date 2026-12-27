/* The Intern. A small robot that somebody locked in a locker. It thinks the player is its supervisor:
   it follows them, copies what they do half a second later, and brings them things. It gives a bit of
   light. It can get hurt, and there is only one of it. */

import { paceBehind, placeBeside, turnedTowards, wantsToFollow, wayToPlayer } from "./companions";
import { CABLE, INTERN, PLAYER, WALK } from "./config";
import { damageRobot } from "./damage";
import {
  angleTo,
  applyGravity,
  countStepsTo,
  distanceBetween,
  followSteps,
  moveAtAngle,
} from "./geometry";
import { floorAt, isSolid, isVoid, surfaceAt } from "./level";
import { isPeaceful } from "./peace";
import { isFreeFalling, placeBesideFaller } from "./shaft";
import { wayAround } from "./solidThings";
import type { Game, GameEvent, Intern, Item, Panelki, Point, Robot } from "./types";
import { sendInternToLock } from "./vault";

export const INTERN_LINES = {
  hello: ["hi! are you my supervisor? i've been in there since monday."],
  idle: [
    "am i doing it right?",
    "i'm writing a report about you. it's mostly drawings.",
    "is this what a career is?",
    "do we get lunch?",
    "my badge doesn't open any doors. i tried all of them.",
    "i like your sword. it's a paper thing, right?",
    "somebody wrote a number on that wall. i memorised it. just in case.",
    "you're the best supervisor i've had. you're also the first.",
  ],
  fetched: ["i found this! is it yours?", "delivery!", "it was just lying there. can i have a break now?"],
  hurt: ["ow. is that covered?", "i'm okay! i'm okay.", "is it supposed to be that loud?"],
  kill: ["WOW.", "is that in the job description?", "can i do the next one?"],
  floor: ["another floor! that's like, five stairs.", "is this a promotion?"],
  snow: ["snow!! is this a field trip?"],
  backAgain: ["hi, supervisor! i walked home with you, and then i came back to work. nobody told me not to."],
  wayUp: [
    "are we going home? i live in the locker. is that far?",
    "i remember this one! i was scared here. i'm still scared here.",
    "up is harder than down. is that in the report?",
    "the ones on the floor are looking at me.",
  ],
  lift: ["i like lifts. they're like lockers, but they go places."],
  shaft: ["aaaaaaaaaaaaaaaaaaaaaaa"],
  road: [
    "i'm not allowed to cross the road by myself.",
    "there's no crossing! i'll wait here. i'm good at waiting.",
  ],
  panelki: ["are these lockers? they're so BIG. there's a light on in that one!"],
  stairs: [
    "can i press the bell? please? ...there's no bell.",
    "nobody's ever opened a door for me. except you. mine was a locker.",
    "i can smell soup. what's soup?",
  ],
  found: ["there you are! i took a wrong turn. and a vent."],
};
type InternLineId = keyof typeof INTERN_LINES;

export function createIntern(game: Game, position: Point): Intern {
  return {
    x: position.x,
    y: position.y,
    z: floorAt(game.level, position.x, position.y),
    speedZ: 0,
    angle: 0,
    health: INTERN.health,
    safeUntil: game.time + 2,
    lostFor: 0,
    speaksAt: game.time + INTERN.speaksEvery,
    isMoving: false,
    isDucking: false,
    swingTime: 0,
    fetching: null,
    isCarrying: null,
    copies: [],
  };
}

export function meetIntern(game: Game, position: Point) {
  game.intern = createIntern(game, position);
  game.hasMetIntern = true;
  speak(game, "hello");
}

export function speak(game: Game, id: InternLineId) {
  const { intern } = game;
  if (!intern) return;
  const lines = INTERN_LINES[id];
  const line = lines[Math.floor(game.random() * lines.length)];
  intern.speaksAt = game.time + INTERN.speaksEvery * (0.7 + game.random() * 0.8);
  game.events.push({ type: "internSpeaks", line });
}

/* newEvents is what the player did in this step. */
export function updateIntern(game: Game, newEvents: GameEvent[], seconds: number) {
  const { intern } = game;
  if (!intern) return;
  rememberMoves(game, intern, newEvents);
  copyMoves(game, intern, seconds);
  if (isFreeFalling(game)) {
    placeBesideFaller(game, intern, seconds);
    avoidNothing(game, intern);
    return;
  }
  intern.isDucking = game.player.crouching;
  if (sendInternToLock(game, intern, seconds)) {
    applyGravity(game.level, intern, INTERN.body, PLAYER.gravity, seconds);
    return;
  }
  if (intern.isCarrying) bringItem(game, intern, seconds);
  else if (intern.fetching) fetchItem(game, intern, seconds);
  else followPlayer(game, intern, seconds);

  applyGravity(game.level, intern, INTERN.body, PLAYER.gravity, seconds);
  avoidNothing(game, intern);
  if (!game.intern) return;
  lookForItems(game, intern);
  if (game.time > intern.speaksAt && !isPeaceful(game)) speak(game, "idle");
}

/* ---------- copying ---------- */

function rememberMoves(game: Game, intern: Intern, newEvents: GameEvent[]) {
  const at = game.time + INTERN.copyDelay;
  for (const { type } of newEvents) {
    if (type === "jump" || type === "swing") intern.copies.push({ type, at });
    if (type === "robotKilled" && game.random() < 0.06) speak(game, "kill");
  }
}

function copyMoves(game: Game, intern: Intern, seconds: number) {
  intern.swingTime = Math.max(0, intern.swingTime - seconds);
  const due = intern.copies.filter((copy) => copy.at <= game.time);
  intern.copies = intern.copies.filter((copy) => copy.at > game.time);
  for (const { type } of due) {
    if (type === "jump") intern.speedZ = WALK.jumpSpeed;
    else swing(game, intern);
  }
}

/* With a ruler. */
function swing(game: Game, intern: Intern) {
  intern.swingTime = 0.25;
  const target = game.robots.find((robot) => {
    return robot.health > 0 && distanceBetween(robot, intern) < INTERN.reach;
  });
  if (target) damageRobot(game, target, INTERN.damage, "intern", intern, 1);
}

/* ---------- walking ---------- */

function walkAlong(game: Game, intern: Intern, angle: number | null, seconds: number, speed = INTERN.speed) {
  intern.isMoving = angle !== null;
  if (angle === null) return;
  intern.angle = turnedTowards(intern.angle, angle, seconds);
  const x = intern.x + Math.cos(angle) * 0.4;
  const y = intern.y + Math.sin(angle) * 0.4;
  if (isVoid(game.level, x, y)) return;
  if (surfaceAt(game.level, x, y) === "road") {
    waitAtRoad(game, intern);
    return;
  }
  intern.walked = (intern.walked ?? 0) + speed * seconds;
  moveAtAngle(game.level, intern, angle, speed * seconds, INTERN.body);
}

/* It isn't allowed to cross on its own. */
function waitAtRoad(game: Game, intern: Intern) {
  intern.isMoving = false;
  if (game.time > intern.speaksAt - INTERN.speaksEvery * 0.4) speak(game, "road");
}

/* Whatever is after them has to go through the player first. */
function placeBehindPlayer({ robots, player, level }: Game): Point | null {
  const isScary = (robot: Robot) => robot.awareness === "hunting" && robot.health > 0;
  const near = robots.filter((robot) => isScary(robot) && distanceBetween(robot, player) < INTERN.hidesFrom);
  if (near.length === 0) return null;
  near.sort((first, second) => distanceBetween(first, player) - distanceBetween(second, player));
  const away = angleTo(near[0], player);
  const place = {
    x: player.x + Math.cos(away) * INTERN.hidesBehind,
    y: player.y + Math.sin(away) * INTERN.hidesBehind,
  };
  return isSolid(level, place.x, place.y) || isVoid(level, place.x, place.y) ? null : place;
}

function followPlayer(game: Game, intern: Intern, seconds: number) {
  const { player } = game;
  const hidingPlace = distanceBetween(intern, player) < INTERN.hidesFrom ? placeBehindPlayer(game) : null;
  if (hidingPlace) {
    const isThere = distanceBetween(intern, hidingPlace) < 0.25;
    walkAlong(game, intern, isThere ? null : angleTo(intern, hidingPlace), seconds);
    return;
  }
  const distance = distanceBetween(intern, player);
  if (!wantsToFollow(intern.isMoving, distance, INTERN.followDistance)) {
    intern.isMoving = false;
    intern.angle = turnedTowards(intern.angle, player.angle, seconds);
    intern.lostFor = 0;
    return;
  }
  const pace = paceBehind(game, distance, INTERN.followDistance, INTERN.speed);
  walkAlong(game, intern, wayToPlayer(game, intern), seconds, pace);
  intern.lostFor = distance > INTERN.lostDistance ? intern.lostFor + seconds : 0;
  if (intern.lostFor > INTERN.lostTime) catchUp(game, intern);
}

/* It knows the vents. */
function catchUp(game: Game, intern: Intern) {
  const place = placeBeside(game, game.lastSafePlace, INTERN.followDistance);
  Object.assign(intern, { ...place, speedZ: 0, lostFor: 0 });
  speak(game, "found");
}

/* ---------- bringing things ---------- */

const LIKES: Item["kind"][] = ["heal", "staples", "toner", "pings", "battery", "plate"];

function lookForItems(game: Game, intern: Intern) {
  const isBusy = intern.fetching !== null || intern.isCarrying !== null;
  const isFighting = game.robots.some((robot) => robot.awareness === "hunting");
  if (isBusy || isFighting || game.time < game.internFetchesAt) return;
  game.internFetchesAt = game.time + INTERN.fetchPause;
  const item = game.items.find((candidate) => {
    const distance = distanceBetween(candidate, game.player);
    return LIKES.includes(candidate.kind) && distance > 2 && distance < INTERN.fetchRange;
  });
  if (!item) return;
  const steps = countStepsTo(game.level, item);
  const canGetThere = followSteps(game.level, steps, intern, "closer") !== null;
  if (canGetThere) intern.fetching = { itemId: item.id, steps, until: game.time + 7 };
}

function fetchItem(game: Game, intern: Intern, seconds: number) {
  const { itemId, steps, until } = intern.fetching!;
  const item = game.items.find(({ id }) => id === itemId);
  if (!item || game.time > until) {
    intern.fetching = null;
    return;
  }
  if (distanceBetween(intern, item) < 0.5) {
    game.items = game.items.filter((other) => other !== item);
    intern.isCarrying = item.kind;
    intern.fetching = null;
    return;
  }
  const angle = followSteps(game.level, steps, intern, "closer") ?? angleTo(intern, item);
  walkAlong(game, intern, wayAround(game, intern, angle), seconds);
}

/* Puts it down at the player's feet, who picks it up by standing there. */
function bringItem(game: Game, intern: Intern, seconds: number) {
  followPlayer(game, intern, seconds);
  if (distanceBetween(intern, game.player) > INTERN.followDistance) return;
  const { x, y } = game.player;
  game.items.push({ id: game.nextId++, kind: intern.isCarrying!, x, y });
  intern.isCarrying = null;
  speak(game, "fetched");
}

/* ---------- getting hurt ---------- */

/* It doesn't look where it's going, and it doesn't duck for bullets. */
function avoidNothing(game: Game, intern: Intern) {
  if (intern.z < INTERN.deathHeight) {
    hurtIntern(game, INTERN.health);
    return;
  }
  const middle = intern.z + INTERN.body.height / 2;
  const shot = game.shots.find((candidate) => {
    const isAtHeight = Math.abs(candidate.z - middle) < 0.35;
    return !candidate.fromPlayer && isAtHeight && distanceBetween(candidate, intern) < 0.28;
  });
  if (shot) {
    shot.timeLeft = 0;
    hurtIntern(game, 1);
    return;
  }
  const isShocked = game.cables.some((cable) => {
    return cable.state === "live" && distanceBetween(cable, intern) < CABLE.radius * 0.7;
  });
  if (isShocked) hurtIntern(game, 1);
}

/* Whatever swings at the player also hits whoever stands next to them. An explosion is worse. */
export function hurtInternNear(game: Game, centre: Point, radius: number, amount = 1) {
  const { intern } = game;
  if (intern && distanceBetween(intern, centre) < radius) hurtIntern(game, amount);
}

function hurtIntern(game: Game, amount: number) {
  const intern = game.intern!;
  if (game.time < intern.safeUntil) return;
  intern.health -= amount;
  intern.safeUntil = game.time + INTERN.safeTime;
  if (intern.health > 0) {
    speak(game, "hurt");
    return;
  }
  game.intern = null;
  game.internDiedAt = { floor: game.floor, isElsewhere: game.special !== null };
  const isOnGround = !isVoid(game.level, intern.x, intern.y);
  if (isOnGround) game.props.push({ kind: "badge", x: intern.x, y: intern.y });
  game.events.push({ type: "internDies", x: intern.x, y: intern.y });
}

/* It takes the same lift, and gets a plaster. */
export function bringInternAlong(game: Game) {
  const { intern, player } = game;
  if (!intern) return;
  Object.assign(intern, {
    ...placeBeside(game, player, INTERN.followDistance),
    speedZ: 0,
    lostFor: 0,
    fetching: null,
    copies: [],
    health: Math.min(INTERN.health, intern.health + 2),
    safeUntil: game.time + 2,
  });
  if (isPeaceful(game)) return;
  if (game.wayUp) {
    speak(game, "wayUp");
    return;
  }
  const { special, panelki } = game;
  if (panelki) {
    welcomeToPanelki(game, panelki);
    return;
  }
  if (special === "snow" || special === "shaft" || special === "lift") speak(game, special);
  else if (game.random() < 0.5) speak(game, "floor");
}

/* Only when it's all new. The player goes in and out a lot. */
function welcomeToPanelki(game: Game, { stairwell, stairwells }: Panelki) {
  const hasBeenInside = stairwells.some((place) => place !== null);
  if (hasBeenInside) return;
  speak(game, stairwell === null ? "panelki" : "stairs");
}
