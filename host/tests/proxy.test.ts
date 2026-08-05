import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";

afterEach(() => {
  vi.unstubAllEnvs();
});

function responseFor(url: string, headers?: HeadersInit) {
  const requestHeaders = new Headers(headers);
  requestHeaders.set("host", new URL(url).host);
  return proxy(new NextRequest(url, { headers: requestHeaders }));
}

describe("tenant subdomain proxy", () => {
  it("does not claim tenant-shaped paths on the shared host", () => {
    const response = responseFor("http://localhost:3000/atelier/about");

    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-rewrite")).toBeNull();
  });

  it("keeps the internal site renderer private on the shared host", () => {
    const response = responseFor("http://localhost:3000/site-content/atelier/about");

    expect(response.headers.get("x-middleware-rewrite")).toBe("http://localhost:3000/__dashboard-not-found");
  });

  it("rewrites local and configured production tenant subdomains internally", () => {
    const local = responseFor("http://atelier.localhost:3000/about?preview=1");
    expect(local.headers.get("x-middleware-rewrite")).toBe("http://atelier.localhost:3000/site-content/atelier/about?preview=1");

    vi.stubEnv("ROOT_DOMAIN", "example.com");
    const production = responseFor("https://atelier.example.com/about");
    expect(production.headers.get("x-middleware-rewrite")).toBe("https://atelier.example.com/site-content/atelier/about");
  });

  it("does not route a custom-domain hostname", () => {
    vi.stubEnv("ROOT_DOMAIN", "example.com");
    const response = responseFor("https://atelier.example.net/about");

    expect(response.headers.get("x-middleware-rewrite")).toBeNull();
  });

  it("treats every path on a tenant subdomain as tenant content", () => {
    const response = responseFor("http://atelier.localhost:3000/login");
    expect(response.headers.get("x-middleware-rewrite")).toBe("http://atelier.localhost:3000/site-content/atelier/login");
  });

  it.each(["/robots.txt", "/sitemap.xml", "/sitemap-pages.xml"])("leaves platform metadata route %s for Next.js", (pathname) => {
    const response = responseFor(`http://atelier.localhost:3000${pathname}`);

    expect(response.headers.get("x-middleware-rewrite")).toBeNull();
    expect(response.headers.get("x-middleware-request-x-marketing-site-home")).toBeNull();
  });

  it("redirects a tenant request to its preferred locale", () => {
    const response = responseFor("http://atelier.localhost:3000/about", { "accept-language": "ar" });
    expect(response.headers.get("location")).toBe("http://atelier.localhost:3000/ar/about");
  });

  it("canonicalizes locale casing without a tenant path prefix", () => {
    const response = responseFor("http://atelier.localhost:3000/AR/about");
    expect(response.headers.get("location")).toBe("http://atelier.localhost:3000/ar/about");
  });

  it("sanitizes internal headers and sets them only for resolved tenants", () => {
    const platform = responseFor("http://localhost:3000/organizations", { "x-site-locale": "ar" });
    const tenant = responseFor("http://atelier.localhost:3000/ar/about", { "x-site-locale": "en" });

    expect(platform.headers.get("x-middleware-request-x-site-locale")).toBeNull();
    expect(tenant.headers.get("x-middleware-request-x-site-locale")).toBe("ar");
  });
});
