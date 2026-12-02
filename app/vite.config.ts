import vinext from "vinext";
import { defineConfig } from "vite";
import { configureToolEnvironment } from "./scripts/tool-environment.mjs";

const LOCAL_DATABASE_ID = "11111111-1111-4000-8000-111111111111";
const sharedLocalDataPath = process.env.CHUEOK_PORTAL_DATA_DIR;

const localBindingConfig = {
  main: "./worker/index.ts",
  compatibility_flags: ["nodejs_compat"],
  d1_databases: [
    {
      binding: "DB",
      database_name: "chueok-guild-d1",
      database_id: LOCAL_DATABASE_ID,
    },
  ],
};

export default defineConfig(async () => {
  configureToolEnvironment(process.cwd());
  const { cloudflare } = await import("@cloudflare/vite-plugin");

  return {
    server: {
      host: "127.0.0.1",
      port: 5180,
      allowedHosts: [".trycloudflare.com"],
    },
    plugins: [
      vinext(),
      cloudflare({
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        inspectorPort: false,
        ...(sharedLocalDataPath
          ? { persistState: { path: sharedLocalDataPath } }
          : {}),
        config: {
          ...localBindingConfig,
        },
      }),
    ],
  };
});
