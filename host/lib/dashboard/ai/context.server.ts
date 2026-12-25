import "server-only";

import { refreshStrapiSession } from "@/lib/auth/strapi";
import { writeDashboardSession } from "@/lib/auth/session";
import type { DashboardSession } from "@/lib/auth/types";
import type { DashboardAiEditPageChatRequest } from "@/lib/dashboard/ai/types";
import { normalizeEditRevision } from "@/lib/dashboard/editor/revisions";
import { readDashboardUpstreamJson, requestDashboardUpstream } from "@/lib/dashboard/upstream";
import { isDashboardPageEditor } from "@/lib/dashboard/validate-response";
import type { DashboardMediaAsset, DashboardPageEditor, DashboardPageSummary } from "@/lib/dashboard/types";

type DashboardPayload<T> = { data?: T; error?: unknown };

export type DashboardAiAuthorizedContext = {
  editor: DashboardPageEditor;
  page: DashboardPageSummary;
  mediaAssets: DashboardMediaAsset[];
};

export class DashboardAiContextError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "DashboardAiContextError";
  }
}

function endpointSet(input: DashboardAiEditPageChatRequest) {
  const organization = encodeURIComponent(input.target.organizationSlug);
  const site = encodeURIComponent(input.target.siteSlug);
  const page = encodeURIComponent(input.target.pageDocumentId);
  const base = `/api/dashboard/organizations/${organization}/sites/${site}`;
  return {
    page: `${base}/pages/${page}`,
    editor: `${base}/pages/${page}/editor?locale=${encodeURIComponent(input.target.locale)}`,
    media: `${base}/media`,
  };
}

async function fetchContext(endpoints: ReturnType<typeof endpointSet>, accessToken: string, signal?: AbortSignal) {
  return Promise.all([
    requestDashboardUpstream({ endpoint: endpoints.page, accessToken, signal }),
    requestDashboardUpstream({ endpoint: endpoints.editor, accessToken, signal }),
    requestDashboardUpstream({ endpoint: endpoints.media, accessToken, signal }),
  ]);
}

function versionsEqual(left: Record<string, string>, right: Record<string, string>): boolean {
  const leftEntries = Object.entries(left).sort(([a], [b]) => a.localeCompare(b));
  const rightEntries = Object.entries(right).sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify(leftEntries) === JSON.stringify(rightEntries);
}

export async function loadDashboardAiAuthorizedContext({
  input,
  session,
  signal,
}: {
  input: DashboardAiEditPageChatRequest;
  session: DashboardSession;
  signal?: AbortSignal;
}): Promise<DashboardAiAuthorizedContext> {
  const endpoints = endpointSet(input);
  let activeSession = session;
  if (activeSession.accessExpiresAt <= Date.now()) {
    const refreshed = await refreshStrapiSession(activeSession, signal);
    if (!refreshed) throw new DashboardAiContextError("Session expired.", 401);
    activeSession = refreshed;
    await writeDashboardSession(refreshed);
  }

  let responses = await fetchContext(endpoints, activeSession.accessToken, signal);
  if (responses.some((response) => response.status === 401)) {
    const refreshed = await refreshStrapiSession(activeSession, signal);
    if (!refreshed) throw new DashboardAiContextError("Session expired.", 401);
    activeSession = refreshed;
    await writeDashboardSession(refreshed);
    responses = await fetchContext(endpoints, activeSession.accessToken, signal);
  }

  const [pageResponse, editorResponse, mediaResponse] = responses;
  if (pageResponse.status === 404 || editorResponse.status === 404) {
    throw new DashboardAiContextError("Page not found.", 404);
  }
  if (pageResponse.status === 403 || editorResponse.status === 403) {
    throw new DashboardAiContextError("You do not have access to this Page.", 403);
  }
  if (!pageResponse.ok || !editorResponse.ok) {
    throw new DashboardAiContextError("Page context is unavailable.", 502);
  }

  const [pagePayload, editorPayload, mediaPayload] = await Promise.all([
    readDashboardUpstreamJson<DashboardPayload<DashboardPageSummary>>(pageResponse),
    readDashboardUpstreamJson<DashboardPayload<unknown>>(editorResponse),
    mediaResponse.ok
      ? readDashboardUpstreamJson<DashboardPayload<unknown>>(mediaResponse)
      : Promise.resolve({ data: [] }),
  ]);
  if (!pagePayload.data || !editorPayload.data || !isDashboardPageEditor(editorPayload.data)) {
    throw new DashboardAiContextError("Page context is invalid.", 502);
  }
  const page = pagePayload.data;
  const editor = editorPayload.data;
  if (page.role === "viewer") throw new DashboardAiContextError("Viewers cannot use Dashboard AI.", 403);
  if (editor.documentId !== input.target.pageDocumentId) {
    throw new DashboardAiContextError("Page context did not match the requested Page.", 409);
  }
  const editRevision = normalizeEditRevision(editor.editRevision);
  const regionVersions = editor.regionVersions ?? {};
  if (editRevision !== input.snapshot.pageServerRevision
    || !versionsEqual(regionVersions, input.snapshot.pageRegionVersions)) {
    throw new DashboardAiContextError("This Page was changed somewhere else. Save your edits, reload the Page, then ask Miko again.", 409);
  }

  const mediaData = mediaPayload.data;
  const mediaAssets = Array.isArray(mediaData)
    ? mediaData.filter((asset): asset is DashboardMediaAsset => Boolean(asset && typeof asset === "object"))
    : [];
  return { editor, page, mediaAssets };
}
