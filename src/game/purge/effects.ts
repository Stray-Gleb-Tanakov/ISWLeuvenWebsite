/* Sparks, screen shake and other things that only exist on the screen. */

import { BEAM_TIME } from "./beamView";
import { PLAYER, TURN, WALK } from "./config";
import { distanceBetween, stepsToSlope } from "./geometry";
import type { HeldView } from "./camera";
import { CreepingFrost } from "./creepingFrost";
import { isBlowing } from "./hazards";
import { ICE } from "./iceConfig";
import { lightInTheCold, theIce } from "./iceCold";
import { isOutside } from "./indoors";
import { dyingView } from "./dying";
import { isFreeFalling } from "./shaft";
import { liftOf, SEES_BREATH, windOfDraught } from "./draught";
import { breathInTheCold, driftingSnow, flakesFrom } from "./snowParticles";
import { footprintKey } from "./snowView";
import { SNOW } from "./walls";
import { ceilingAt, floorAt, isSolid, tileIndex } from "./level";
import { isPeaceful } from "./peace";
import { eyesOf } from "./player";
import { randomBetween } from "./random";
import { normalizeAngle } from "./geometry";
import { isTorchWorking } from "./torch";
import type { Color } from "./screen";
import { swallowFilm } from "./swallowFilm";
import { eyelidsAfter, shakenView, type ShakenView } from "./shakingView";
import { swallowedView } from "./swallowing";
import { SHAFT, STUCK_LIFT } from "./specialConfig";
import { ROBOT_COLORS } from "./robotLooks";
import { neededNow, prepareBodies } from "./bodiesReady";
import { giveThemBodies } from "./realBodies";
import type {
  Game,
  GameEvent,
  Player,
  Point,
  Point3,
  Snow,
  WeaponId,
} from "./types";

const MAX_PARTICLES = 500;
const BRICK: Color = [186, 86, 58];
const WIND: Color = [92, 104, 112];
const FALLING_DUST: Color = [150, 170, 176];
const FALLING_DUST_PER_SECOND = 110;
const AIR_PER_SECOND = 70;
const MAX_FOOTPRINTS = 1800;
/* In a gust the wind wipes out this many footprints per second. */
const WIPED_FOOTPRINTS = 90;
const WIND_VISIBLE_RANGE = 16;
const DUST_PER_SECOND = 45;
const GRAVITY = 9;
const AMBIENT_SPARKS_PER_SECOND = 0.7;

const SPARK: Color = [255, 196, 90];
const FIRE: Color = [255, 150, 60];
const SMOKE: Color = [110, 100, 96];
const STEAM: Color = [176, 184, 192];
const CHIP: Color = [150, 176, 190];
const STEEL_SPARK: Color = [220, 236, 255];
const LIGHTNING: Color = [150, 225, 255];
const DUST: Color = [220, 200, 150];
const BEAM_SPARK: Color = [255, 170, 225];
const DOOR_SPLINTER: Color = [200, 150, 40];

export interface Particle extends Point {
  height: number;
  speedX: number;
  speedY: number;
  speedUp: number;
  timeLeft: number;
  glyph: string;
  color: Color;
  glows: boolean;
  /* Carried by the wind: it doesn't fall. */
  drifts?: boolean;
}

interface Burst {
  count: number;
  speed: number;
  color: Color;
  glyphs: string;
  glows: boolean;
  duration: number;
}

/* How much ice there has to be on the floor. */
const COLD_ENOUGH_FOR_BREATH = 0.3;

/* The height of its mouth. */
const JAMS_AT = 0.75;

/* Most values go from 1 (just happened) back to 0. */
export class Effects {
  particles: Particle[] = [];
  shake = 0;
  recoil = 0;
  muzzleFlash = 0;
  hitMarker = 0;
  hurt = 0;
  hurtAngle = 0;
  /* The whole screen is white, from a landing in the snow. */
  whiteout = 0;
  /* Where somebody walked through the snow, oldest first. */
  readonly footprints = new Set<number>();
  readonly frost = new CreepingFrost();
  sudoGlow = 0;
  walkCycle = 0;
  /* How far what's in the hands stays behind when the player turns. */
  readonly sway = { turn: 0, look: 0 };
  private lastLook: { angle: number; pitch: number } | null = null;
  time = 0;
  /* The weapon on screen, and how much of it can be seen. Lags behind when the player switches. */
  shownWeapon: WeaponId = "cutter";
  weaponRaised = 1;
  /* How brightly the torch shines, 0 to 1. */
  torch = 1;
  /* The height of the player's eyes. Follows them smoothly up stairs. */
  eyeHeight: number = PLAYER.eyeHeight;
  /* This computer can't keep up, see hurrying.ts. */
  isHurried = false;
  /* False for a film, which has asked for its own before. */
  preparesPictures = true;
  /* Where the eyes are while something eats the player. */
  swallowed: HeldView | null = null;
  shaken: ShakenView | null = null;
  /* From 0, open, to 1, shut. Whoever dies has others, see dying.ts. */
  eyelids = 0;
  landing = 0;
  rush = 0;
  /* The last hyper beam, for as long as it can be seen. */
  beam: { end: Point3; timeLeft: number } | null = null;

  /* With reducedMotion the picture doesn't shake or sway. */
  constructor(public reducedMotion = false) {}

  react(events: GameEvent[]) {
    for (const event of events) this.reactTo(event);
  }

  private reactTo(event: GameEvent) {
    switch (event.type) {
      case "swing":
        if (event.isHeavy) this.landing = Math.max(this.landing, 0.75);
        break;
      case "ropeCatches":
        this.addShake(1.4);
        this.landing = 1;
        break;
      case "shoot":
        this.muzzleFlash = 1;
        this.recoil = event.weapon === "stapler" ? 0.7 : 1.5;
        this.addShake(event.weapon === "stapler" ? 0.22 : 0.8);
        break;
      /* It goes right through somebody. */
      case "robotNotices":
        if (event.kind === "dayshift") this.addShake(0.3);
        break;
      case "robotHit": {
        this.hitMarker = 1;
        const count = Math.min(10, 2 + event.damage / 14);
        this.addSparks(event, event.height, count, SPARK);
        break;
      }
      case "robotKilled": {
        const color = ROBOT_COLORS[event.kind];
        const count = event.kind === "walker" ? 40 : 22;
        const debris = { glyphs: "#%@▓■xo", glows: false, duration: 1.3 };
        this.addBurst(event, event.height, { count, speed: 4.2, color, ...debris });
        this.addSparks(event, event.height, 14, SPARK);
        this.addShake(0.35);
        break;
      }
      case "dayShiftFalls":
      case "lunchFalls":
        this.addSparks(event, event.height, 12, SPARK);
        break;
      case "steam":
        this.addSteam(event);
        break;
      case "iceShatters":
        this.addBurst(event, 0.8, {
          count: 110,
          speed: 4.2,
          color: CHIP,
          glyphs: "█▓▒░▪·",
          glows: false,
          duration: 1.5,
        });
        this.addShake(1.2);
        break;
      case "iceIsThin":
        this.addBurst(event, 0.9, { count: 24, speed: 2.4, color: CHIP, glyphs: "▪·", glows: false, duration: 0.9 });
        break;
      case "sticksToIce":
      case "tornOffIce":
        this.addShake(0.5);
        break;
      case "lunchJams":
        this.addSparks(event, JAMS_AT, 9, SPARK);
        break;
      case "lunchGrabs":
      case "lunchBites":
        this.addShake(0.45);
        break;
      case "explosion":
        this.addExplosion(event, event.z);
        break;
      case "wallHit":
        this.addSparks(event, event.z, 3, DUST);
        break;
      case "clang":
        this.addSparks(event, event.z, 7, STEEL_SPARK);
        break;
      case "reflect":
        this.addSparks(event, event.z, 14, STEEL_SPARK);
        this.addShake(0.3);
        break;
      case "doorBroken": {
        const splinters = { glyphs: "█▓│─", glows: false, duration: 1.2 };
        this.addBurst(event, 0.5, { count: 30, speed: 3, color: DOOR_SPLINTER, ...splinters });
        break;
      }
      case "playerHurt":
        this.hurt = Math.min(1, this.hurt + 0.25 + event.damage / 50);
        this.hurtAngle = event.fromAngle;
        this.addShake(0.5 + event.damage / 40);
        break;
      case "nightShiftTouches":
        this.torch = 0;
        this.weaponRaised = 0;
        break;
      case "cameraBroken": {
        const parts = { glyphs: "#%■xo", glows: false, duration: 1.2 };
        this.addBurst(event, event.height, { count: 16, speed: 3, color: SMOKE, ...parts });
        this.addSparks(event, event.height, 18, SPARK);
        this.hitMarker = 1;
        break;
      }
      case "cableWarns":
        this.addSparks(event, this.eyeHeight - 0.1, 5, SPARK);
        break;
      case "cableSparks":
        this.addSparks(event, event.z + 0.35, 26, LIGHTNING);
        break;
      case "dialUpScreams":
        this.addShake(0.5);
        break;
      case "internDies":
        this.addSparks(event, this.eyeHeight - 0.4, 26, SPARK);
        break;
      case "slides": {
        const spray = { glyphs: "·■·", glows: true, duration: 0.6 };
        this.addBurst(event, event.z + 0.1, { count: 7, speed: 2.6, color: SNOW, ...spray });
        this.leaveFootprint(event.x, event.y);
        break;
      }
      case "robotMoves":
        this.leaveFootprint(event.x, event.y);
        break;
      case "climbs":
        this.particles = [];
        break;
      case "specialFloorEntered":
        this.particles = [];
        this.footprints.clear();
        break;
      case "cordPulled": {
        const smoke = { glyphs: "▒░", glows: false, duration: 1.4 };
        const count = event.starts ? 40 : 9;
        this.addBurst(this.lastPrint, this.eyeHeight, { count, speed: 1.6, color: SMOKE, ...smoke });
        this.addShake(event.starts ? 0.8 : 0.25);
        break;
      }
      case "lampLights":
        this.addSparks(event, this.eyeHeight + 1.2, 12, SPARK);
        break;
      case "hyperBeam":
        this.beam = { end: { x: event.x, y: event.y, z: event.z }, timeLeft: BEAM_TIME };
        this.recoil = 1.5;
        this.muzzleFlash = this.reducedMotion ? 0 : 0.9;
        this.addShake(0.9);
        this.addSparks(event, event.z, 34, BEAM_SPARK);
        break;
      case "swordPulled":
        this.sudoGlow = 0.8;
        this.addShake(0.9);
        break;
      case "heapWakes":
      case "heapCollapses":
        this.addShake(0.7);
        break;
      case "heapEats":
        this.addSparks(event, this.eyeHeight - 0.2, 8, SPARK);
        break;
      case "heapFalls": {
        const scrap = { glyphs: "#%@▓■xo", glows: false, duration: 1.8 };
        const count = event.wasTiny ? 24 : 130;
        this.addBurst(event, this.eyeHeight, { count, speed: 6, color: SMOKE, ...scrap });
        this.addSparks(event, this.eyeHeight, count / 2, SPARK);
        this.addShake(event.wasTiny ? 0.2 : 1.8);
        break;
      }
      case "liftStops":
      case "liftArrives":
        this.addShake(1.1);
        break;
      case "roofLands":
        this.addShake(1.6);
        this.addCeilingDust({ x: 2.5, y: 2.5 }, 46);
        break;
      case "roofSteps":
        this.addShake(0.22);
        this.addCeilingDust(event, 9);
        break;
      case "roofAims":
        this.addCeilingDust(event, 26);
        break;
      case "roofStabs":
        this.addShake(0.9);
        this.addCeilingDust(event, 20);
        this.addSparks(event, STUCK_LIFT.ceiling - 0.1, 16, SPARK);
        this.addSparks(event, 0.1, 8, SPARK);
        break;
      case "roofTears":
        this.addShake(0.7);
        this.addSparks(event, STUCK_LIFT.ceiling, 40, SPARK);
        break;
      case "liftSlips":
        this.addShake(1.3);
        this.addCeilingDust({ x: 2.5, y: 2.5 }, 20);
        break;
      case "brakesOff":
        this.addShake(1);
        break;
      case "iceCracks":
        this.addShake(0.25 + event.amount * 0.5);
        break;
      case "iceBreaks":
        this.whiteout = 0.8;
        this.addShake(1.2);
        break;
      case "offVanishes":
      case "offCaught": {
        const shreds = { glyphs: "▓▒░", glows: false, duration: 0.9 };
        const count = event.type === "offCaught" ? 34 : 12;
        this.addBurst(event, event.z, { count, speed: 2.4, color: [120, 126, 140], ...shreds });
        break;
      }
      case "plateFalls":
        this.addSparks(event, this.eyeHeight - 0.6, 6, STEEL_SPARK);
        this.addShake(0.12);
        break;
      case "bridgeBreaks":
        this.addShake(1.4);
        break;
      case "wallBursts": {
        const rubble = { glyphs: "#%@▓■xo", glows: false, duration: 1.2 };
        this.addBurst(event, event.z, { count: 22, speed: 5, color: STEEL_SPARK, ...rubble });
        this.addSparks(event, event.z, 12, SPARK);
        this.addShake(0.3);
        break;
      }
      case "landsInSnow":
        this.whiteout = 1;
        this.addShake(1.2);
        break;
      case "metalDoorShuts":
        this.addShake(0.45);
        this.addSparks(event, this.eyeHeight - 0.5, 14, STEEL_SPARK);
        break;
      case "commandWorks":
        this.hitMarker = 1;
        break;
      case "ventRattles":
        this.addSparks(event, this.eyeHeight + 0.8, 4, DUST);
        break;
      case "ventOpens": {
        const parts = { glyphs: "─│▓■", glows: false, duration: 1.4 };
        this.addBurst(event, event.z, { count: 26, speed: 3.4, color: SMOKE, ...parts });
        this.addSparks(event, event.z, 10, SPARK);
        this.addShake(0.4);
        break;
      }
      case "firewallBreaks": {
        const bricks = { glyphs: "█▓■", glows: false, duration: 1.5 };
        this.addBurst(event, event.z, { count: 46, speed: 4, color: BRICK, ...bricks });
        this.addShake(0.6);
        break;
      }
      case "augerComesUp": {
        const snow = { glyphs: "█▓■·", glows: true, duration: 1.1 };
        this.addBurst(event, event.z + 0.2, { count: 60, speed: 4.6, color: SNOW, ...snow });
        this.addShake(0.8);
        break;
      }
      case "bodyFalls":
        this.addShake(0.7);
        break;
      case "carHits":
        this.addShake(2);
        this.hurt = 1;
        break;
      case "plowCrashes":
        this.addBurst(event, this.eyeHeight, {
          count: 45,
          speed: 4,
          color: SNOW,
          glyphs: "█▓■·",
          glows: true,
          duration: 1.2,
        });
        this.addShake(1.1);
        break;
      case "kettleWhistles": {
        const steam = { glyphs: "░▒", glows: true, duration: 0.9 };
        this.addBurst(event, event.z + 0.25, { count: 26, speed: 1.3, color: STEAM, ...steam });
        break;
      }
      case "callerRings": {
        const waves = { glyphs: "·*+", glows: true, duration: 0.5 };
        this.addBurst(event, event.z, { count: 16, speed: 3.2, color: LIGHTNING, ...waves });
        break;
      }
      case "beamFires":
        this.muzzleFlash = Math.max(this.muzzleFlash, 0.5);
        break;
      case "landed":
        this.landing = Math.min(1, event.impact / 9);
        break;
      case "sudo":
        this.sudoGlow = 1;
        this.addShake(1.6);
        break;
      case "nexusDown":
        this.addShake(1.5);
        break;
      case "floorEntered":
        this.particles = [];
        break;
    }
  }

  private addShake(strength: number) {
    this.shake = Math.max(this.shake, strength);
  }

  private addSparks(position: Point, height: number, count: number, color: Color) {
    const style = { speed: 3, glyphs: "·*+'", glows: true, duration: 0.4 };
    this.addBurst(position, height, { count, color, ...style });
  }

  /* It trickles down from where the roof bends. */
  private addCeilingDust(position: Point, count: number) {
    const height = STUCK_LIFT.ceiling - 0.05;
    for (let index = 0; index < count; index++) {
      this.particles.push({
        x: position.x + randomBetween(-0.35, 0.35),
        y: position.y + randomBetween(-0.35, 0.35),
        height,
        speedX: randomBetween(-0.2, 0.2),
        speedY: randomBetween(-0.2, 0.2),
        speedUp: randomBetween(-0.8, 0),
        timeLeft: randomBetween(0.5, 1.3),
        glyph: "·",
        color: DUST,
        glows: false,
      });
    }
  }

  private addExplosion(position: Point, height: number) {
    const fire = { glyphs: "█▓▒*", glows: true, duration: 0.55 };
    const smoke = { glyphs: "▒░", glows: false, duration: 1.2 };
    this.addBurst(position, height, { count: 50, speed: 6, color: FIRE, ...fire });
    this.addBurst(position, height, { count: 20, speed: 2, color: SMOKE, ...smoke });
    this.addShake(1.2);
  }

  /* A few clouds at a time, away from the wall and up. */
  private addSteam({ x, y, angle }: Point & { angle: number }) {
    for (let cloud = 0; cloud < 4; cloud++) {
      const way = angle + randomBetween(-0.9, 0.9);
      const speed = randomBetween(0.6, 2.1);
      this.particles.push({
        x,
        y,
        height: randomBetween(0.2, 0.6),
        speedX: Math.cos(way) * speed,
        speedY: Math.sin(way) * speed,
        speedUp: randomBetween(1.6, 3.4),
        timeLeft: randomBetween(0.5, 0.95),
        glyph: cloud % 2 === 0 ? "▒" : "░",
        color: STEAM,
        glows: false,
      });
    }
    this.particles = this.particles.slice(-MAX_PARTICLES);
  }

  private addBurst(position: Point, height: number, burst: Burst) {
    for (let index = 0; index < burst.count; index++) {
      const angle = Math.random() * TURN;
      const speed = randomBetween(0.2, 1) * burst.speed;
      this.particles.push({
        x: position.x,
        y: position.y,
        height,
        speedX: Math.cos(angle) * speed,
        speedY: Math.sin(angle) * speed,
        speedUp: randomBetween(0.2, 0.8) * burst.speed,
        timeLeft: randomBetween(0.5, 1) * burst.duration,
        glyph: burst.glyphs[Math.floor(Math.random() * burst.glyphs.length)],
        color: burst.color,
        glows: burst.glows,
      });
    }
    this.particles = this.particles.slice(-MAX_PARTICLES);
  }

  update(game: Game, seconds: number) {
    const fade = (value: number, speed: number) => Math.max(0, value - seconds * speed);
    this.shake = fade(this.shake, 3.2);
    this.recoil = fade(this.recoil, 3.6);
    this.muzzleFlash = fade(this.muzzleFlash, 8);
    this.hitMarker = fade(this.hitMarker, 6);
    this.hurt = fade(this.hurt, 0.9);
    this.sudoGlow = fade(this.sudoGlow, 1.4);
    this.landing = fade(this.landing, 5);
    this.rush = fade(this.rush, 4);
    if (this.beam) {
      this.beam.timeLeft -= seconds;
      if (this.beam.timeLeft <= 0) this.beam = null;
    }

    const { player } = game;
    if (isOutside(game) && player.isOnGround) this.trackPlayer(player);
    if (game.snow) this.addWeather(game, game.snow, seconds);
    if (game.draught > 0) this.addDraught(game, seconds);
    this.addBreath(game, seconds);
    this.frost.update(game, seconds);
    if (this.preparesPictures) prepareBodies(game.floor, neededNow(game), game.isInTheIce);
    giveThemBodies(player, game.robots);
    const speed = player.isOnGround ? Math.hypot(player.speedX, player.speedY) : 0;
    /* Every step is one deep bob. */
    this.walkCycle += (speed * seconds * Math.PI) / WALK.strideLength / 2;
    this.time += seconds;
    this.updateSway(player, seconds);
    this.updateShownWeapon(game, seconds);
    this.updateTorch(game, seconds);
    this.updateSwallowed(game);
    this.shaken = shakenView(game, this.reducedMotion);
    this.eyelids = eyelidsAfter(this.eyelids, game, seconds);
    this.updateEyeHeight(game, seconds);
    this.addAmbientSparks(game, seconds);
    this.addWind(game, seconds);
    if (game.isFalling) this.addFallingDust(game, seconds);
    if (isFreeFalling(game)) this.addRushingAir(game, seconds);
    this.whiteout = fade(this.whiteout, 0.45);
    this.updateParticles(game, seconds);
  }

  private addWeather(game: Game, { wind }: Snow, seconds: number) {
    const share = this.reducedMotion ? 0.3 : 1;
    if (isOutside(game)) this.particles.push(...driftingSnow(game, wind, seconds * share));
    this.particles.push(...breathInTheCold(game, wind, this.eyeHeight, seconds));
    if (wind.strength > 0.6) this.wipeFootprints(WIPED_FOOTPRINTS * seconds);
  }

  /* In the frozen half of the first floor, and near the ICE. */
  private addBreath(game: Game, seconds: number) {
    const { level, player } = game;
    const frost = level.old?.frost[tileIndex(level, player.x, player.y)] ?? 0;
    const ice = theIce(game);
    /* It's the first thing anybody notices of it. */
    const isIceNear = ice !== null && distanceBetween(ice, player) < ICE.coldWithin;
    if (frost < COLD_ENOUGH_FOR_BREATH && !isIceNear) return;
    this.particles.push(...breathInTheCold(game, { angle: 0, strength: 0 }, this.eyeHeight, seconds));
  }

  private addDraught(game: Game, seconds: number) {
    const wind = windOfDraught(game);
    const share = this.reducedMotion ? 0.3 : 1;
    this.particles.push(...flakesFrom(liftOf(game), game, wind, seconds * share));
    if (game.draught < SEES_BREATH) return;
    this.particles.push(...breathInTheCold(game, wind, this.eyeHeight, seconds));
  }

  /* The oldest ones first. In a storm there is no walking back along your own trail. */
  private wipeFootprints(amount: number) {
    let left = Math.ceil(amount);
    for (const oldest of this.footprints) {
      if (left-- <= 0) return;
      this.footprints.delete(oldest);
    }
  }

  /* Left, right, left, right. */
  private lastPrint: Point = { x: 0, y: 0 };
  private isLeftFoot = false;

  private trackPlayer({ x, y, speedX, speedY }: Player) {
    if (Math.hypot(x - this.lastPrint.x, y - this.lastPrint.y) < 0.55) return;
    this.lastPrint = { x, y };
    this.isLeftFoot = !this.isLeftFoot;
    const angle = Math.atan2(speedY, speedX);
    const side = this.isLeftFoot ? 0.13 : -0.13;
    this.leaveFootprint(x - Math.sin(angle) * side, y + Math.cos(angle) * side, angle);
  }

  /* A few small squares, from heel to toe. */
  private leaveFootprint(x: number, y: number, angle = 0) {
    for (const along of [-0.09, 0, 0.09]) {
      const toeX = x + Math.cos(angle) * along;
      const toeY = y + Math.sin(angle) * along;
      this.footprints.add(footprintKey(toeX, toeY));
      this.footprints.add(footprintKey(toeX - Math.sin(angle) * 0.07, toeY + Math.cos(angle) * 0.07));
    }
    for (const oldest of this.footprints) {
      if (this.footprints.size <= MAX_FOOTPRINTS) return;
      this.footprints.delete(oldest);
    }
  }

  private updateSway({ angle, pitch }: Player, seconds: number) {
    const last = this.lastLook ?? { angle, pitch };
    this.lastLook = { angle, pitch };
    const most = 0.42;
    const limit = (value: number) => Math.max(-most, Math.min(most, value));
    const keeps = Math.exp(-seconds * 6.5);
    this.sway.turn = limit(this.sway.turn * keeps + normalizeAngle(angle - last.angle) * 0.55);
    this.sway.look = limit(this.sway.look * keeps + (pitch - last.pitch) * 0.55);
  }

  /* On the quiet floor the player puts everything away. */
  private updateShownWeapon(game: Game, seconds: number) {
    const weapon = game.player.hands.next ?? game.player.weapon;
    /* It takes both hands to get into the suit, or to get a battery out. */
    if (game.bodyFall || game.dressing || game.hiding || game.pulledFor > 0) {
      this.weaponRaised = Math.max(0, this.weaponRaised - seconds * 5);
      return;
    }
    if (isPeaceful(game)) {
      this.weaponRaised = Math.max(0, this.weaponRaised - seconds * 0.8);
      return;
    }
    if (weapon === this.shownWeapon) {
      this.weaponRaised = Math.min(1, this.weaponRaised + seconds * 2.6);
      return;
    }
    this.weaponRaised = Math.max(0, this.weaponRaised - seconds * 3.6);
    if (this.weaponRaised === 0) this.shownWeapon = weapon;
  }

  /* The torch fades slowly instead of flickering. It gets weaker as the Night Shift comes closer. */
  private updateTorch(game: Game, seconds: number) {
    const target = torchTarget(game) * lightInTheCold(game);
    const maxChange = seconds * 2.2;
    const change = target - this.torch;
    this.torch += Math.max(-maxChange, Math.min(maxChange, change));
  }

  /* Without that film it just gets dark in there. */
  private updateSwallowed(game: Game) {
    this.swallowed = this.reducedMotion || !swallowFilm.isReady ? null : swallowedView(game);
  }

  isDyingCalmly({ bodyFall }: Game): boolean {
    return this.reducedMotion || (bodyFall?.eatenBy !== undefined && this.swallowed === null);
  }

  private updateEyeHeight(game: Game, seconds: number) {
    const dying = dyingView(game, this.isDyingCalmly(game));
    if (dying) {
      this.eyeHeight = game.player.z + dying.eyeHeight;
      return;
    }
    const { player, level } = game;
    const target = eyesOf(player).z + stepsToSlope(level, player, PLAYER.body.radius);
    const isFarOff = Math.abs(target - this.eyeHeight) > 1.5;
    const share = isFarOff ? 1 : Math.min(1, seconds * 20);
    this.eyeHeight += (target - this.eyeHeight) * share;
  }

  /* Loose cables: now and then something nearby sparks. */
  private addAmbientSparks(game: Game, seconds: number) {
    if (Math.random() > seconds * AMBIENT_SPARKS_PER_SECOND) return;
    const { level, player } = game;
    const angle = Math.random() * TURN;
    const distance = randomBetween(2, 9);
    const x = player.x + Math.cos(angle) * distance;
    const y = player.y + Math.sin(angle) * distance;
    if (isSolid(level, x, y)) return;
    this.addSparks({ x, y }, ceilingAt(level, x, y) - 0.05, 6, SPARK);
  }

  /* Dust shows where the air goes: up, or across a bridge. */
  private addWind(game: Game, seconds: number) {
    for (const fan of game.fans) {
      const { area } = fan;
      const centre = { x: (area.left + area.right) / 2, y: (area.back + area.front) / 2 };
      const isFar = distanceBetween(centre, game.player) > WIND_VISIBLE_RANGE;
      const isOff = fan.kind === "side" && !isBlowing(game, fan);
      if (isFar || isOff || Math.random() > seconds * DUST_PER_SECOND) continue;

      const speed = fan.kind === "side" ? 7 : 0;
      const angle = fan.kind === "side" ? fan.angle : 0;
      const height =
        fan.kind === "side"
          ? fan.machine.z + randomBetween(-0.6, 0.6)
          : fan.maxHeight - randomBetween(0.5, 5);
      this.particles.push({
        x: randomBetween(area.left, area.right),
        y: randomBetween(area.back, area.front),
        height,
        speedX: Math.cos(angle) * speed,
        speedY: Math.sin(angle) * speed,
        speedUp: fan.kind === "up" ? 5 : 0,
        timeLeft: 0.7,
        glyph: fan.kind === "up" ? "│" : "─",
        color: WIND,
        glows: true,
        drifts: true,
      });
    }
  }

  /* The air comes from below, with everything that is in it. */
  private addRushingAir({ player, shaft }: Game, seconds: number) {
    this.rush = Math.max(this.rush, 0.35);
    const count = Math.random() < (seconds * AIR_PER_SECOND) % 1 ? 1 : 0;
    const total = Math.floor(seconds * AIR_PER_SECOND) + count;
    for (let index = 0; index < total; index++) {
      const angle = Math.random() * TURN;
      const distance = randomBetween(0.8, 5);
      /* Dust at first. Further down it's snow, and the player falls faster than that. */
      const isSnow = Math.random() < (shaft!.time / SHAFT.duration) ** 1.4 * 1.3;
      this.particles.push({
        x: player.x + Math.cos(angle) * distance,
        y: player.y + Math.sin(angle) * distance,
        height: player.z - randomBetween(3, 7),
        speedX: isSnow ? randomBetween(-0.8, 0.8) : 0,
        speedY: isSnow ? randomBetween(-0.8, 0.8) : 0,
        speedUp: this.reducedMotion ? 3 : shaft!.speed,
        timeLeft: 0.9,
        glyph: isSnow ? "*" : "·",
        color: isSnow ? SNOW : DUST,
        glows: isSnow,
        drifts: true,
      });
    }
  }

  /* It hangs still in the air. The player falls past it, and that shows how fast. */
  private addFallingDust({ player }: Game, seconds: number) {
    this.rush = Math.max(this.rush, 0.8);
    const count = Math.ceil(seconds * FALLING_DUST_PER_SECOND);
    for (let index = 0; index < count; index++) {
      const angle = Math.random() * TURN;
      const distance = randomBetween(0.5, 2.5);
      this.particles.push({
        x: player.x + Math.cos(angle) * distance,
        y: player.y + Math.sin(angle) * distance,
        height: player.z - randomBetween(0, 4),
        speedX: 0,
        speedY: 0,
        speedUp: 0,
        timeLeft: 0.8,
        glyph: "│",
        color: FALLING_DUST,
        glows: true,
        drifts: true,
      });
    }
  }

  private updateParticles({ level }: Game, seconds: number) {
    for (const particle of this.particles) {
      particle.timeLeft -= seconds;
      if (!particle.drifts) particle.speedUp -= GRAVITY * seconds;
      particle.x += particle.speedX * seconds;
      particle.y += particle.speedY * seconds;
      particle.height += particle.speedUp * seconds;
      const floor = floorAt(level, particle.x, particle.y) + 0.02;
      if (particle.height < floor) {
        particle.height = floor;
        particle.speedUp *= -0.4;
        particle.speedX *= 0.6;
        particle.speedY *= 0.6;
      }
    }
    this.particles = this.particles.filter((particle) => particle.timeLeft > 0);
  }
}

function torchTarget(game: Game): number {
  if (!isTorchWorking(game)) return 0;
  const nightShift = game.robots.find((robot) => robot.kind === "night");
  /* The last bit of the battery gives less light. */
  const batteryLight = Math.min(1, 0.45 + game.player.battery / 40);
  if (!nightShift) return batteryLight;
  const distance = distanceBetween(nightShift, game.player);
  return batteryLight * Math.max(0.55, Math.min(1, distance / 10));
}
