import { getHostEnvironment, type HostEnvironment } from "@/lib/env";

export const TRUSTED_PROXY_HEADERS = {
  host: "x-forwarded-host",
  proto: "x-forwarded-proto",
  timestamp: "x-trusted-proxy-timestamp",
  signature: "x-trusted-proxy-signature",
} as const;

export const INTERNAL_AUTHORITY_HEADERS = {
  host: "x-trusted-authority-host",
  proto: "x-trusted-authority-proto",
} as const;

const CLOCK_SKEW_SECONDS = 5 * 60;
const HOSTNAME = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function utf8(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

function sha256(input: Uint8Array): Uint8Array {
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1,
    0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152,
    0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85,
    0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1,
    0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116,
    0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee,
    0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const bitLength = input.length * 8;
  const paddedLength = (((input.length + 9) + 63) >> 6) << 6;
  const padded = new Uint8Array(paddedLength);
  padded.set(input);
  padded[input.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(bitLength / 0x100000000));
  view.setUint32(padded.length - 4, bitLength >>> 0);
  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  for (let offset = 0; offset < padded.length; offset += 64) {
    const w = new Uint32Array(64);
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4);
    for (let i = 16; i < 64; i++) {
      const x = w[i - 15], y = w[i - 2];
      const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
      const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const s1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + s1 + ch + K[i] + w[i]) >>> 0;
      const s0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (s0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0; d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  const result = new Uint8Array(32);
  const output = new DataView(result.buffer);
  [h0, h1, h2, h3, h4, h5, h6, h7].forEach((value, index) => output.setUint32(index * 4, value));
  return result;
}

function hmacSha256(secret: string, message: string): Uint8Array {
  let key = utf8(secret);
  if (key.length > 64) key = sha256(key);
  const inner = new Uint8Array(64), outer = new Uint8Array(64);
  inner.fill(0x36); outer.fill(0x5c);
  key.forEach((byte, index) => { inner[index] ^= byte; outer[index] ^= byte; });
  const innerInput = new Uint8Array(inner.length + utf8(message).length);
  innerInput.set(inner); innerInput.set(utf8(message), inner.length);
  const digest = sha256(innerInput);
  const outerInput = new Uint8Array(outer.length + digest.length);
  outerInput.set(outer); outerInput.set(digest, outer.length);
  return sha256(outerInput);
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let result = 0;
  for (let index = 0; index < left.length; index++) result |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return result === 0;
}

export function trustedProxySignature(secret: string, timestamp: number | string, host: string, protocol: string): string {
  return base64Url(hmacSha256(secret, `v1.${timestamp}.${host}.${protocol}`));
}

function oneHeader(headers: Headers, name: string): string | undefined {
  const value = headers.get(name)?.trim();
  return value && !value.includes(",") ? value : undefined;
}

function hostnameFromHost(host: string): string | undefined {
  try {
    const url = new URL(`http://${host}`);
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return undefined;
    const hostname = url.hostname.toLowerCase();
    if (!HOSTNAME.test(hostname) && !LOCAL_HOSTS.has(hostname)) return undefined;
    return hostname;
  } catch { return undefined; }
}

function validHost(host: string, environment: HostEnvironment): boolean {
  const hostname = hostnameFromHost(host);
  if (!hostname) return false;
  if (environment.cacheStage !== "production" && (LOCAL_HOSTS.has(hostname) || hostname.endsWith(".localhost"))) return true;
  const dashboard = environment.dashboardDomain ?? (environment.rootDomain ? `dashboard.${environment.rootDomain}` : undefined);
  if (dashboard && hostname === dashboard) return true;
  if (!environment.rootDomain) return environment.cacheStage !== "production" && (hostname.startsWith("dashboard.") || hostname.endsWith(".test"));
  if (hostname === environment.rootDomain) return true;
  const suffix = `.${environment.rootDomain}`;
  if (!hostname.endsWith(suffix)) return false;
  const prefix = hostname.slice(0, -suffix.length);
  return Boolean(prefix) && !prefix.includes(".") && prefix !== "dashboard" && HOSTNAME.test(prefix);
}

export type RequestAuthority = {
  host: string;
  protocol: "http" | "https";
  origin: string;
  trustedProxy: boolean;
};

export function isAllowedAuthorityHost(host: string, environment = getHostEnvironment()): boolean {
  return validHost(host, environment);
}

export function resolveRequestAuthority(
  headers: Headers,
  requestUrl?: string,
  environment = getHostEnvironment(),
  allowInternal = false,
): RequestAuthority | null {
  const internalHost = allowInternal ? oneHeader(headers, INTERNAL_AUTHORITY_HEADERS.host) : undefined;
  const internalProto = allowInternal ? oneHeader(headers, INTERNAL_AUTHORITY_HEADERS.proto) : undefined;
  if (internalHost && (internalProto === "http" || internalProto === "https") && validHost(internalHost, environment)) {
    return { host: internalHost.toLowerCase(), protocol: internalProto, origin: `${internalProto}://${internalHost.toLowerCase()}`, trustedProxy: true };
  }

  const directHost = oneHeader(headers, "host") ?? (requestUrl ? (() => { try { return new URL(requestUrl).host; } catch { return undefined; } })() : undefined);
  const directProto = requestUrl ? (() => { try { const protocol = new URL(requestUrl).protocol; return protocol === "http:" || protocol === "https:" ? protocol.slice(0, -1) as "http" | "https" : undefined; } catch { return undefined; } })() : undefined;
  const forwardedHost = oneHeader(headers, TRUSTED_PROXY_HEADERS.host);
  const forwardedProto = oneHeader(headers, TRUSTED_PROXY_HEADERS.proto);
  const timestamp = oneHeader(headers, TRUSTED_PROXY_HEADERS.timestamp);
  const signature = oneHeader(headers, TRUSTED_PROXY_HEADERS.signature);
  const numericTimestamp = timestamp && /^\d{1,16}$/.test(timestamp) ? Number(timestamp) : NaN;
  const forwardedIsTrusted = Boolean(
    environment.trustedProxySecret && forwardedHost && (forwardedProto === "http" || forwardedProto === "https") && timestamp && signature
      && Number.isSafeInteger(numericTimestamp) && Math.abs(Math.floor(Date.now() / 1000) - numericTimestamp) <= CLOCK_SKEW_SECONDS
      && validHost(forwardedHost, environment)
      && constantTimeEqual(signature, trustedProxySignature(environment.trustedProxySecret, timestamp, forwardedHost, forwardedProto)),
  );
  const host = forwardedIsTrusted ? forwardedHost : directHost;
  if (!host || !validHost(host, environment)) return null;
  const protocol = forwardedIsTrusted ? forwardedProto as "http" | "https" : directProto ?? (hostnameFromHost(host)?.endsWith("localhost") || hostnameFromHost(host) === "127.0.0.1" || hostnameFromHost(host) === "[::1]" ? "http" : "https");
  return { host: host.toLowerCase(), protocol, origin: `${protocol}://${host.toLowerCase()}`, trustedProxy: forwardedIsTrusted };
}

export function authorityHeaders(authority: RequestAuthority): Headers {
  const headers = new Headers();
  headers.set(INTERNAL_AUTHORITY_HEADERS.host, authority.host);
  headers.set(INTERNAL_AUTHORITY_HEADERS.proto, authority.protocol);
  return headers;
}