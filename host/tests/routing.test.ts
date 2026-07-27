import { describe, expect, it } from "vitest";
import { getTenantHomePath, resolveTenantRequest } from "@/lib/tenant/routing";

describe("tenant request resolution", () => {
  it("resolves a production-style local subdomain", () => {
    expect(resolveTenantRequest("atelier-demo.localhost:3000", "/about", "example.com")).toEqual({
      tenant: "atelier-demo",
      path: "/about",
      source: "subdomain",
    });
  });

  it("resolves localhost path fallback", () => {
    expect(resolveTenantRequest("localhost:3000", "/atelier-demo/about", "example.com")).toEqual({
      tenant: "atelier-demo",
      path: "/about",
      source: "path",
    });
  });

  it("resolves the production root domain from ROOT_DOMAIN", () => {
    expect(resolveTenantRequest("atelier-demo.example.com", "/", "example.com")).toEqual({
      tenant: "atelier-demo",
      path: "/",
      source: "subdomain",
    });
  });

  it("does not claim an unrelated host", () => {
    expect(resolveTenantRequest("www.other.com", "/", "example.com")).toBeNull();
  });

  it("leaves reserved platform paths out of localhost tenant routing", () => {
    expect(resolveTenantRequest("localhost:3000", "/dashboard", "example.com")).toBeNull();
  });

  it("leaves dashboard organization paths out of localhost tenant routing", () => {
    expect(resolveTenantRequest("localhost:3000", "/organizations/marketing-concepts/sites", "example.com")).toBeNull();
  });

  it("does not rewrite the dashboard production subdomain as a tenant", () => {
    expect(resolveTenantRequest("dashboard.example.com", "/organizations", "example.com")).toBeNull();
    expect(resolveTenantRequest("dashboard.localhost:3000", "/organizations", "example.com")).toBeNull();
  });

  it("maps missing site pages to the correct site homepage", () => {
    expect(getTenantHomePath({ tenant: "atelier-demo", path: "/about", source: "path" })).toBe("/atelier-demo");
    expect(getTenantHomePath({ tenant: "atelier-demo", path: "/about", source: "subdomain" })).toBe("/");
    expect(getTenantHomePath({ tenant: "atelier-demo", path: "/", source: "path" })).toBeNull();
  });
});
