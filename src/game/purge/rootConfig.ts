/* ROOT. Something in the greenhouse has grown out of a server, and it has access to everything. Distances in tiles,
   times in seconds. */

export const ROOT = {
  count: 3,
  /* It can't see anybody, and it can't hear anything. It only knows where the light is. */
  findsLightWithin: 12,
  feelsWithin: 0.85,
  /* A shot is a very bright light. */
  findsFlashWithin: 16,
  remembersFor: 2.6,
  searchesFor: 5,
  speed: 1.62,
  speedHome: 0.75,
  /* It never stops, but it doesn't glide either. */
  stepsPerSecond: 1.3,
  turns: 2.1,
  swingsWithin: 1.05,
  reach: 1.25,
  windup: 0.62,
  damage: 26,
  /* What it is really after. */
  drinks: 38,
  push: 1.2,
  pause: 1.5,
  /* Staples don't bother a plant, and a shredder does. */
  staples: 0.3,
  shreds: 1.5,
  size: 0.86,
};
