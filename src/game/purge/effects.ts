/* Sparks, screen shake and other things that only exist on the screen. */

import { PLAYER, TURN } from "./config";
import { distanceBetween } from "./geometry";
import { ceilingAt, floorAt, isSolid } from "./level";
import { eyesOf } from "./player";
import { isTorchWorking } from "./torch";
import type { Color } from "./screen";
import { ROBOT_SPRITES } from "./sprites";
import type { Game, GameEvent, Point, WeaponId } from "./types";

const MAX_PARTICLES = 500;
const BRICK: Color = [186, 86, 58];
const GRAVITY = 9;
const AMBIENT_SPARKS_PER_SECOND = 0.7;

const SPARK: Color = [255, 196, 90];
const FIRE: Color = [255, 150, 60];
const SMOKE: Color = [110, 100, 96];
const STEEL_SPARK: Color = [220, 236, 255];
const DUST: Color = [220, 200, 150];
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
}

interface Burst {
  count: number;
  speed: number;
  color: Color;
  glyphs: string;
  glows: boolean;
  duration: number;
}

/* Most values go from 1 (just happened) back to 0. */
export class Effects {
  particles: Particle[] = [];
  shake = 0;
  recoil = 0;
  muzzleFlash = 0;
  hitMarker = 0;
  hurt = 0;
  hurtAngle = 0;
  sudoGlow = 0;
  swingCombo = 1;
  timeSinceSwing = Infinity;
  walkCycle = 0;
  /* The weapon on screen, and how far it is raised. Lags behind when the player switches. */
  shownWeapon: WeaponId = "cutter";
  weaponRaised = 1;
  /* How brightly the torch shines, 0 to 1. */
  torch = 1;
  /* The height of the player's eyes. Follows them smoothly up stairs. */
  eyeHeight: number = PLAYER.eyeHeight;
  landing = 0;
  dashBlur = 0;

  /* With reducedMotion the picture doesn't shake or sway. */
  constructor(public reducedMotion = false) {}

  react(events: GameEvent[]) {
    for (const event of events) this.reactTo(event);
  }

  private reactTo(event: GameEvent) {
    switch (event.type) {
      case "swing":
        this.timeSinceSwing = 0;
        this.swingCombo = event.combo;
        break;
      case "shoot":
        this.muzzleFlash = 1;
        this.recoil = event.weapon === "stapler" ? 0.45 : 1.3;
        if (event.weapon === "shredder") this.addShake(0.6);
        break;
      case "robotHit": {
        this.hitMarker = 1;
        const count = Math.min(10, 2 + event.damage / 14);
        this.addSparks(event, event.height, count, SPARK);
        break;
      }
      case "robotKilled": {
        const { color } = ROBOT_SPRITES[event.kind];
        const count = event.kind === "walker" ? 40 : 22;
        const debris = { glyphs: "#%@▓■xo", glows: false, duration: 1.3 };
        this.addBurst(event, event.height, { count, speed: 4.2, color, ...debris });
        this.addSparks(event, event.height, 14, SPARK);
        this.addShake(0.35);
        break;
      }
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
        break;
      case "cameraBroken": {
        const parts = { glyphs: "#%■xo", glows: false, duration: 1.2 };
        this.addBurst(event, event.height, { count: 16, speed: 3, color: SMOKE, ...parts });
        this.addSparks(event, event.height, 18, SPARK);
        this.hitMarker = 1;
        break;
      }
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
      case "beamFires":
        this.muzzleFlash = Math.max(this.muzzleFlash, 0.5);
        break;
      case "dash":
        this.dashBlur = 1;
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

  private addExplosion(position: Point, height: number) {
    const fire = { glyphs: "█▓▒*", glows: true, duration: 0.55 };
    const smoke = { glyphs: "▒░", glows: false, duration: 1.2 };
    this.addBurst(position, height, { count: 50, speed: 6, color: FIRE, ...fire });
    this.addBurst(position, height, { count: 20, speed: 2, color: SMOKE, ...smoke });
    this.addShake(1.2);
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
    this.recoil = fade(this.recoil, 5);
    this.muzzleFlash = fade(this.muzzleFlash, 8);
    this.hitMarker = fade(this.hitMarker, 6);
    this.hurt = fade(this.hurt, 0.9);
    this.sudoGlow = fade(this.sudoGlow, 1.4);
    this.landing = fade(this.landing, 5);
    this.dashBlur = fade(this.dashBlur, 4);
    this.timeSinceSwing += seconds;

    const { player } = game;
    const speed = player.isOnGround ? Math.hypot(player.speedX, player.speedY) : 0;
    this.walkCycle += speed * seconds * 1.5;
    this.updateShownWeapon(player.weapon, seconds);
    this.updateTorch(game, seconds);
    this.updateEyeHeight(game, seconds);
    this.addAmbientSparks(game, seconds);
    this.updateParticles(game, seconds);
  }

  private updateShownWeapon(weapon: WeaponId, seconds: number) {
    if (weapon === this.shownWeapon) {
      this.weaponRaised = Math.min(1, this.weaponRaised + seconds * 7);
      return;
    }
    this.weaponRaised = Math.max(0, this.weaponRaised - seconds * 9);
    if (this.weaponRaised === 0) this.shownWeapon = weapon;
  }

  /* The torch fades slowly instead of flickering. It gets weaker as the Night Shift comes closer. */
  private updateTorch(game: Game, seconds: number) {
    const target = torchTarget(game);
    const maxChange = seconds * 2.2;
    const change = target - this.torch;
    this.torch += Math.max(-maxChange, Math.min(maxChange, change));
  }

  private updateEyeHeight(game: Game, seconds: number) {
    const target = eyesOf(game.player).z;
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

  private updateParticles({ level }: Game, seconds: number) {
    for (const particle of this.particles) {
      particle.timeLeft -= seconds;
      particle.speedUp -= GRAVITY * seconds;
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

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}
