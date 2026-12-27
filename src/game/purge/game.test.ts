import { describe, expect, it } from "vitest";
import { makeNoise } from "./awareness";
import { ARENA, FLOOR_COUNT, HEAL_AMOUNT, NEXUS_FLOOR, ROBOTS, UPGRADES } from "./config";
import { damagePlayer, damageRobot } from "./damage";
import { enterFloor } from "./floors";
import { chooseUpgrade, createGame, updateGame } from "./game";
import { countStepsFrom, countStepsTo, stepsAt } from "./geometry";
import { HELPDESK_FLOOR } from "./helpdeskConfig";
import { floorAt, isSolid, setTile } from "./level";
import { moveMetalDoor } from "./metalDoors";
import { eyesOf } from "./player";
import { TestPlayer } from "./testPlayer";
import {
  addRobot,
  aimAndFire,
  blow,
  createEmptyRoom,
  FRAME,
  hold,
  placeBlock,
  press,
  swing,
  unaware,
} from "./testRoom";
import { placeForRider } from "./testPlayerStoreys";
import type { Game, Input, Point, UpgradeId } from "./types";

describe("floors", () => {
  it("can be walked from the start to every fuse, locker, robot and the lift", () => {
    for (let seed = 1; seed <= 10; seed++) {
      for (let floor = 0; floor < FLOOR_COUNT; floor++) {
        const game = createGame(seed * 71, floor);
        /* One fuse can be behind metal doors, which the player opens on a terminal. */
        for (const door of game.level.metalDoors) moveMetalDoor(game, door, true);
        hold(game, {}, 1.5);
        const steps = countStepsTo(game.level, game.player);
        const stepsTo = (point: Point) => stepsAt(game.level, steps, point);
        const stepsFrom = countStepsFrom(game.level, game.player);
        /* On the first floor they are in boxes on the wall, and on the second in somebody's belly. */
        const boxes = game.props.filter(({ kind }) => kind === "fuseBox");
        const inFront = boxes.map(({ x, y, angle = 0 }) => ({
          x: x + Math.cos(angle) * 0.42,
          y: y + Math.sin(angle) * 0.42,
        }));
        const guests = game.robots.filter(({ belly }) => belly === "fuse");
        /* On the fourth one of them is in the lift that never stops. */
        const onTop = game.props.filter(({ kind }) => kind === "rider").map(() => placeForRider(game)!);
        const fuses = [...game.items.filter((item) => item.kind === "fuse"), ...inFront, ...guests, ...onTop];

        expect(isSolid(game.level, game.player.x, game.player.y)).toBe(false);
        /* On the helpdesk both lifts are in the same lobby, and only the fuses are far away. */
        const isFar = floor !== HELPDESK_FLOOR;
        expect(stepsTo(game.exit), `lift, seed ${seed} floor ${floor}`).toBeGreaterThan(isFar ? 10 : 2);
        expect(fuses).toHaveLength(game.fusesNeeded);
        for (const fuse of fuses) {
          expect(stepsTo(fuse)).toBeGreaterThan(8);
          expect(stepsAt(game.level, stepsFrom, fuse)).toBeGreaterThan(8);
        }
        expect(game.lockers.length).toBeGreaterThan(2);
        for (const locker of game.lockers) expect(stepsTo(locker)).toBeGreaterThan(0);
        for (const robot of game.robots) {
          expect(isSolid(game.level, robot.x, robot.y)).toBe(false);
        }
      }
    }
  });

  it("are the same for the same seed", () => {
    const first = createGame(5);
    const second = createGame(5);
    hold(first, { forward: 1, attack: true }, 2);
    hold(second, { forward: 1, attack: true }, 2);
    expect(first.player).toEqual(second.player);
    expect(first.robots).toEqual(second.robots);
  });

  it("need every fuse before the lift works, and offer three upgrades in it", () => {
    const game = createEmptyRoom();
    game.fusesNeeded = 2;
    game.fusesFound = 1;
    game.exit = { x: 10, y: 5 };
    game.items = [{ id: 1, kind: "fuse", x: 7.5, y: 5.5 }];

    hold(game, { forward: 1 }, 0.3);
    expect(game.liftPowered).toBe(false);
    hold(game, { forward: 1 }, 3);
    expect(game.liftPowered).toBe(true);
    expect(game.status).toBe("choosingUpgrade");
    expect(new Set(game.upgradeChoices).size).toBe(3);

    const upgrade = game.upgradeChoices[1];
    chooseUpgrade(game, upgrade);
    expect(game.status).toBe("playing");
    /* That lift gets stuck: see stuckLift.test.ts. */
    expect(game.special).toBe("lift");
    expect(game.player.upgrades).toEqual([upgrade]);
  });

  it("end in a closed chamber with room for the player and NEXUS", () => {
    const widths = new Set(ARENA.map((row) => row.length));
    expect(widths.size).toBe(1);
    const game = createGame(1, NEXUS_FLOOR);
    expect(isSolid(game.level, game.player.x, game.player.y)).toBe(false);
    expect(game.robots[0].kind).toBe("nexus");
  });
});

describe("moving", () => {
  it("never goes through walls, not even when running", () => {
    const game = createEmptyRoom();
    for (let frame = 0; frame < 600; frame++) {
      const sideways = Math.sin(frame / 9);
      press(game, { forward: 1, sideways, turn: 0.03, run: true });
      expect(isSolid(game.level, game.player.x, game.player.y)).toBe(false);
    }
  });

  it("is slower while sneaking", () => {
    const distanceWith = (input: Partial<Input>) => {
      const game = createEmptyRoom();
      hold(game, { forward: 1, ...input }, 1);
      return game.player.x;
    };
    expect(distanceWith({ crouch: true })).toBeLessThan(distanceWith({}));
  });

  it("walks up stairs, but needs a jump for a table and can't get onto a high ledge", () => {
    const walkInto = (heights: number[], jump: boolean) => {
      const game = createEmptyRoom();
      heights.forEach((height, index) => {
        for (let y = 1; y < 10; y++) placeBlock(game.level, 8 + index, y, height);
      });
      hold(game, { forward: 1 }, 0.9);
      for (let frame = 0; frame < 110; frame++) press(game, { forward: 1, jump: jump && frame === 1 });
      return game.player;
    };
    expect(walkInto([0.3, 0.6, 0.9, 0.9, 0.9, 0.9], false).z).toBeCloseTo(0.9);
    expect(walkInto([0.5, 0.5, 0.5, 0.5, 0.5, 0.5], false).z).toBe(0);
    expect(walkInto([0.5, 0.5, 0.5, 0.5, 0.5, 0.5], true).z).toBeCloseTo(0.5);
    expect(walkInto([2, 2, 2, 2, 2, 2], true).x).toBeLessThan(8);
  });

  it("falls off a ledge and lands", () => {
    const game = createEmptyRoom();
    for (let x = 1; x < 8; x++) placeBlock(game.level, x, 5, 1.5);
    game.player.z = 1.5;
    hold(game, { forward: 1 }, 2.4);
    expect(game.player.z).toBe(0);
    expect(game.player.isOnGround).toBe(true);
    expect(game.events.some((event) => event.type === "landed")).toBe(true);
  });

  it("rides a lift up, and the lift comes back down when it's empty", () => {
    const game = createEmptyRoom();
    const tiles = [{ x: 5, y: 5 }];
    game.level.lifts = [{ tiles, low: 0, high: 2.5, state: "low", waitTime: 0.1 }];
    hold(game, {}, 3);
    expect(game.player.z).toBeCloseTo(2.5);
    hold(game, { forward: 1 }, 2);
    expect(game.player.z).toBe(0);
    hold(game, {}, 8);
    expect(floorAt(game.level, 5, 5)).toBe(0);
  });
});

describe("sneaking", () => {
  function isNoticed(input: Partial<Input>, facing: number, distance: number, torchOn: boolean) {
    const game = createEmptyRoom();
    const robot = addRobot(game, "drone", 5.5 + distance, 5.5, { ...unaware, facing });
    game.player.torchOn = torchOn;
    hold(game, input, 1);
    return robot.awareness === "hunting";
  }

  it("is easier without a torch, and behind a robot's back", () => {
    expect(isNoticed({}, Math.PI, 8, true)).toBe(true);
    expect(isNoticed({}, Math.PI, 8, false)).toBe(false);
    expect(isNoticed({}, 0, 8, true)).toBe(false);
  });

  it("fails when running, works when crouching", () => {
    expect(isNoticed({ forward: 1, run: true }, 0, 5, false)).toBe(true);
    expect(isNoticed({ forward: 1, crouch: true }, 0, 4, false)).toBe(false);
  });

  it("makes one swing enough, but only if the robot hasn't noticed", () => {
    const surprised = createEmptyRoom();
    addRobot(surprised, "walker", 6.7, 5.5, unaware);
    swing(surprised);
    expect(surprised.robots).toHaveLength(0);
    expect(surprised.silentKills).toBe(1);

    const alert = createEmptyRoom();
    addRobot(alert, "walker", 6.7, 5.5);
    swing(alert);
    expect(alert.robots).toHaveLength(1);
  });

  it("ends with a loud noise, until the robot loses the player again", () => {
    const game = createEmptyRoom();
    const robot = addRobot(game, "drone", 14.5, 5.5, unaware);
    makeNoise(game, game.player, 13);
    expect(robot.awareness).toBe("hunting");

    for (let y = 1; y < 10; y++) setTile(game.level, 9, y, "#");
    hold(game, {}, 9);
    expect(robot.awareness).not.toBe("hunting");
  });
});

describe("weapons", () => {
  it("cutter hits what's in front and not what's behind, and hardest from above", () => {
    const damageOf = (strike: (game: Game) => void) => {
      const game = createEmptyRoom();
      const front = addRobot(game, "walker", 6.6, 5.5);
      const back = addRobot(game, "walker", 4.4, 5.5);
      strike(game);
      expect(back.health).toBe(back.maxHealth);
      return front.maxHealth - front.health;
    };
    expect(damageOf(swing)).toBeGreaterThan(0);
    expect(damageOf(blow)).toBeGreaterThan(damageOf(swing) * 2);
  });

  it("cutter sends shots back", () => {
    const game = createEmptyRoom();
    addRobot(game, "sweeper", 9.5, 5.5);
    game.shots.push({
      id: 1,
      kind: "bolt",
      x: 8.7,
      y: 5.5,
      z: 0.4,
      speedX: -7,
      speedY: 0,
      speedZ: 0,
      damage: 9,
      radius: 0.1,
      fromPlayer: false,
      timeLeft: 5,
      bouncesLeft: 0,
    });
    /* It has to be on its way when the blade comes around. */
    swing(game);
    expect(game.events.some(({ type }) => type === "reflect")).toBe(true);
    hold(game, {}, 0.5);
    expect(game.robots).toHaveLength(0);
    expect(game.player.health).toBe(100);
  });

  it("shredder is strongest up close, and there is nothing in it after the second shot", () => {
    const shootFrom = (distance: number) => {
      const game = createEmptyRoom();
      const target = addRobot(game, "walker", 5.5 + distance, 5.5);
      game.player.weapons.push("shredder");
      game.player.weapon = "shredder";
      game.player.ammo.toner = 0;
      game.player.hands.loaded.toner = 1;
      aimAndFire(game);
      return { game, damage: target.maxHealth - target.health };
    };
    const near = shootFrom(1.5);
    expect(near.damage).toBeGreaterThan(shootFrom(13).damage * 2);
    aimAndFire(near.game);
    expect(near.game.events.filter(({ type }) => type === "shoot")).toHaveLength(1);
    expect(near.game.events.some(({ type }) => type === "outOfAmmo")).toBe(true);
  });

  it("ping hits harder after a bounce", () => {
    const damageAt = (angle: number) => {
      const game = createEmptyRoom();
      const target = addRobot(game, "walker", 5.5, 8.5, { health: 9999, maxHealth: 9999 });
      Object.assign(game.player, { weapon: "ping", weapons: ["cutter", "ping"], angle });
      game.player.hands.loaded.pings = 1;
      aimAndFire(game);
      hold(game, { raise: true }, 2.5);
      return target.maxHealth - target.health;
    };
    const straight = damageAt(Math.PI / 2);
    expect(straight).toBeGreaterThan(100);
    expect(damageAt(-Math.PI / 2)).toBeGreaterThan(straight);
  });

  it("sudo stops everybody for a moment, breaks nobody, and works once per floor", () => {
    const game = createEmptyRoom();
    const robots = [
      addRobot(game, "walker", 9, 5.5, { stunTime: 0 }),
      addRobot(game, "drone", 9, 3.5, { stunTime: 0 }),
    ];
    press(game, { sudo: true });
    expect(game.kills).toBe(0);
    for (const robot of robots) expect(robot.stunTime).toBeGreaterThan(3);
    expect(game.player.sudoReady).toBe(false);
    enterFloor(game, 1);
    expect(game.player.sudoReady).toBe(true);
  });
});

describe("aiming up and down", () => {
  it("matters: the same shot misses something on a ledge until the player looks up", () => {
    const shootAt = (pitch: number) => {
      const game = createEmptyRoom();
      for (let y = 1; y < 10; y++) placeBlock(game.level, 10, y, 2);
      const target = addRobot(game, "walker", 10.5, 5.5);
      game.player.weapon = "stapler";
      game.player.pitch = pitch;
      aimAndFire(game);
      return target.maxHealth - target.health;
    };
    expect(shootAt(0)).toBe(0);
    expect(shootAt(0.38)).toBeGreaterThan(0);
  });

  it("hides the player behind a table when they crouch", () => {
    const game = createEmptyRoom();
    for (let y = 1; y < 10; y++) placeBlock(game.level, 7, y, 0.5);
    const robot = addRobot(game, "sweeper", 12.5, 5.5, { ...unaware, facing: Math.PI });
    hold(game, { crouch: true }, 1.5);
    expect(robot.awareness).not.toBe("hunting");
  });
});

describe("security cameras", () => {
  function addCamera(game: Game) {
    game.cameras.push({
      id: 1, x: 11.5, y: 5.5, z: 1.45, baseAngle: Math.PI, angle: Math.PI,
      watchTime: 0, cooldown: 0, isBroken: false,
    });
    return game.cameras[0];
  }

  it("call every robot nearby when they see the player for too long", () => {
    const game = createEmptyRoom();
    addCamera(game);
    const robot = addRobot(game, "walker", 18.5, 8.5, { awareness: "asleep", facing: 0 });
    hold(game, {}, 0.4);
    expect(robot.awareness).toBe("asleep");
    hold(game, {}, 1.5);
    expect(robot.awareness).toBe("hunting");
    expect(game.events.some((event) => event.type === "alarm")).toBe(true);
  });

  it("break when the player shoots them", () => {
    const game = createEmptyRoom();
    const camera = addCamera(game);
    game.player.weapon = "stapler";
    camera.cooldown = 99;
    aimAndFire(game);
    expect(camera.isBroken).toBe(false);

    const eyes = eyesOf(game.player);
    hold(game, {}, 1);
    game.player.pitch = (camera.z - eyes.z) / (camera.x - eyes.x);
    aimAndFire(game);
    expect(camera.isBroken).toBe(true);
    hold(game, {}, 3);
    expect(game.events.some((event) => event.type === "alarm")).toBe(false);
  });
});

describe("lockers", () => {
  it("give what's inside, or let a sweeper out", () => {
    const game = createEmptyRoom();
    game.player.health = 50;
    game.lockers = [{ x: 6.5, y: 5.5, open: false, content: "heal" }];
    press(game, { use: true });
    expect(game.player.health).toBe(50 + HEAL_AMOUNT);
    expect(game.lockers[0].open).toBe(true);

    game.lockers = [{ x: 6.5, y: 5.5, open: false, content: "sweeper" }];
    press(game, {});
    press(game, { use: true });
    expect(game.robots.map((robot) => robot.kind)).toEqual(["sweeper"]);
  });
});

describe("robots", () => {
  it("sweeper beeps before it explodes, and takes others with it", () => {
    const game = createEmptyRoom();
    addRobot(game, "sweeper", 6.4, 5.5, { stunTime: 0 });
    addRobot(game, "sweeper", 7.2, 5.5, { stunTime: 0 });
    press(game, {});
    expect(game.events.some((event) => event.type === "sweeperBeeps")).toBe(true);
    expect(game.player.health).toBe(100);
    hold(game, {}, 0.8);
    expect(game.player.health).toBeLessThan(100);
    expect(game.robots).toHaveLength(0);
  });

  it("Night Shift only moves while the player looks away, and can't be destroyed", () => {
    const game = createEmptyRoom();
    const nightShift = addRobot(game, "night", 11.5, 5.5, { stunTime: 0, cooldown: 0 });
    hold(game, {}, 2);
    expect(nightShift.x).toBe(11.5);
    damageRobot(game, nightShift, 1e6, "blade", game.player);
    expect(game.robots).toHaveLength(1);

    game.player.angle = Math.PI;
    hold(game, {}, 1.2);
    expect(nightShift.x).toBeLessThan(11);
    game.player.angle = 0;
    press(game, {});
    const positionWhenSeen = nightShift.x;
    hold(game, {}, 1);
    expect(nightShift.x).toBe(positionWhenSeen);

    game.player.angle = Math.PI;
    hold(game, {}, 4);
    expect(game.player.health).toBeLessThan(100);
    expect(game.robots).toHaveLength(0);
    expect(game.nightShiftArrivesAt).toBeGreaterThan(game.time + 10);
  });

  it("Night Shift only comes to whoever takes the first fuse of the first floor", () => {
    const visits = (floor: number) => {
      const game = createGame(8, floor);
      Object.assign(game, { robots: [], iceArrivesAt: Infinity, nextAmbushAt: Infinity });
      game.items = [{ id: 1, kind: "fuse", x: game.player.x, y: game.player.y }];
      hold(game, {}, 60);
      return game.events.some(({ type }) => type === "nightShiftArrives");
    };
    expect(visits(0)).toBe(true);
    expect(visits(2)).toBe(false);
    expect(visits(4)).toBe(false);
  });
});

describe("upgrades", () => {
  it("change the blade, damage taken and health", () => {
    const bladeDamage = (upgrades: UpgradeId[]) => {
      const game = createEmptyRoom();
      const target = addRobot(game, "walker", 6.6, 5.5);
      game.player.upgrades = upgrades;
      swing(game);
      return target.maxHealth - target.health;
    };
    expect(bladeDamage(["whetstone"])).toBeGreaterThan(bladeDamage([]));

    const healthAfterHit = (upgrades: UpgradeId[]) => {
      const game = createEmptyRoom();
      game.player.upgrades = upgrades;
      damagePlayer(game, 50, { x: 0, y: 0 }, "test");
      return game.player.health;
    };
    expect(healthAfterHit(["vest"])).toBeGreaterThan(healthAfterHit([]));

    const game = createEmptyRoom();
    game.status = "choosingUpgrade";
    game.upgradeChoices = ["coffee"];
    chooseUpgrade(game, "coffee");
    expect(game.player.maxHealth).toBe(140);
  });

  it("are enough to offer three in every lift", () => {
    expect(Object.keys(UPGRADES).length).toBeGreaterThanOrEqual(FLOOR_COUNT + 2);
  });
});

describe("a whole run, played by the test player", () => {
  /* In one place. Between two floors there can be a few of them. */
  const LONGEST_STAY = 500;
  /* Survives falling into the void: it's put back on the edge. */
  const IMMORTAL = 1_000_000;

  /* Playing takes long. Without a break now and then the test runner thinks it has crashed. */
  const STEPS_BETWEEN_BREAKS = 4000;
  const takeBreak = () => new Promise((resolve) => setTimeout(resolve));

  async function playRun(seed: number, canDie: boolean) {
    const game = createGame(seed);
    const testPlayer = new TestPlayer();
    const floorTimes: number[] = [];
    let { floor } = game;
    let floorStart = 0;
    let special = game.special;
    let placeStart = 0;
    let steps = 0;
    if (!canDie) game.player.health = IMMORTAL;

    while (game.status === "playing" || game.status === "choosingUpgrade") {
      updateGame(game, testPlayer.play(game, FRAME), FRAME);
      if (++steps % STEPS_BETWEEN_BREAKS === 0) await takeBreak();
      if (!canDie) game.player.health = IMMORTAL;
      game.events = [];
      if (game.floor !== floor) {
        floorTimes.push(Math.round(game.time - floorStart));
        floorStart = game.time;
        placeStart = game.time;
        floor = game.floor;
      }
      if (game.special !== special) placeStart = game.time;
      special = game.special;
      if (game.time - placeStart > LONGEST_STAY) {
        const place = special ?? `floor ${floor + 1}`;
        throw new Error(`stuck in ${place}, going to ${testPlayer.goalId}`);
      }
    }
    return { game, floorTimes };
  }

  it("can always be finished", async () => {
    for (const seed of [22, 44]) {
      const { game, floorTimes } = await playRun(seed, false);
      console.log(`seed ${seed}: ${floorTimes.join("/")} s, ${game.kills} kills`);
      expect(game.status).toBe("won");
      expect(game.ending).toBe("home");
      /* All the way down, and all the way back up. */
      expect(floorTimes).toHaveLength(FLOOR_COUNT * 2);
    }
  }, 120_000);

  it("is harsh, but the first floor can be survived", async () => {
    const games: Game[] = [];
    for (let run = 0; run < 16; run++) games.push((await playRun(1000 + run * 7, true)).game);
    const results = games.map((game) => game.killer ?? "WON");
    const placeOf = (game: Game) => `${game.floor + 1}${game.special ? ` ${game.special}` : ""}`;
    console.log(games.map((game, index) => `${placeOf(game)}: ${results[index]}`).join(", "));
    /* Whoever wins ends up on the first floor again. */
    const pastFirstFloor = games.filter((game) => game.floor > 0 || game.wayUp !== null);
    const wins = games.filter((game) => game.status === "won");
    expect(pastFirstFloor.length).toBeGreaterThanOrEqual(9);
    expect(wins.length).toBeLessThanOrEqual(3);
  }, 120_000);
});

it("every robot has a health, a size and a name", () => {
  for (const robot of Object.values(ROBOTS)) {
    expect(robot.health).toBeGreaterThan(0);
    expect(robot.radius).toBeGreaterThan(0);
    expect(robot.name).not.toBe("");
  }
});
