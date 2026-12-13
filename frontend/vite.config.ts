import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { API_PATH_PREFIX } from "../contract/src/paths";
import { findFreePort } from "./scripts/freePort";

const DEV_SERVER_PORT_ENVIRONMENT_VARIABLE = "FRONTEND_DEV_PORT";
const API_ORIGIN_ENVIRONMENT_VARIABLE = "API_ORIGIN";

async function findDevServerPort(command: string): Promise<number | undefined> {
  return command === "serve" ? await findFreePort() : undefined;
}

async function resolveDevServerPort(command: string): Promise<number | undefined> {
  const specifiedPort = process.env[DEV_SERVER_PORT_ENVIRONMENT_VARIABLE];
  if (specifiedPort === undefined) return await findDevServerPort(command);
  const port = Number(specifiedPort);
  if (Number.isInteger(port) && port > 0) return port;
  console.warn(`環境変数 ${DEV_SERVER_PORT_ENVIRONMENT_VARIABLE} が正の整数ではないため、空いているポートを選ぶ`, {
    value: specifiedPort,
  });
  return await findDevServerPort(command);
}

export default defineConfig(async ({ command }) => {
  const apiOrigin = process.env[API_ORIGIN_ENVIRONMENT_VARIABLE];
  return {
    plugins: [react()],
    server: {
      port: await resolveDevServerPort(command),
      strictPort: true,
      proxy: apiOrigin ? { [API_PATH_PREFIX]: apiOrigin } : undefined,
    },
  };
});
