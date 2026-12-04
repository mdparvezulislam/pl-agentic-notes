import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /**
   * The AI SDK v7 pulls in `@ai-sdk/gateway` → `@vercel/oidc`, a CJS-only
   * package that the vinext RSC dev transform cannot convert. Keeping these
   * server-only packages external avoids the `__cjs_module_runner_transform`
   * crash in dev; production builds already externalise them.
   */
  serverExternalPackages: ["@ai-sdk/gateway", "@vercel/oidc"],
};

export default nextConfig;
