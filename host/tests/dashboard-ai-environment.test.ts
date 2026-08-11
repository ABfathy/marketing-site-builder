import { describe, expect, it } from "vitest";
import { getDashboardAiEnvironment, isDashboardAiEnabled } from "@/lib/dashboard/ai/environment";
import { consumeDashboardAiRateLimit, resetDashboardAiRateLimitForTests } from "@/lib/dashboard/ai/rate-limit";

describe("Dashboard AI rollout settings", () => {
  it("is disabled by default and validates provider configuration", () => {
    expect(getDashboardAiEnvironment({}).enabled).toBe(false);
    expect(getDashboardAiEnvironment({}).model).toBe("gemini-3.5-flash");
    expect(getDashboardAiEnvironment({
      DASHBOARD_AI_ENABLED: "true",
      GOOGLE_CLOUD_PROJECT: "marketing-builder",
      GEMINI_MODEL: "models/gemini-3.5-flash",
    })).toMatchObject({
      enabled: true,
      project: "marketing-builder",
      location: "global",
      model: "gemini-3.5-flash",
    });
    expect(isDashboardAiEnabled({ DASHBOARD_AI_ENABLED: "sometimes" })).toBe(false);
    expect(() => getDashboardAiEnvironment({ GEMINI_MODEL: "../unsafe" })).toThrow(/GEMINI_MODEL/);
    expect(() => getDashboardAiEnvironment({ GOOGLE_CLOUD_LOCATION: "../unsafe" })).toThrow(/GOOGLE_CLOUD_LOCATION/);
  });

  it("limits a pilot user to ten requests per minute", () => {
    resetDashboardAiRateLimitForTests();
    for (let index = 0; index < 10; index += 1) expect(consumeDashboardAiRateLimit(7, 1_000 + index).allowed).toBe(true);
    expect(consumeDashboardAiRateLimit(7, 2_000)).toMatchObject({ allowed: false });
    expect(consumeDashboardAiRateLimit(8, 2_000).allowed).toBe(true);
  });
});
