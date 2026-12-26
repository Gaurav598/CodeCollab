import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import fs from "fs";
import path from "path";

const localReact = path.resolve(__dirname, "node_modules/react");
const localReactDom = path.resolve(__dirname, "node_modules/react-dom");

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    include: ["__tests__/**/*.test.{ts,tsx}"],
    exclude: ["e2e/**", "node_modules/**", ".next/**"],
  },
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: {
      "@": path.resolve(__dirname, "."),
      ...(fs.existsSync(localReact) ? { react: localReact } : {}),
      ...(fs.existsSync(localReactDom) ? { "react-dom": localReactDom } : {}),
    },
  },
});
