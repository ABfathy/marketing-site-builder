import { afterEach, describe, expect, it, vi } from "vitest";
import { getHostEnvironment } from "@/lib/env";

describe("host environment", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("uses safe local defaults and normalizes a configured root domain", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("ROOT_DOMAIN", "Example.COM.");

    expect(getHostEnvironment()).toEqual({
      cmsUrl: "http://localhost:1337",
      rootDomain: "example.com",
      deliveryToken: undefined,
      cacheStage: "development",
    });
  });

  it("accepts a CMS base path and server-only delivery token", () => {
    vi.stubEnv("STRAPI_URL", "https://cms.example.com/strapi/");
    vi.stubEnv("STRAPI_DELIVERY_TOKEN", "secret");
    vi.stubEnv("DELIVERY_TOKEN_REQUIRED", "true");
    vi.stubEnv("DELIVERY_CACHE_STAGE", "staging");

    expect(getHostEnvironment()).toEqual({
      cmsUrl: "https://cms.example.com/strapi",
      rootDomain: undefined,
      deliveryToken: "secret",
      cacheStage: "staging",
    });
  });

  it.each([
    ["STRAPI_URL", "not-a-url", "absolute http(s) URL"],
    ["STRAPI_URL", "ftp://cms.example.com", "http or https"],
    ["ROOT_DOMAIN", "https://example.com", "hostname without a protocol"],
    ["DELIVERY_CACHE_STAGE", "preview", "development, staging, or production"],
    ["DELIVERY_TOKEN_REQUIRED", "sometimes", "true or false"],
  ])("rejects invalid %s configuration", (name, value, reason) => {
    vi.stubEnv(name, value);
    const escapedReason = reason.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    expect(() => getHostEnvironment()).toThrow(new RegExp(`Invalid ${name}.*${escapedReason}`));
  });

  it("requires a token when the deployment explicitly enables token enforcement", () => {
    vi.stubEnv("DELIVERY_TOKEN_REQUIRED", "true");

    expect(() => getHostEnvironment()).toThrow(/Invalid STRAPI_DELIVERY_TOKEN/);
  });
});
