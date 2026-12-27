/* Clouds and dirt for everything that somebody sees from very close up. */

function chanceAt(x: number, y: number, z: number): number {
  let hash = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  hash = Math.imul(hash ^ (hash >>> 13), 1103515245);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

/* From 0 to 1, slow at both ends. */
export const soft = (share: number): number => share * share * (3 - 2 * share);

/* Clouds without any pattern, from 0 to 1. One cloud is one long. */
export function cloudAt(x: number, y: number, z: number): number {
  const left = Math.floor(x);
  const front = Math.floor(y);
  const low = Math.floor(z);
  const across = soft(x - left);
  const deep = soft(y - front);
  const below = levelAt(left, front, low, across, deep);
  return below + (levelAt(left, front, low + 1, across, deep) - below) * soft(z - low);
}

/* In between four corners. */
function levelAt(left: number, front: number, height: number, across: number, deep: number): number {
  const nearLeft = chanceAt(left, front, height);
  const near = nearLeft + (chanceAt(left + 1, front, height) - nearLeft) * across;
  const farLeft = chanceAt(left, front + 1, height);
  const far = farLeft + (chanceAt(left + 1, front + 1, height) - farLeft) * across;
  return near + (far - near) * deep;
}

/* Big patches with small ones in them. */
export const dirtAt = (x: number, y: number, z: number, size: number): number => {
  return cloudAt(x * size, y * size, z * size) * 0.62 + cloudAt(x * size * 3.7, y * size * 3.7, z * size * 3.7) * 0.38;
};
