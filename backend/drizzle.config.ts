import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/adapter/database/schema.ts",
  out: "./migrations",
});
