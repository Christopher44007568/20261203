import { defineConfig } from "vitest/config";

export default defineConfig({
  server: {
    host: "127.0.0.1",
    port: 5217,
    strictPort: false,
  },
  preview: {
    host: "127.0.0.1",
    port: 5218,
    strictPort: false,
  },
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
  },
});
