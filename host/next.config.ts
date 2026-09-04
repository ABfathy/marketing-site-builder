import type { NextConfig } from "next";
import { getHostEnvironment } from "./lib/env";

const cmsUrl = new URL(getHostEnvironment().cmsUrl);

const nextConfig: NextConfig = {
  allowedDevOrigins: ["localhost", "127.0.0.1"],
  devIndicators: false,
  // Do not let Next.js scaffold agent instruction files on every dev startup;
  // repository-level AGENTS.md/CLAUDE.md are maintained explicitly.
  agentRules: false,
  turbopack: {
    root: process.cwd(),
  },
  images: {
    remotePatterns: [
      {
        protocol: cmsUrl.protocol.replace(":", "") as "http" | "https",
        hostname: cmsUrl.hostname,
        port: cmsUrl.port,
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
