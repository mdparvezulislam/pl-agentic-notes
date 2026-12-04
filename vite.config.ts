import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import vinext from "vinext";

/**
 * Deployment targets:
 *  - Default (`vite dev` / `vite build`): Cloudflare-native vinext output.
 *  - Vercel (`VERCEL=1` in CI or `NITRO_PRESET=vercel` locally): vinext runs on
 *    Nitro, which emits the Vercel Build Output API (`.vercel/output`).
 */
const useNitro = Boolean(process.env.VERCEL) || process.env.NITRO_PRESET === "vercel";

const plugins = [vinext()];
if (useNitro) {
  const { nitro } = await import("nitro/vite");
  plugins.push(nitro());
}

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  plugins,
});
