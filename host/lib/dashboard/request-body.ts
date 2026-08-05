import "server-only";

export const DEFAULT_DASHBOARD_MAX_REQUEST_BYTES = 10 * 1024 * 1024;

export class DashboardRequestBodyTooLargeError extends Error {
  readonly maxBytes: number;

  constructor(maxBytes: number) {
    super("The dashboard request body exceeds the configured size limit.");
    this.name = "DashboardRequestBodyTooLargeError";
    this.maxBytes = maxBytes;
  }
}

export function getDashboardMaxRequestBytes(
  source: Record<string, string | undefined> = process.env,
): number {
  const rawValue = source.DASHBOARD_MAX_REQUEST_BYTES?.trim();
  if (!rawValue) return DEFAULT_DASHBOARD_MAX_REQUEST_BYTES;

  if (!/^\d+$/.test(rawValue)) {
    throw new Error("Invalid DASHBOARD_MAX_REQUEST_BYTES: must be a positive integer.");
  }

  const value = Number(rawValue);
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error("Invalid DASHBOARD_MAX_REQUEST_BYTES: must be a positive integer.");
  }

  return value;
}

function declaredContentLength(request: Request): string | null {
  const rawValue = request.headers.get("content-length")?.trim();
  if (!rawValue || !/^\d+$/.test(rawValue)) return null;

  return rawValue.replace(/^0+/, "") || "0";
}

function declaredLengthExceedsLimit(declaredLength: string, maxBytes: number): boolean {
  const maxLength = String(maxBytes);
  return declaredLength.length > maxLength.length ||
    (declaredLength.length === maxLength.length && declaredLength > maxLength);
}

export async function readDashboardRequestBody(
  request: Request,
  maxBytes = getDashboardMaxRequestBytes(),
): Promise<ArrayBuffer> {
  const declaredLength = declaredContentLength(request);
  if (declaredLength !== null && declaredLengthExceedsLimit(declaredLength, maxBytes)) {
    throw new DashboardRequestBodyTooLargeError(maxBytes);
  }

  if (!request.body) return new ArrayBuffer(0);

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      if (value.byteLength > maxBytes - totalBytes) {
        throw new DashboardRequestBodyTooLargeError(maxBytes);
      }

      chunks.push(value);
      totalBytes += value.byteLength;
    }
  } catch (error) {
    if (error instanceof DashboardRequestBodyTooLargeError) {
      await reader.cancel().catch(() => undefined);
    }
    throw error;
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return body.buffer;
}
