import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";

afterEach(() => {
  vi.unstubAllEnvs();
});

function locationFor(url: string, headers?: HeadersInit) {
  const requestHeaders = new Headers(headers);
  requestHeaders.set("host", new URL(url).host);
  return proxy(new NextRequest(url, { headers: requestHeaders })).headers.get("location");
}

describe("tenant canonical redirects", () => {
  it("redirects the localhost path form to the tenant subdomain", () => {
    expect(locationFor("http://localhost:3000/atelier/about")).toBe("http://atelier.localhost:3000/about");
  });

  it("preserves the preferred locale while redirecting the localhost path form", () => {
    expect(locationFor("http://localhost:3000/atelier/about", { "accept-language": "ar" })).toBe(
      "http://atelier.localhost:3000/ar/about",
    );
  });

  it("redirects the root-domain path form to the HTTPS tenant subdomain", () => {
    vi.stubEnv("ROOT_DOMAIN", "example.com");

    expect(locationFor("https://example.com/atelier/ar/about?preview=1")).toBe(
      "https://atelier.example.com/ar/about?preview=1",
    );
  });

  it("does not redirect dashboard routes from the shared host", () => {
    expect(locationFor("http://localhost:3000/organizations")).toBeNull();
  });
});
