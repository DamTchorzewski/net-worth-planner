import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit and property tests of the framework-free engine (engine/**). The Angular tests run
// separately through `ng test`.
export default defineConfig({
  resolve: {
    alias: { "@engine": fileURLToPath(new URL("./engine", import.meta.url)) },
  },
  test: {
    name: "engine",
    include: ["engine/**/*.test.ts"],
    environment: "node",
    passWithNoTests: true,
  },
});
