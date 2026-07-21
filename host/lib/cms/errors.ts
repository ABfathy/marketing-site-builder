export type CmsDeliveryErrorCode = "CMS_UNAVAILABLE" | "CMS_UPSTREAM_ERROR" | "CMS_INVALID_PAYLOAD";

type CmsDeliveryErrorOptions = {
  code: CmsDeliveryErrorCode;
  status: number;
  requestId: string;
  upstreamStatus?: number;
  cause?: unknown;
};

export class CmsDeliveryError extends Error {
  readonly code: CmsDeliveryErrorCode;
  readonly status: number;
  readonly requestId: string;
  readonly upstreamStatus?: number;

  constructor(message: string, options: CmsDeliveryErrorOptions) {
    super(message, { cause: options.cause });
    this.name = "CmsDeliveryError";
    this.code = options.code;
    this.status = options.status;
    this.requestId = options.requestId;
    this.upstreamStatus = options.upstreamStatus;
  }
}

export function createRequestId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function logCmsDeliveryError(error: CmsDeliveryError, context: { siteSlug: string; path: string }) {
  console.error(`[cms-delivery:${error.requestId}] ${error.code}`, {
    siteSlug: context.siteSlug,
    path: context.path,
    status: error.status,
    upstreamStatus: error.upstreamStatus,
  });
}
