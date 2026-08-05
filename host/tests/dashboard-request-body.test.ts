import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DashboardRequestBodyTooLargeError,
  DEFAULT_DASHBOARD_MAX_REQUEST_BYTES,
  getDashboardMaxRequestBytes,
  readDashboardRequestBody,
} from "@/lib/dashboard/request-body";

function streamRequest(
  chunks: Uint8Array[],
  headers?: HeadersInit,
  onCancel?: () => void,
): Request {
  let index = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (index < chunks.length) {
        controller.enqueue(chunks[index]);
        index += 1;
      } else {
        controller.close();
      }
    },
    cancel: onCancel,
  });

  return new Request("http://host.test/api/dashboard/upload", {
    method: "POST",
    body,
    headers,
    duplex: "half",
  } as RequestInit & { duplex: "half" });
}

describe("dashboard request body limits", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("uses a bounded default and accepts a positive configured byte limit", () => {
    expect(getDashboardMaxRequestBytes({})).toBe(DEFAULT_DASHBOARD_MAX_REQUEST_BYTES);
    expect(getDashboardMaxRequestBytes({ DASHBOARD_MAX_REQUEST_BYTES: "2048" })).toBe(2048);
  });

  it.each(["0", "-1", "1.5", "not-a-number", "9007199254740992"])(
    "rejects invalid configured limit %s",
    (value) => {
      expect(() => getDashboardMaxRequestBytes({ DASHBOARD_MAX_REQUEST_BYTES: value })).toThrow(
        /Invalid DASHBOARD_MAX_REQUEST_BYTES/,
      );
    },
  );

  it("rejects a declared body larger than the limit before reading it", async () => {
    const body = new ReadableStream<Uint8Array>({ start: (controller) => controller.close() });
    const request = new Request("http://host.test/api/dashboard/upload", {
      method: "POST",
      headers: { "content-length": "9" },
      body,
      duplex: "half",
    } as RequestInit & { duplex: "half" });

    await expect(readDashboardRequestBody(request, 8)).rejects.toBeInstanceOf(DashboardRequestBodyTooLargeError);
    expect(request.bodyUsed).toBe(false);
  });

  it("rejects a declared length beyond JavaScript's safe integer range", async () => {
    const request = new Request("http://host.test/api/dashboard/upload", {
      method: "POST",
      headers: { "content-length": "9007199254740992" },
      body: "x",
    });

    await expect(readDashboardRequestBody(request, 8)).rejects.toBeInstanceOf(DashboardRequestBodyTooLargeError);
  });

  it("accepts a body exactly at the configured limit and returns a replayable buffer", async () => {
    const expected = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]);
    const request = streamRequest([expected], { "content-length": String(expected.byteLength) });

    const body = await readDashboardRequestBody(request, expected.byteLength);

    expect(new Uint8Array(body)).toEqual(expected);
    expect(new Uint8Array(body)).toEqual(expected);
  });

  it.each([
    ["missing Content-Length", undefined],
    ["incorrect Content-Length", { "content-length": "3" }],
  ])("rejects an actual body above the limit when %s", async (_description, headers) => {
    const cancelled = vi.fn();
    const request = streamRequest([new Uint8Array(4), new Uint8Array(5)], headers, cancelled);

    await expect(readDashboardRequestBody(request, 8)).rejects.toBeInstanceOf(DashboardRequestBodyTooLargeError);
    expect(cancelled).toHaveBeenCalled();
  });
});
