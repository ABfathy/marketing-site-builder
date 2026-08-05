import { describe, expect, it } from "vitest";
import {
  getTenantHomePath,
  getTenantHomeRedirectPath,
  getTenantNotFoundHomePath,
  resolveLegacyPathTenantRequest,
  resolveTenantRequest,
} from "@/lib/tenant/routing";

describe("tenant request resolution", () => {
  it("resolves a production-style local subdomain", () => {
    expect(resolveTenantRequest("atelier.localhost:3000", "/about", "example.com")).toEqual({
      tenant: "atelier",
      path: "/about",
      source: "subdomain",
    });
  });

  it("resolves the legacy localhost path form for canonical redirect", () => {
    expect(resolveTenantRequest("localhost:3000", "/atelier/about", "example.com")).toEqual({
      tenant: "atelier",
      path: "/about",
      source: "path",
    });
  });

  it("resolves the legacy root-domain path form for canonical redirect", () => {
    expect(resolveLegacyPathTenantRequest("example.com", "/atelier/about", "example.com")).toEqual({
      tenant: "atelier",
      path: "/about",
      source: "path",
    });
    expect(resolveLegacyPathTenantRequest("example.com", "/organizations", "example.com")).toBeNull();
    expect(resolveLegacyPathTenantRequest("www.other.com", "/atelier/about", "example.com")).toBeNull();
  });

  it("handles bracketed IPv6 localhost hosts without losing the address", () => {
    expect(resolveTenantRequest("[::1]:3000", "/atelier/about", "example.com")).toEqual({
      tenant: "atelier",
      path: "/about",
      source: "path",
    });
  });

  it("resolves the production root domain from ROOT_DOMAIN", () => {
    expect(resolveTenantRequest("atelier.example.com", "/", "example.com")).toEqual({
      tenant: "atelier",
      path: "/",
      source: "subdomain",
    });
  });

  it("does not claim an unrelated host", () => {
    expect(resolveTenantRequest("www.other.com", "/", "example.com")).toBeNull();
    expect(resolveTenantRequest("preview.atelier.example.com", "/", "example.com")).toBeNull();
    expect(resolveTenantRequest("localhost:3000", "/invalid_tenant/about", "example.com")).toBeNull();
  });

  it("leaves reserved platform paths out of localhost tenant routing", () => {
    expect(resolveTenantRequest("localhost:3000", "/dashboard", "example.com")).toBeNull();
  });

  it("leaves dashboard organization paths out of localhost tenant routing", () => {
    expect(resolveTenantRequest("localhost:3000", "/organizations/marketing-concepts/sites", "example.com")).toBeNull();
  });

  it("keeps authentication paths out of tenant rewrites", () => {
    expect(resolveTenantRequest("localhost:3000", "/login", "example.com")).toBeNull();
    expect(resolveTenantRequest("atelier.localhost:3000", "/login", "example.com")).toBeNull();
    expect(resolveTenantRequest("atelier.example.com", "/invite/accept", "example.com")).toBeNull();
  });

  it("does not rewrite the dashboard production subdomain as a tenant", () => {
    expect(resolveTenantRequest("dashboard.example.com", "/organizations", "example.com")).toBeNull();
    expect(resolveTenantRequest("dashboard.localhost:3000", "/organizations", "example.com")).toBeNull();
  });

  it("maps missing site pages to the correct site homepage", () => {
    expect(getTenantHomePath({ tenant: "atelier", path: "/about", source: "path" })).toBe("/");
    expect(getTenantHomePath({ tenant: "atelier", path: "/about", source: "subdomain" })).toBe("/");
    expect(getTenantHomePath({ tenant: "atelier", path: "/", source: "path" })).toBeNull();
  });

  it("derives a tenant not-found home when the proxy header is missing", () => {
    expect(getTenantNotFoundHomePath("meridian", "localhost:3000")).toBe("/");
    expect(getTenantNotFoundHomePath("meridian", "localhost:3000", undefined, "ar")).toBe("/ar");
    expect(getTenantNotFoundHomePath("meridian", "meridian.localhost:3000")).toBe("/");
    expect(getTenantNotFoundHomePath("meridian", "meridian.localhost:3000", undefined, "ar")).toBe("/ar");
  });

  it("does not redirect a missing subdomain page back to the same locale URL", () => {
    const resolved = { tenant: "legacy-site", path: "/ar", source: "subdomain" as const };
    expect(getTenantHomeRedirectPath("/ar", resolved)).toBeNull();
    expect(getTenantHomeRedirectPath("/ar/about", resolved)).toBe("/ar");
  });
});
