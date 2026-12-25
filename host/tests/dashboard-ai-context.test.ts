import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DashboardSession } from "@/lib/auth/types";
import type { DashboardAiEditPageChatRequest } from "@/lib/dashboard/ai/types";

const mocks = vi.hoisted(() => ({ requestDashboardUpstream: vi.fn() }));

vi.mock("@/lib/auth/session", () => ({ writeDashboardSession: vi.fn() }));
vi.mock("@/lib/auth/strapi", () => ({ refreshStrapiSession: vi.fn() }));
vi.mock("@/lib/dashboard/upstream", () => ({
  requestDashboardUpstream: mocks.requestDashboardUpstream,
  readDashboardUpstreamJson: (response: Response) => response.json(),
}));

import { loadDashboardAiAuthorizedContext } from "@/lib/dashboard/ai/context.server";

const session = {
  accessToken: "access",
  refreshToken: "refresh",
  accessExpiresAt: Date.now() + 60_000,
} as DashboardSession;

const serverVersions = {
  "page-settings": "settings-1",
  "page-layout": "layout-2",
  "page-section:section-faq": "faq-2",
};

function load(snapshot: { pageServerRevision?: number; pageRegionVersions?: Record<string, string> } = {}) {
  const input: DashboardAiEditPageChatRequest = {
    intent: "edit_page",
    message: "What should be clearer?",
    scope: "whole_page",
    target: { organizationSlug: "acme", siteSlug: "signal", pageDocumentId: "page-1", locale: "en" },
    snapshot: {
      title: "Unsaved local title",
      path: "/",
      pageType: "home",
      seo: null,
      sections: [],
      pageRevision: 3,
      pageServerRevision: 5,
      pageRegionVersions: serverVersions,
      ...snapshot,
    },
  };
  return loadDashboardAiAuthorizedContext({ input, session });
}

describe("Dashboard AI authorized context", () => {
  beforeEach(() => {
    mocks.requestDashboardUpstream.mockReset().mockImplementation(async ({ endpoint }: { endpoint: string }) => {
      if (endpoint.endsWith("/media")) return Response.json({ data: [] });
      if (endpoint.includes("/editor?")) {
        return Response.json({
          data: {
            documentId: "page-1",
            currentUserId: 1,
            title: "Saved title",
            path: "/",
            sections: [],
            editRevision: 5,
            regionVersions: serverVersions,
          },
        });
      }
      return Response.json({ data: { documentId: "page-1", role: "editor" } });
    });
  });

  it("accepts unsaved local edits on top of the current server versions", async () => {
    await expect(load()).resolves.toMatchObject({ editor: { title: "Saved title" } });
  });

  it("rejects a snapshot that is behind another editor's save", async () => {
    await expect(load({ pageServerRevision: 4 })).rejects.toMatchObject({ status: 409 });
    await expect(load({
      pageRegionVersions: { ...serverVersions, "page-section:section-faq": "faq-1" },
    })).rejects.toMatchObject({ status: 409 });
  });
});
