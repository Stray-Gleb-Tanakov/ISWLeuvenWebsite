import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/* Characters the game's font (self-hosted JetBrains Mono) doesn't have. The browser borrows them from
   another font at a different width, so a row with one in it shifts sideways and straight walls bend
   (measured in the browser: ▯ was 11.3 px against 6.6). Fine in a line of log text; never in a drawing. */
const MISSING = "˙‼‾‿↻⇅≈⏱▣▤▬▭▮▯◠◡◢◣◤◥★☠☻♥♦♪⚔⛔⛨✂✉✎✚✦✹✿";
// the files whose strings are drawn as grids (3D view, sprites, enemy art, the lift, the vent crawl)
const GRID_FILES = ["src/game/raycaster.ts", "src/game/firstperson.ts", "src/game/cameraView.ts", "src/game/darkness.ts", "src/game/combatart.ts", "src/components/LiftRide.tsx", "src/components/VentCrawl.tsx", "src/game/purge/screen.ts", "src/game/purge/walls.ts", "src/game/purge/wallDecorations.ts", "src/game/purge/chanScreen.ts", "src/game/purge/cableView.ts", "src/game/purge/snowView.ts", "src/game/purge/snowParticles.ts", "src/game/purge/liftView.ts", "src/game/purge/busSprite.ts", "src/game/purge/heapSprite.ts", "src/game/purge/beamView.ts", "src/game/purge/propDrawings.ts", "src/game/purge/houseDrawings.ts", "src/game/purge/winterDrawings.ts", "src/game/purge/houseFront.ts", "src/game/purge/streetView.ts", "src/game/purge/houseMap.ts", "src/game/purge/houseView.ts", "src/game/purge/houseRays.ts", "src/game/purge/passageView.ts", "src/game/purge/pipeView.ts", "src/game/purge/basementView.ts", "src/game/purge/basementDrawings.ts", "src/game/purge/boilerHouse.ts", "src/game/purge/frontDoor.ts", "src/game/purge/outsideView.ts", "src/game/purge/wallFurniture.ts", "src/game/purge/scene.ts", "src/game/purge/world.ts", "src/game/purge/effects.ts", "src/game/purge/weaponView.ts", "src/game/purge/mapView.ts", "src/game/purge/sprites.ts", "src/game/purge/clockSprite.ts", "src/game/purge/openingShaft.ts"];

describe("drawings only use characters the font has", () => {
  for (const f of GRID_FILES) {
    it(f, () => {
      const text = readFileSync(resolve(__dirname, "../..", f), "utf8")
        .split("\n").filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*") && !l.trim().startsWith("/*")).join("\n");
      const found = [...new Set([...text].filter((c) => MISSING.includes(c)))];
      expect(found, `${f} draws with ${found.join(" ")}`).toEqual([]);
    });
  }
});
