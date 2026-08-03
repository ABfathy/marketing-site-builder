import { describe, expect, it } from "vitest";
import robots from "@/app/robots";

describe("robots policy", () => {
  it("keeps the platform dashboard out of search indexing", () => {
    const policy = robots();
    const disallowed = Array.isArray(policy.rules) ? policy.rules.flatMap((rule) => rule.disallow ?? []) : policy.rules?.disallow ?? [];

    expect(disallowed).toContain("/organizations");
  });
});
