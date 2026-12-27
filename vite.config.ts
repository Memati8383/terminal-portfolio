import { defineConfig } from "vite";

// Relative base keeps assets and links working on GitHub Pages subpaths
// (e.g. /terminal-portfolio/) and on a custom root domain alike.
export default defineConfig({
  base: "./",
});
