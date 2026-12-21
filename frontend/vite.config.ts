import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { API_PATH_PREFIX } from "../contract/src/paths";
import { findFreePort } from "./scripts/freePort";

const API_ORIGIN_ENVIRONMENT_VARIABLE = "API_ORIGIN";

export default defineConfig(async ({ command }) => {
  const apiOrigin = process.env[API_ORIGIN_ENVIRONMENT_VARIABLE];
  return {
    plugins: [react()],
    server: {
      port: command === "serve" ? await findFreePort() : undefined,
      strictPort: true,
      proxy: apiOrigin ? { [API_PATH_PREFIX]: apiOrigin } : undefined,
    },
  };
});
