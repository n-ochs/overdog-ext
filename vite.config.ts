import path from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2022",
    minify: false,
    rollupOptions: {
      input: {
        background: path.resolve(__dirname, "src/background/index.ts"),
        popup: path.resolve(__dirname, "popup.html"),
        content: path.resolve(__dirname, "src/content/draft.ts"),
        inject: path.resolve(__dirname, "src/content/inject.ts"),
      },
      output: {
        entryFileNames(chunkInfo) {
          if (chunkInfo.name === "background") return "background.js";
          if (chunkInfo.name === "content") return "content.js";
          if (chunkInfo.name === "inject") return "inject.js";
          return "assets/[name]-[hash].js";
        },
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name][extname]",
      },
    },
  },
  publicDir: "public",
});
