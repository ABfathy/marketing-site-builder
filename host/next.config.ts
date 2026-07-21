import type { NextConfig } from "next";
import { getHostEnvironment } from "./lib/env";

const cmsUrl = new URL(getHostEnvironment().cmsUrl);

const nextConfig: NextConfig = {
  allowedDevOrigins: ["localhost", "127.0.0.1"],
  devIndicators: false,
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
