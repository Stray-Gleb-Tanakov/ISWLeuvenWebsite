/* Which 3D model belongs to everything that stands in a level right now, which way it looks, and which lamps are on.
   What the robots are doing is in robotModels.ts. */

import { isInTheWay } from "./elbowRoom";
import { CAMERA, PHONE, ROBOTS } from "./config";
import { angleTo, normalizeAngle, wallBeside } from "./geometry";
import { isBlowing } from "./hazards";
import { isInHouse, isOutside } from "./indoors";
import { COPIER } from "./canteenConfig";
import { kneelingLunchModel, placeArm } from "./canteenModels";
import { howFarTurned } from "./copies";
import { floorAt, isSolid, type SideFan } from "./level";
import type { Model } from "./model";
import * as canteen from "./modelsCanteen";
import { offDutyNow } from "./nightShiftModel";
import * as house from "./modelsHouse";
import { PIECE_THICKNESS } from "./iceConfig";
import { iceWall, valve } from "./modelsIce";
import { cabinFrame, rider } from "./modelsStoreys";
import { howFarItLooks } from "./paternoster";
import * as office from "./modelsOffice";
import * as outside from "./modelsOutside";
import * as street from "./modelsStreet";
import { suitLocker } from "./modelsSuit";
import * as wall from "./modelsWall";
import * as use from "./modelsUse";
import { hasNobodyLeft } from "./morning";
import { placeHerRoom } from "./herRoomModels";
import { placeInBus } from "./busModels";
import { minutesLeft } from "./busTimes";
import { ROBOT_COLORS } from "./robotLooks";
import {
  internModel,
  isHidden,
  isInternHurt,
  robotModel,
  technicianFace,
} from "./robotModels";
import { fallenModel, waitingModel } from "./dayShiftLook";
import { isLampLit } from "./snowPlaces";
import { snowmanPointsAt } from "./snowman";
import { isArena } from "./spawn";
import { drivingAngle } from "./streetView";
import { hasHingeOnRight, stateOfSuitLocker } from "./suit";
import { isRoomLit } from "./torch";
import { isSteaming, pressureOf } from "./valves";
import type { Call, Car, Debris, Game, Item, ItemKind, Phone, Point, Prop, RobotKind, SecurityCamera } from "./types";
import { hashTile } from "./walls";
import { hasPower as isPowered } from "./wings";
import * as lab from "./modelsLab";
import { POSTERS } from "./clubConfig";
import { serverOf } from "./clubThings";
import { printProgress } from "./printer3d";
import * as club from "./modelsClub";
import { HELPDESK } from "./helpdeskConfig";
import { cordOf, wreckOfCaller } from "./helpdeskModels";
import * as desk from "./modelsHelpdesk";
import { witheredRoot } from "./rootModel";
import { dogModel } from "./houndModel";
import { BUS, STUCK_LIFT } from "./specialConfig";

export interface PlacedModel extends Point {
  /* Only called for things that could be in the picture. */
  model: () => Model;
  /* How far it sticks out from its middle, in tiles, if that's further than most things. */
  reach?: number;
  /* The height of its foot in the level, and the way its front looks. */
  bottom: number;
  angle: number;
  /* In a stairwell everything is bigger. This says that it already has its real size. */
  hasOwnSize?: boolean;
  /* It is at least this bright, even in the dark. */
  minLight?: number;
  /* The fog never hides more of it than this. */
  mostFog?: number;
  /* From further away it isn't drawn. */
  seenWithin?: number;
  /* It has just been hit. */
  isFlashing?: boolean;
  /* Its lamps stay on when the power is off. */
  hasBattery?: boolean;
  /* It stands around, and nobody can walk through it. */
  isFurniture?: boolean;
}

/* ---------- models that never change are only made once ---------- */

const made = new Map<string, Model>();

function once(name: string, make: () => Model): Model {
  let model = made.get(name);
  if (!model) {
    model = make();
    made.set(name, model);
  }
  return model;
}

/* Enough to make sure that two heaps next to each other don't look the same. */
const VARIANTS = 6;
const variantOf = ({ x, y }: Point) => hashTile(Math.floor(x * 10), Math.floor(y * 10)) % VARIANTS;

/* ---------- which way it looks ---------- */

/* These can lie any way they want. */
const THROWN_AROUND: Prop["kind"][] = [
  "mug",
  "tea",
  "chair",
  "fallenChair",
  "fallenDesk",
  "rubble",
  "can",
  "badge",
  "bucket",
  "hangingCables",
  "hangingLamp",
  "birch",
  "sled",
  "key",
  "plug",
  "microscope",
  "glassware",
  "stool",
];

const anyAngle = ({ x, y }: Point) => (hashTile(Math.floor(x * 7), Math.floor(y * 7)) % 628) / 100;

/* Away from the wall behind it, or null in the middle of a room. */
function awayFromWall({ level }: Game, point: Point): number | null {
  const wall = wallBeside(level, point);
  return wall ? Math.atan2(-wall.y, -wall.x) : null;
}

/* Things in the middle of a room look at where the player came from. */
function angleOf(game: Game, thing: Point): number {
  const toEntrance = angleTo(thing, game.entrance);
  return awayFromWall(game, thing) ?? Math.round(toEntrance / (Math.PI / 2)) * (Math.PI / 2);
}

function angleOfProp(game: Game, prop: Prop): number {
  if (prop.turns) return game.time * 0.7 + anyAngle(prop);
  if (prop.angle !== undefined) return prop.angle;
  return THROWN_AROUND.includes(prop.kind) ? anyAngle(prop) : angleOf(game, prop);
}

/* The lift is in the corner of a room. */
function angleOfExit({ level, exit }: Game): number {
  let x = 0;
  let y = 0;
  for (const [offsetX, offsetY] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    if (!isSolid(level, exit.x + offsetX, exit.y + offsetY)) continue;
    x -= offsetX;
    y -= offsetY;
  }
  return Math.atan2(y, x);
}

/* ---------- which model ---------- */

/* These are bigger than a tile. */
const BIG_PROPS: Partial<Record<Prop["kind"], number>> = {
  mast: 6,
  birch: 4,
  pole: 3,
  busStop: 3,
  serverStack: 2,
  roots: 2.6,
  helpDesk: 4,
  bench: 1.4,
};

/* Nobody sees these from further away, and there are a lot of them. */
const SMALL_PROPS: Partial<Record<Prop["kind"], number>> = {
  vines: 8,
  roots: 10,
  microscope: 7,
  glassware: 7,
  stool: 9,
  growBench: 13,
  poster: 11,
  arrowSign: 10,
  serverLabel: 10,
};

/* The lamp of a copier shines on whoever comes out of it, and seedlings have one of their own. */
function lightOfProp({ kind, printingFor, isEmpty }: Prop): number | undefined {
  if (kind === "growBench" && !isEmpty) return 0.55;
  return printingFor === undefined ? undefined : 0.34;
}

/* Whoever it prints next can already be seen. */
function modelOfCopier({ time }: Game, { printingFor, look = 0, isEmpty }: Prop): Model {
  const progress = printingFor === undefined ? null : Math.min(1, printingFor / COPIER.printTime);
  return canteen.copier({ isPluggedIn: !isEmpty, progress, look, time });
}

/* It takes a moment to come down. */
function leverModel({ wiring, time }: Game): Model {
  if (!wiring || wiring.wing === null) return once("lever", () => wall.lever(0.5, null));
  const { wing, thrownAt } = wiring;
  const share = Math.min(1, (time - thrownAt) / 0.25);
  return wall.lever(wing === "A" ? 1 - share : share, wing);
}

function modelOfProp(game: Game, prop: Prop): Model {
  const { time, snow } = game;
  const variant = variantOf(prop);
  const hasPower = snow === null || snow.poweredAt !== null;
  const fixed = (make: () => Model, version: string | number | boolean = "") => once(`${prop.kind}${version}`, make);
  switch (prop.kind) {
    case "laptop":
      return fixed(() => office.laptop(false));
    case "deadLaptop":
      return fixed(() => office.laptop(true));
    case "cake":
      return fixed(() => office.cake(false));
    case "oldCake":
      return fixed(() => office.cake(true));
    case "flowers":
      return fixed(office.flowers);
    case "mug":
      return fixed(office.mug);
    case "tea":
      return fixed(office.tea);
    case "clock":
      return once(`clock${prop.text}`, () => office.clock(prop.text ?? "00:00"));
    case "chair":
      return fixed(office.chair);
    case "fallenChair":
      return fixed(office.fallenChair);
    case "fallenDesk":
      return fixed(() => office.fallenDesk(variant), variant);
    case "filingCabinet":
      return fixed(() => office.filingCabinet(variant), variant);
    case "whiteboard":
      return fixed(office.whiteboard);
    case "ballotBox":
      return fixed(office.ballotBox);
    case "plug":
      return fixed(office.plug);
    case "badge":
      return fixed(office.badge);
    case "can":
      return fixed(office.can);
    case "rubble":
      return fixed(() => office.rubble(variant), variant);
    case "punchClock": {
      const done = game.timeCards.filter(({ isClockedOut }) => isClockedOut).length + (game.hasClockedOutSelf ? 1 : 0);
      const waiting = game.timeCards.length - game.timeCards.filter(({ isClockedOut }) => isClockedOut).length;
      return fixed(() => wall.punchClock(waiting, done), `${waiting} ${done}`);
    }
    case "lever":
      return leverModel(game);
    case "fuseBox": {
      const { wing = "A", isEmpty = false } = prop;
      const isOpen = prop.turns || isEmpty || isPowered(game, prop);
      return isOpen ? wall.fuseBox(true, isEmpty, wing, time) : fixed(() => wall.fuseBox(false, false, wing, 0), wing);
    }
    case "riser":
      return fixed(wall.riser);
    case "colleague":
      return waitingModel(prop.look ?? 0, time);
    case "copier":
      return modelOfCopier(game, prop);
    case "valve":
      return valve(pressureOf(game, prop), isSteaming(game, prop), time);
    case "rider": {
      const looks = howFarItLooks(game);
      const isDone = prop.isEmpty === true;
      const follows = normalizeAngle(angleTo(prop, game.player) - Math.PI / 2);
      return rider({ looks: isDone ? 0 : looks, follows, offers: isDone ? 0.4 : looks, hasFuse: !isDone, time });
    }
    case "helpDesk":
      return desk.helpDesk(game.helpdesk?.serving ?? HELPDESK.firstNumber);
    case "helpdeskShelf":
      return fixed(desk.helpdeskShelf);
    case "ticketMachine":
      return desk.ticketMachine(game.helpdesk?.hasTicket !== true);
    case "nextButton":
      return desk.nextButton(time < (game.helpdesk?.pressedAt ?? -Infinity) + 0.4);
    case "bench":
      return fixed(() => desk.bench(prop.look ?? 0), `${prop.look}`);
    case "wallPhone":
      return desk.wallPhone(game.robots.some(({ id }) => id === prop.look));
    case "breaker":
      return wall.lever(1 - leverDown(prop, time), null, (prop.look ?? 0) + 1);
    case "poster":
      return fixed(() => club.poster(POSTERS[(prop.look ?? 0) % POSTERS.length], variant), `${prop.look}${variant}`);
    case "arrowSign": {
      const way = (prop.text ?? "right") as club.ArrowWay;
      return fixed(() => club.arrowSign(way, variant), `${way}${variant}`);
    }
    case "serverLabel": {
      const isAnswering = prop.openedAt !== undefined && time - prop.openedAt < 2.5;
      return club.serverLabel(serverOf(prop).host, time, isAnswering);
    }
    case "printer3d":
      return club.printer(prop.isEmpty ? null : printProgress(game, prop), time);
    case "growBench":
      return fixed(() => lab.growBench(variant, prop.isEmpty === true), `${variant}${prop.isEmpty}`);
    case "vines":
      return fixed(() => lab.vines(variant), variant);
    case "roots":
      return fixed(() => lab.roots(variant), variant);
    case "microscope":
      return fixed(lab.microscope);
    case "glassware":
      return fixed(() => lab.glassware(variant), variant);
    case "stool":
      return fixed(() => lab.stool(variant), variant);
    case "serverStack":
      return fixed(canteen.stackCables);
    case "floorCable":
      return once(`floorCable${prop.bend}`, () => canteen.floorCable(prop.bend ?? "straight"));
    case "suitLocker": {
      const state = prop.turns ? "full" : stateOfSuitLocker(game);
      const isMirrored = hasHingeOnRight(game, prop);
      return fixed(() => suitLocker(state, isMirrored), `${state}${isMirrored}`);
    }
    case "bucket":
      return fixed(office.bucket);
    case "hangingCables":
      return office.hangingCables(variant, time);
    case "hangingLamp":
      return office.hangingLamp(time + variant);
    case "icicles":
      return fixed(() => office.icicles(variant), variant);
    case "heater":
      return fixed(outside.heater);
    case "pole": {
      const isOn = isLampLit(game, prop);
      return fixed(() => outside.lampPost(isOn), isOn);
    }
    case "mast": {
      const isOn = time % 2 <= 1;
      return fixed(() => outside.mast(isOn), isOn);
    }
    case "generator":
      return outside.generator(hasPower, time);
    case "busStop":
      return fixed(() => street.busStop(minutesLeft(game.busDueAt)), minutesLeft(game.busDueAt));
    case "homeDoor":
      return fixed(street.frontDoor);
    case "doorbell": {
      const isDark = hasNobodyLeft(game);
      return fixed(() => street.doorbell(isDark), isDark);
    }
    case "keypad": {
      const isOpen = game.vault?.state === "open";
      return fixed(() => house.keypad(isOpen), isOpen);
    }
    case "swordStone": {
      const hasSword = game.vault?.hasSword !== false;
      return fixed(() => house.swordInRack(hasSword), hasSword);
    }
    case "radiator":
      return fixed(house.radiator);
    case "stove":
      return house.pot(!isRoomLit(game, prop), time);
    case "kitchenTable":
      return fixed(house.kitchenTable);
    case "key":
      return fixed(house.key);
    case "swing":
      return outside.swings(time);
    case "birch":
      return fixed(() => outside.birch(variant), variant);
    case "sled":
      return fixed(outside.sled);
    case "shelf":
      return fixed(() => house.shelf(variant), variant);
    case "boxes":
      return fixed(() => house.boxes(variant), variant);
    case "bicycle":
      return fixed(house.bicycle);
    case "laundry":
      return house.laundry(time);
    case "train":
      return house.modelRailway(time);
    case "cinema":
      return house.cinema(time);
    case "piano":
      return fixed(house.piano);
    case "cats":
      return house.cats(time);
    case "suitcase":
      return fixed(house.suitcase);
    case "nightShift":
      return offDutyNow(game, prop);
  }
}

function modelOfItem(kind: ItemKind, time: number): Model {
  switch (kind) {
    case "heal":
      return once("medkit", use.medkit);
    case "staples":
      return once("staples", use.staples);
    case "toner":
      return once("toner", use.toner);
    case "pings":
      return use.router(time);
    case "plate":
      return once("vest", use.vest);
    case "battery":
      return once("battery", use.battery);
    case "fuse":
      return use.fuse(time);
  }
}

/* ---------- everything in the level ---------- */

export function modelsIn(game: Game): PlacedModel[] {
  const onFloor = ({ x, y }: Point) => ({ x, y, bottom: floorAt(game.level, x, y) });
  const models: PlacedModel[] = [];
  const exit = placeExit(game);
  if (exit) models.push({ ...exit, isFurniture: true });
  for (const camera of game.cameras) models.push(placeCamera(camera));
  for (const locker of game.lockers) {
    /* The player is in this one. */
    if (game.hiding?.locker === locker) continue;
    const model = () => once(`locker${locker.open}`, () => use.locker(locker.open));
    models.push({ ...onFloor(locker), model, angle: angleOf(game, locker), isFurniture: true });
  }
  for (const terminal of game.terminals) {
    const model = () => use.terminal(terminal.usesLeft > 0, game.time);
    models.push({ ...onFloor(terminal), model, angle: angleOf(game, terminal), isFurniture: true });
  }
  for (const phone of game.phones) {
    const model = () => modelOfPhone(phone);
    models.push({ ...onFloor(phone), model, angle: angleOf(game, phone), isFurniture: true });
  }
  for (const prop of game.props) {
    /* Radiators in a house are part of the wall, see wallFurniture.ts. */
    const isInWall = isInHouse(game) && prop.kind === "radiator";
    if (isInWall) continue;
    if (prop.kind === "nightShift") {
      /* It always looks at whoever is coming. */
      models.push({ ...onFloor(prop), model: () => offDutyNow(game, prop), angle: angleTo(prop, game.player) });
      continue;
    }
    const bottom = floorAt(game.level, prop.x, prop.y) + (prop.above ?? 0);
    const model = () => modelOfProp(game, prop);
    const minLight = lightOfProp(prop);
    const seenWithin = SMALL_PROPS[prop.kind];
    const angle = angleOfProp(game, prop);
    const reach = BIG_PROPS[prop.kind];
    const isFurniture = isInTheWay(prop);
    models.push({ x: prop.x, y: prop.y, bottom, model, angle, reach, minLight, seenWithin, isFurniture });
  }
  for (const debris of game.shaft?.debris ?? []) models.push(placeDebris(debris, game.time));
  for (const fan of game.fans) {
    if (fan.kind === "side") models.push(placeVentilator(game, fan));
  }
  if (game.ride) {
    const { x, y, z } = game.player;
    models.push({ x, y, bottom: z, model: () => once("cabinFrame", cabinFrame), angle: Math.PI / 2, reach: 1.9 });
  }
  models.push(...placeRobots(game));
  for (const robot of game.robots) if (robot.call) models.push(placeCord(robot, robot.call));
  for (const wreck of game.wrecks) {
    if (wreck.fallen) {
      const { facing } = wreck.fallen;
      models.push({ ...onFloor(wreck), model: () => fallenModel(game, wreck), angle: facing });
      continue;
    }
    if (wreck.fed) {
      const { facing } = wreck.fed;
      const model = () => kneelingLunchModel(game, wreck);
      models.push({ ...onFloor(wreck), model, angle: facing, reach: 1.6 });
      continue;
    }
    if (wreck.withered) {
      const { facing, isMirrored } = wreck.withered;
      models.push({ ...onFloor(wreck), model: () => witheredRoot(isMirrored), angle: facing });
      continue;
    }
    if (wreck.caller) {
      const { state, facing, ...line } = wreck.caller;
      models.push({ ...onFloor(wreck), model: () => wreckOfCaller(state, wreck.look ?? 0), angle: facing });
      models.push(placeCord(wreck, { ...line, state }));
      continue;
    }
    if (wreck.ice) {
      const { facing, piece, hasPlayerInside } = wreck.ice;
      const pose = { thickness: PIECE_THICKNESS, hasPlayerInside, awake: 0, time: 0, piece };
      models.push({ ...onFloor(wreck), model: () => iceWall(pose), angle: facing, reach: 1.2 });
      continue;
    }
    if (wreck.kind === "copy") {
      const look = wreck.look ?? 0;
      const model = () => once(`paper${look}`, () => canteen.paperPile(look));
      models.push({ ...onFloor(wreck), model, angle: anyAngle(wreck) });
      continue;
    }
    const color = ROBOT_COLORS[wreck.kind];
    const width = ROBOTS[wreck.kind].radius * 2.3;
    const variant = variantOf(wreck);
    const model = () => once(`wreck ${wreck.kind}${variant}`, () => use.wreck(color, width, variant));
    models.push({ ...onFloor(wreck), model, angle: anyAngle(wreck) });
  }
  for (const item of game.items) models.push(placeItem(game, item));
  const arm = placeArm(game);
  if (arm) models.push(arm);
  models.push(...placeHerRoom(game), ...placeInBus(game), ...placeLiftBelow(game));
  models.push(...placeOutside(game));
  return models;
}

/* For solidThings.ts. */
export const furnitureIn = (game: Game): PlacedModel[] => modelsIn(game).filter(({ isFurniture }) => isFurniture);

function placeExit(game: Game): PlacedModel | null {
  const { exit, liftPowered, wayUp, special, level } = game;
  const hasExit = !isArena(game) || (wayUp !== null && liftPowered);
  /* The way out of the snow is the pipe. */
  if (!hasExit || game.stuckLift || special === "snow" || !isInsideLevel(game, exit)) return null;
  const isStairs = wayUp !== null && special !== "morning" && special !== "herRoom";
  const lift = () => once(`lift${liftPowered}`, () => use.lift(liftPowered));
  const model = isStairs ? () => once("stairs", use.stairs) : lift;
  const place = { x: exit.x + 0.5, y: exit.y + 0.5 };
  return { ...place, bottom: floorAt(level, place.x, place.y), model, angle: angleOfExit(game) };
}

/* It was there all the time, but nobody has ever looked at its buttons. */
function placeLiftBelow({ wayUp, special, level }: Game): PlacedModel[] {
  const below = special === null ? wayUp?.below : undefined;
  if (!below) return [];
  const model = () => once("lifttrue", () => use.lift(true));
  return [{ ...below, bottom: floorAt(level, below.x, below.y), model, angle: Math.PI / 2, isFurniture: true }];
}

const isInsideLevel = ({ level }: Game, { x, y }: Point) => x >= 0 && y >= 0 && x < level.width && y < level.height;

function placeCamera(camera: SecurityCamera): PlacedModel {
  const isOff = camera.isBroken || camera.cooldown > 0;
  /* It gets brighter while it's watching the player. */
  const lamp = isOff ? 0.05 : 0.7 + (camera.watchTime / CAMERA.patience) * 0.8;
  const model = () => use.securityCamera(camera.isBroken, lamp);
  return { x: camera.x, y: camera.y, bottom: camera.z, model, angle: camera.angle, minLight: 0.2 };
}

function modelOfPhone({ isDead, ringsFor }: Phone): Model {
  const isRinging = ringsFor > 0;
  /* The light goes on and off with the bell. */
  const isLightOn = isRinging && ringsFor % PHONE.ringPause > PHONE.ringPause / 2;
  const state = isDead ? "dead" : "waiting";
  return once(`phone${state}${isLightOn}`, () => use.phone(state, isLightOn));
}

function placeVentilator(game: Game, fan: SideFan): PlacedModel {
  const { x, y, z } = fan.machine;
  /* Turns slowly, and fast while it blows. The light in the middle comes on just before that. */
  const isOff = game.time < game.fansOffUntil;
  const turnsPerSecond = isBlowing(game, fan) ? 3 : 0.4;
  const turned = (isOff ? fan.phase : (game.time + fan.phase) * turnsPerSecond) * Math.PI * 2;
  const glow = isBlowing(game, fan) ? 1 : 0.35;
  const model = () => use.ventilator(turned, isOff ? 0 : glow);
  return { x, y, bottom: z, model, angle: fan.angle, minLight: 0.12 };
}

const DEBRIS: Record<Debris["kind"], () => Model> = {
  chair: () => once("chair", office.chair),
  laptop: () => once("deadLaptop", () => office.laptop(true)),
  locker: () => once("lockerfalse", () => use.locker(false)),
  terminal: () => once("dead terminal", () => use.terminal(false, 0)),
  phone: () => once("phonedeadfalse", () => use.phone("dead", false)),
};

function placeDebris({ x, y, z, kind }: Debris, time: number): PlacedModel {
  const spin = time * 1.6 + anyAngle({ x, y });
  return { x, y, bottom: z, model: () => use.tumbling(DEBRIS[kind](), spin), angle: spin * 0.4 };
}

/* On the first floor things lie where somebody has dropped them. Everywhere else they float and turn, so they can be
   found in a fight. */
function placeItem(game: Game, item: Item): PlacedModel {
  const { x, y, id, kind } = item;
  const { level, time } = game;
  const isLying = level.old !== null;
  const floating = 0.08 + Math.sin(time * 3 + id) * 0.04;
  const bottom = floorAt(level, x, y) + (isLying ? 0 : floating);
  const angle = isLying ? anyAngle(item) : time * 1.1 + id;
  const minLight = kind === "fuse" ? 0.5 : 0.18;
  return { x, y, bottom, model: () => modelOfItem(kind, time), angle, hasOwnSize: true, minLight };
}

const PLOW_FOG = 0.75;
/* These are bigger than a tile. */
const BIG_ROBOTS: Partial<Record<RobotKind, number>> = { ice: 1.6, nexus: 2, heap: 4, plow: 1.8, roof: 3 };

/* Whoever is stuck to it has to see who is in there, also without a flashlight. */
const ICE_UP_CLOSE = 0.6;

/* From 0 to 1. It takes a fifth of a second. */
const leverDown = ({ openedAt }: Prop, time: number): number => {
  return openedAt === undefined ? 0 : Math.min(1, (time - openedAt) * 5);
};

/* From the wall to somebody's neck. */
function placeCord(end: Point, call: Pick<Call, "socket" | "isCut" | "state">): PlacedModel {
  const { x, y } = call.socket;
  return { x, y, bottom: 0, model: () => cordOf(end, call), angle: Math.PI / 2, reach: 4.5 };
}

function placeRobots(game: Game): PlacedModel[] {
  const visible = game.robots.filter((robot) => !isHidden(game, robot));
  const placed = visible.map((robot): PlacedModel => {
    const { kind, x, y, z, facing, hurtTime } = robot;
    const isFlashing = hurtTime > 0;
    const model = () => robotModel(game, robot);
    /* The headlights of a snowplow come through the fog long before the snowplow does. */
    const mostFog = kind === "plow" ? PLOW_FOG : undefined;
    const angle = kind === "copy" ? facing + (1 - howFarTurned(game, robot)) * (Math.PI / 2) : facing;
    const minLight = kind === "ice" && game.stuckToIce ? ICE_UP_CLOSE : undefined;
    const looks = { isFlashing, hasBattery: true, minLight, mostFog };
    return { x, y, bottom: z, model, angle, reach: BIG_ROBOTS[kind], ...looks };
  });
  const dog = game.wayUp?.dog;
  if (dog) {
    const { x, y, z, facing = 0 } = dog;
    placed.push({ x, y, bottom: z, model: () => dogModel(game, dog), angle: facing, minLight: 0.2, hasBattery: true });
  }
  const technician = game.robots.find(({ kind, z }) => kind === "roof" && z > 0);
  if (technician && game.stuckLift?.technician?.hasTorn) {
    const bottom = STUCK_LIFT.ceiling + 0.35;
    const angle = angleTo(technician, game.player);
    const { x, y } = technician;
    placed.push({ x, y, bottom, model: () => technicianFace(game), angle, hasBattery: true });
  }
  const { intern } = game;
  if (intern) {
    const { x, y, z, angle } = intern;
    const model = () => internModel(game, intern);
    const isFlashing = isInternHurt(game, intern);
    placed.push({ x, y, bottom: z, model, angle, minLight: 0.25, isFlashing, hasBattery: true });
  }
  return placed;
}

function placeOutside(game: Game): PlacedModel[] {
  const { snow, panelki, level } = game;
  if (!snow || !isOutside(game)) return [];
  const models: PlacedModel[] = [];
  const { snowman, bus } = snow;
  if (snowman.isPlaced) {
    /* It looks at the player, and points at where they should go. */
    const angle = angleTo(snowman, game.player);
    const model = () => outside.snowman(angle - angleTo(snowman, snowmanPointsAt(game)));
    models.push({ x: snowman.x, y: snowman.y, bottom: floorAt(level, snowman.x, snowman.y), model, angle });
  }
  if (bus.isHere) {
    const { kneels = 0, phase } = bus.stop ?? {};
    const strides = (bus.walked / (BUS.stride * 2)) % 1;
    const model = (): Model => {
      if (bus.isAroundPlayer) return { parts: street.busLegs(strides, kneels) };
      return street.walkingBus(strides, kneels, phase === "waiting");
    };
    const bottom = floorAt(level, bus.x, bus.y) - 0.3;
    const { x, y, angle } = bus;
    models.push({ x, y, bottom, model, angle, reach: 14, minLight: 0.5, mostFog: BUS.mostFog });
  }
  for (const car of panelki?.cars ?? []) models.push(placeCar(game, car));
  return models;
}

function placeCar({ level }: Game, car: Car): PlacedModel {
  const model = () => once(`car${car.color}`, () => street.car(car.color));
  const bottom = floorAt(level, car.x, car.y);
  return { x: car.x, y: car.y, bottom, model, angle: drivingAngle(car), minLight: 0.4, mostFog: 0.6 };
}
