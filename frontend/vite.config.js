import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "/static/",
  server: {
    proxy: {
      "/api": "http://127.0.0.1:8010",
    },
  },
  // Each flag and each letter is its own file: a visitor only downloads the ones they see.
  build: {
    assetsDir: "",
    assetsInlineLimit: (path) =>
      /\.(svg|woff2?)$/.test(path) ? false : undefined,
  },
  test: {
    include: ["src/**/*.test.{js,jsx}"],
    environment: "jsdom",
    setupFiles: "./src/test-setup.js",
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      include: ["src/**/*.{js,jsx}"],
      exclude: ["src/*.test.jsx", "src/test-setup.js", "src/main.jsx"],
    },
  },
});
