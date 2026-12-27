/* Runs before every test file, see vite.config.ts. In the browser a second thread takes the pictures of the monsters
   (purge/bodiesReady.ts). Tests have no such thread, so without this the game would do it itself, in every single frame. */

class SilentWorker {
  onmessage = null;
  onerror = null;

  postMessage() {}

  terminate() {}
}

if (typeof Worker === "undefined") Object.assign(globalThis, { Worker: SilentWorker });
