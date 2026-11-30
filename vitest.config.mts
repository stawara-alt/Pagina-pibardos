import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.ts"],
    // Los cálculos no pueden depender de la zona horaria de la máquina:
    // los tests corren con una zona bien distinta a la de Argentina a propósito.
    env: { TZ: "Asia/Tokyo" },
  },
});
