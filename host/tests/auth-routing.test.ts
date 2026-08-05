import { describe, expect, it } from "vitest";
import { safeReturnTo } from "@/lib/auth/routing";

describe("safe dashboard return paths", () => {
  it("allows internal paths", () => {
    expect(safeReturnTo("/organizations/acme/sites/atelier")).toBe("/organizations/acme/sites/atelier");
  });

  it("rejects protocol-relative and backslash-based external paths", () => {
    expect(safeReturnTo("//evil.example")).toBe("/organizations");
    expect(safeReturnTo("/\\evil.example/path")).toBe("/organizations");
  });
});
