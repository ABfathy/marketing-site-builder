import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: process.cwd(),
  },
  images: {
    remotePatterns: [
      {
        protocol: new URL(process.env.STRAPI_URL ?? "http://localhost:1337").protocol.replace(":", "") as "http" | "https",
        hostname: new URL(process.env.STRAPI_URL ?? "http://localhost:1337").hostname,
        port: new URL(process.env.STRAPI_URL ?? "http://localhost:1337").port,
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
