import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  clearDashboardSession,
  readDashboardSession,
  writeDashboardSession,
  refreshStrapiSession,
  readDashboardUpstreamJson,
  requestDashboardUpstream,
} = vi.hoisted(() => ({
  clearDashboardSession: vi.fn(),
  readDashboardSession: vi.fn(),
  writeDashboardSession: vi.fn(),
  refreshStrapiSession: vi.fn(),
  readDashboardUpstreamJson: vi.fn(),
  requestDashboardUpstream: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({ clearDashboardSession, readDashboardSession, writeDashboardSession }));
vi.mock("@/lib/auth/strapi", () => ({ refreshStrapiSession }));
vi.mock("@/lib/dashboard/upstream", () => ({ readDashboardUpstreamJson, requestDashboardUpstream }));
vi.mock("@/lib/dashboard/routing", () => ({ isSafeDashboardApiPath: () => true }));

import { DELETE, POST, PUT } from "@/app/api/dashboard/[...path]/route";

const session = {
  accessToken: "expired-access-token",
  refreshToken: "refresh-token",
  accessExpiresAt: 0,
};

describe("dashboard BFF request handling", () => {
  beforeEach(() => {
    vi.stubEnv("DASHBOARD_MAX_REQUEST_BYTES", "8");
    readDashboardSession.mockReset().mockResolvedValue(session);
    clearDashboardSession.mockReset();
    writeDashboardSession.mockReset().mockResolvedValue(undefined);
    refreshStrapiSession.mockReset().mockResolvedValue({
      accessToken: "refreshed-access-token",
      refreshToken: "rotated-refresh-token",
      accessExpiresAt: Date.now() + 60_000,
    });
    readDashboardUpstreamJson.mockReset().mockResolvedValue({ data: { saved: true } });
    requestDashboardUpstream.mockReset();
  });

  it("returns 413 before forwarding a declared oversized request", async () => {
    const response = await POST(
      new Request("http://host.test/api/dashboard/organizations/acme/sites/atelier/media", {
        method: "POST",
        headers: {
          origin: "http://host.test",
          "content-length": "9",
          "content-type": "application/octet-stream",
        },
        body: "x",
      }),
      { params: Promise.resolve({ path: ["organizations", "acme", "sites", "atelier", "media"] }) },
    );

    expect(response.status).toBe(413);
    await expect(response.json()).resolves.toEqual({
      error: "Request payload is too large. The maximum allowed size is 8 bytes.",
    });
    expect(requestDashboardUpstream).not.toHaveBeenCalled();
  });

  it("reuses the bounded JSON buffer when authentication refresh requires a retry", async () => {
    vi.stubEnv("DASHBOARD_MAX_REQUEST_BYTES", "1024");
    requestDashboardUpstream
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: { saved: true } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }));

    const payload = JSON.stringify({ data: { title: "Saved" } });
    const response = await PUT(
      new Request("http://host.test/api/dashboard/organizations/acme/sites/atelier/draft", {
        method: "PUT",
        headers: { origin: "http://host.test", "content-type": "application/json" },
        body: payload,
      }),
      { params: Promise.resolve({ path: ["organizations", "acme", "sites", "atelier", "draft"] }) },
    );

    expect(response.status).toBe(200);
    expect(requestDashboardUpstream).toHaveBeenCalledTimes(2);
    expect(requestDashboardUpstream.mock.calls[0][0]).toMatchObject({
      accessToken: "expired-access-token",
      method: "PUT",
      endpoint: "/api/dashboard/organizations/acme/sites/atelier/draft",
      signal: expect.any(AbortSignal),
    });
    expect(requestDashboardUpstream.mock.calls[1][0]).toMatchObject({
      accessToken: "refreshed-access-token",
      signal: expect.any(AbortSignal),
    });
    expect(requestDashboardUpstream.mock.calls[0][0].body).toBe(requestDashboardUpstream.mock.calls[1][0].body);
    expect(new TextDecoder().decode(requestDashboardUpstream.mock.calls[1][0].body)).toBe(payload);
    expect(refreshStrapiSession).toHaveBeenCalledWith(session, expect.any(AbortSignal));
    expect(writeDashboardSession).toHaveBeenCalledWith(expect.objectContaining({ accessToken: "refreshed-access-token" }));
  });

  it("forwards a normal multipart media upload under the limit", async () => {
    vi.stubEnv("DASHBOARD_MAX_REQUEST_BYTES", "1024");
    requestDashboardUpstream.mockResolvedValueOnce(new Response(JSON.stringify({ data: { id: 1 } }), {
      status: 201,
      headers: { "content-type": "application/json" },
    }));

    const formData = new FormData();
    formData.append("files", new Blob(["small image"], { type: "image/png" }), "image.png");
    const response = await POST(
      new Request("http://host.test/api/dashboard/organizations/acme/sites/atelier/media", {
        method: "POST",
        headers: { origin: "http://host.test" },
        body: formData,
      }),
      { params: Promise.resolve({ path: ["organizations", "acme", "sites", "atelier", "media"] }) },
    );

    expect(response.status).toBe(201);
    expect(requestDashboardUpstream).toHaveBeenCalledTimes(1);
    expect(requestDashboardUpstream.mock.calls[0][0].contentType).toMatch(/^multipart\/form-data; boundary=/);
    expect(requestDashboardUpstream.mock.calls[0][0].body.byteLength).toBeGreaterThan(0);
  });

  it("preserves lock identity query parameters on DELETE requests", async () => {
    vi.stubEnv("DASHBOARD_MAX_REQUEST_BYTES", "1024");
    requestDashboardUpstream.mockResolvedValueOnce(new Response(JSON.stringify({ data: { released: true } }), {
      status: 200,
      headers: { "content-type": "application/json" },
    }));

    const response = await DELETE(
      new Request("http://host.test/api/dashboard/organizations/acme/sites/atelier/pages/page-1/locks?locale=en&regionKey=page-section%3Asection-articles", {
        method: "DELETE",
        headers: { origin: "http://host.test", "content-type": "application/json" },
        body: JSON.stringify({ data: { locale: "en", regionKey: "page-section:section-articles" } }),
      }),
      { params: Promise.resolve({ path: ["organizations", "acme", "sites", "atelier", "pages", "page-1", "locks"] }) },
    );

    expect(response.status).toBe(200);
    expect(requestDashboardUpstream).toHaveBeenCalledWith(expect.objectContaining({
      method: "DELETE",
      endpoint: "/api/dashboard/organizations/acme/sites/atelier/pages/page-1/locks?locale=en&regionKey=page-section%3Asection-articles",
    }));
  });
});
