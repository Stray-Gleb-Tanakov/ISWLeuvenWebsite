/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import { configDefaults } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    // Not 8080: VMware listens there too and never answers, so the page would load forever
    port: 5173,
    strictPort: true,
    hmr: {
      overlay: false,
    },
    proxy: {
      // members-api runs on 3001 locally (PORT=3001 npm --prefix members-api run dev)
      "/api/members": "http://localhost:3001",
      // door-api runs on 3002 locally (PORT=3002 npm --prefix door-api run dev)
      "/api/door": "http://localhost:3002",
      "/api": "http://localhost:3000",
    },
    // Same as nginx.conf in production, so the header flag also works locally
    headers: {
      "X-ISW-Flag": "ISW{H34D3R_HUNT3R}",
    },
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  // the APIs have their own tests (node's runner: npm --prefix food-api test)
  test: {
    setupFiles: ["src/game/testWorker.ts"],
    testTimeout: 20_000, // some tests play whole games; 5 s was too tight on a busy machine
    // .claude can hold whole copies of this project, with the same tests
    exclude: [...configDefaults.exclude, ".claude/**", "food-api/**", "members-api/**", "door-api/**"],
  },
}));
