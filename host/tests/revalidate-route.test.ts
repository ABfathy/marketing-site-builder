import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { revalidateTag } = vi.hoisted(() => ({ revalidateTag: vi.fn() }));

vi.mock("next/cache", () => ({ revalidateTag }));

import { POST } from "@/app/api/revalidate/route";

describe("host cache revalidation route", () => {
  beforeEach(() => {
    vi.stubEnv("REVALIDATE_SECRET", "secret");
    revalidateTag.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects requests without the shared secret", async () => {
    const response = await POST(new Request("http://host.test/api/revalidate", {
      method: "POST",
      body: JSON.stringify({ siteSlug: "atelier", path: "/" }),
    }));

    expect(response.status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("invalidates only the requested localized Page tag", async () => {
    const response = await POST(new Request("http://host.test/api/revalidate", {
      method: "POST",
      headers: { Authorization: "Bearer secret", "Content-Type": "application/json" },
      body: JSON.stringify({ siteSlug: "atelier", path: "/about///", locale: "ar", scope: "page" }),
    }));

    expect(response.status).toBe(200);
    expect(revalidateTag).toHaveBeenCalledTimes(1);
    expect(revalidateTag).toHaveBeenCalledWith("site-page:atelier:ar:/about", "max");
    await expect(response.json()).resolves.toMatchObject({ siteSlug: "atelier", path: "/about", locale: "ar", scope: "page" });
  });

  it("revalidates the same bounded tag used for a long localized page path", async () => {
    const path = `/section/${"a".repeat(600)}`;
    const response = await POST(new Request("http://host.test/api/revalidate", {
      method: "POST",
      headers: { Authorization: "Bearer secret", "Content-Type": "application/json" },
      body: JSON.stringify({ siteSlug: " Atelier ", path, locale: "AR", scope: "page" }),
    }));

    expect(response.status).toBe(200);
    expect(revalidateTag).toHaveBeenCalledTimes(1);
    const [tag, profile] = revalidateTag.mock.calls[0] as [string, string];
    expect(profile).toBe("max");
    expect(tag).toMatch(/^site-page:atelier:ar:hash:[0-9a-f]{64}$/);
    expect(tag.length).toBeLessThanOrEqual(256);
    await expect(response.json()).resolves.toMatchObject({ siteSlug: "atelier", path, locale: "ar", scope: "page" });
  });

  it("invalidates both localized Site tags for a shell change", async () => {
    await POST(new Request("http://host.test/api/revalidate", {
      method: "POST",
      headers: { "x-revalidate-secret": "secret", "Content-Type": "application/json" },
      body: JSON.stringify({ siteSlug: "atelier", path: "/", locale: "en", scope: "site" }),
    }));

    expect(revalidateTag.mock.calls).toEqual([
      ["site:atelier", "max"],
      ["site:atelier:en", "max"],
    ]);
  });
});
