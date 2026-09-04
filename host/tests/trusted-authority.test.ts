import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveRequestAuthority, trustedProxySignature } from "@/lib/trusted-authority";

function signature(secret: string, timestamp: number, host: string, protocol: string) {
  return createHmac("sha256", secret).update(`v1.${timestamp}.${host}.${protocol}`).digest("base64url");
}

describe("trusted request authority", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("ignores unsigned forwarding and uses the direct host", () => {
    vi.stubEnv("ROOT_DOMAIN", "example.com");
    const authority = resolveRequestAuthority(new Headers({
      host: "dashboard.example.com",
      "x-forwarded-host": "evil.example.net",
      "x-forwarded-proto": "http",
    }), "https://dashboard.example.com/organizations");
    expect(authority?.host).toBe("dashboard.example.com");
    expect(authority?.protocol).toBe("https");
  });

  it("honors a fresh signed tenant authority", () => {
    vi.stubEnv("ROOT_DOMAIN", "example.com");
    vi.stubEnv("TRUSTED_PROXY_SECRET", "edge-secret");
    const timestamp = Math.floor(Date.now() / 1000);
    const host = "atelier.example.com";
    const proto = "https";
    const authority = resolveRequestAuthority(new Headers({
      host: "dashboard.example.com",
      "x-forwarded-host": host,
      "x-forwarded-proto": proto,
      "x-trusted-proxy-timestamp": String(timestamp),
      "x-trusted-proxy-signature": signature("edge-secret", timestamp, host, proto),
    }), "https://dashboard.example.com/");
    expect(authority).toMatchObject({ host, protocol: proto, trustedProxy: true });
    expect(trustedProxySignature("edge-secret", timestamp, host, proto)).toBe(signature("edge-secret", timestamp, host, proto));
  });

  it.each([
    { name: "wrong signature", signature: "nope" },
    { name: "multiple hosts", signature: null, host: "atelier.example.com,evil.example.com" },
  ])("rejects $name as forwarded authority", ({ signature: value, host = "atelier.example.com" }) => {
    vi.stubEnv("ROOT_DOMAIN", "example.com");
    vi.stubEnv("TRUSTED_PROXY_SECRET", "edge-secret");
    const timestamp = Math.floor(Date.now() / 1000);
    const authority = resolveRequestAuthority(new Headers({
      host: "dashboard.example.com",
      "x-forwarded-host": host,
      "x-forwarded-proto": "https",
      "x-trusted-proxy-timestamp": String(timestamp),
      "x-trusted-proxy-signature": value ?? signature("edge-secret", timestamp, host, "https"),
    }), "https://dashboard.example.com/");
    expect(authority?.host).toBe("dashboard.example.com");
  });

  it("does not trust spoofable internal headers outside proxy-rewritten routes", () => {
    vi.stubEnv("ROOT_DOMAIN", "example.com");
    const headers = new Headers({
      host: "dashboard.example.com",
      "x-trusted-authority-host": "atelier.example.com",
      "x-trusted-authority-proto": "https",
    });
    expect(resolveRequestAuthority(headers, "https://dashboard.example.com/")?.host).toBe("dashboard.example.com");
    expect(resolveRequestAuthority(headers, undefined, undefined, true)?.host).toBe("atelier.example.com");
  });

  it("rejects nested and unrelated direct hosts", () => {
    vi.stubEnv("ROOT_DOMAIN", "example.com");
    expect(resolveRequestAuthority(new Headers({ host: "a.b.example.com" }), "https://a.b.example.com/")).toBeNull();
    expect(resolveRequestAuthority(new Headers({ host: "evil.example.net" }), "https://evil.example.net/")).toBeNull();
  });
});
