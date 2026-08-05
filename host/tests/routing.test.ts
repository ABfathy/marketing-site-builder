import { describe, expect, it } from "vitest";
import { isSafeSiteHomePath, resolveTenantHost } from "@/lib/tenant/routing";

describe("tenant host resolution", () => {
  it("resolves local and production tenant subdomains", () => {
    expect(resolveTenantHost("atelier.localhost:3000", "example.com")).toBe("atelier");
    expect(resolveTenantHost("Atelier.Example.com", "example.com")).toBe("atelier");
  });

  it("does not treat a path on a shared host as a tenant", () => {
    expect(resolveTenantHost("localhost:3000", "example.com")).toBeNull();
    expect(resolveTenantHost("[::1]:3000", "example.com")).toBeNull();
    expect(resolveTenantHost("example.com", "example.com")).toBeNull();
  });

  it("rejects unrelated, nested, invalid, and dashboard subdomains", () => {
    expect(resolveTenantHost("www.other.com", "example.com")).toBeNull();
    expect(resolveTenantHost("atelier.example.net", "example.com")).toBeNull();
    expect(resolveTenantHost("preview.atelier.example.com", "example.com")).toBeNull();
    expect(resolveTenantHost("invalid_tenant.localhost:3000", "example.com")).toBeNull();
    expect(resolveTenantHost("dashboard.example.com", "example.com")).toBeNull();
    expect(resolveTenantHost("dashboard.localhost:3000", "example.com")).toBeNull();
  });

  it("accepts only relative tenant home paths from internal headers", () => {
    expect(isSafeSiteHomePath("/")).toBe(true);
    expect(isSafeSiteHomePath("/ar")).toBe(true);
    expect(isSafeSiteHomePath("https://example.com")).toBe(false);
  });
});
