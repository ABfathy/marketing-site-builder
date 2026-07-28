import { afterEach, describe, expect, it, vi } from "vitest";
import { shouldUnoptimizeMedia } from "@/lib/cms/media";

afterEach(() => vi.unstubAllEnvs());

describe("CMS media loading", () => {
  it("keeps local CMS images direct-loadable for production smoke tests", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(shouldUnoptimizeMedia("http://localhost:1337/uploads/image.jpg")).toBe(true);
    expect(shouldUnoptimizeMedia("http://127.0.0.1:1337/uploads/image.jpg")).toBe(true);
  });

  it("keeps production media optimization for remote CMS hosts", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(shouldUnoptimizeMedia("https://cms.example.com/uploads/image.jpg")).toBe(false);
  });
});
