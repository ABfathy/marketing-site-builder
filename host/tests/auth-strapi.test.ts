import { afterEach, describe, expect, it, vi } from "vitest";
import { getStrapiUser, refreshStrapiSession } from "@/lib/auth/strapi";
import { STRAPI_REFRESH_COOKIE } from "@/lib/auth/session";

describe("Strapi dashboard auth adapter", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("accepts the direct user object returned by /api/users/me", async () => {
    vi.stubEnv("STRAPI_URL", "http://cms.test");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      id: 1,
      documentId: "owner-document",
      username: "workspace-owner",
      email: "owner@example.com",
    }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getStrapiUser({ accessToken: "access", refreshToken: "refresh", accessExpiresAt: 0 })).resolves.toEqual({
      id: 1,
      documentId: "owner-document",
      username: "workspace-owner",
      email: "owner@example.com",
    });
  });

  it("accepts a successful refresh with a rotated Set-Cookie token", async () => {
    vi.stubEnv("STRAPI_URL", "http://cms.test");
    const rotatedRefresh = "rotated-refresh-token";
    const accessToken = "header.eyJleHAiOjQwMDAwMDAwMDB9.signature";
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ jwt: accessToken }), {
      status: 200,
      headers: {
        "content-type": "application/json",
        "set-cookie": `${STRAPI_REFRESH_COOKIE}=${rotatedRefresh}; Path=/; HttpOnly`,
      },
    }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(refreshStrapiSession({ accessToken: "expired", refreshToken: "previous-refresh-token", accessExpiresAt: 0 })).resolves.toMatchObject({
      accessToken,
      refreshToken: rotatedRefresh,
    });
    expect(fetchMock).toHaveBeenCalledWith("http://cms.test/api/auth/refresh", expect.objectContaining({
      method: "POST",
      headers: expect.objectContaining({ Cookie: `${STRAPI_REFRESH_COOKIE}=previous-refresh-token` }),
    }));
  });

  it("coalesces concurrent refreshes for the same user-scoped refresh token", async () => {
    vi.stubEnv("STRAPI_URL", "http://cms.test");
    let resolveRefresh!: (response: Response) => void;
    const fetchMock = vi.fn().mockImplementation(() => new Promise<Response>((resolve) => {
      resolveRefresh = resolve;
    }));
    vi.stubGlobal("fetch", fetchMock);

    const session = {
      accessToken: "expired",
      refreshToken: "concurrent-refresh-token",
      accessExpiresAt: 0,
    };
    const first = refreshStrapiSession(session);
    const second = refreshStrapiSession(session);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    resolveRefresh(new Response(JSON.stringify({
      jwt: "shared-access-token",
      refreshToken: "shared-refresh-token",
    }), { status: 200, headers: { "content-type": "application/json" } }));

    const [firstResult, secondResult] = await Promise.all([first, second]);
    expect(firstResult).toEqual(secondResult);
    expect(firstResult).toMatchObject({
      accessToken: "shared-access-token",
      refreshToken: "shared-refresh-token",
    });

    // A request that started concurrently can reach refresh after the first
    // rotation has settled. It must still reuse the replacement session.
    await expect(refreshStrapiSession(session)).resolves.toEqual(firstResult);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not cache failed refresh attempts", async () => {
    vi.stubEnv("STRAPI_URL", "http://cms.test");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        jwt: "retry-access-token",
        refreshToken: "retry-refresh-token",
      }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const session = {
      accessToken: "expired",
      refreshToken: "failed-refresh-token",
      accessExpiresAt: 0,
    };
    await expect(refreshStrapiSession(session)).resolves.toBeNull();
    await expect(refreshStrapiSession(session)).resolves.toMatchObject({
      accessToken: "retry-access-token",
      refreshToken: "retry-refresh-token",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not turn upstream CMS failures into anonymous sessions", async () => {
    vi.stubEnv("STRAPI_URL", "http://cms.test");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));

    await expect(getStrapiUser({ accessToken: "access", refreshToken: "refresh", accessExpiresAt: 0 })).rejects.toThrow("CMS is unavailable");
  });
});
