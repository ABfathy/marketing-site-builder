export type RevalidationPayload = {
  siteSlug?: unknown;
  path?: unknown;
  locale?: unknown;
  scope?: unknown;
};

export const MAX_REVALIDATION_SITE_SLUG_LENGTH = 4096;
export const MAX_REVALIDATION_PATH_LENGTH = 4096;
