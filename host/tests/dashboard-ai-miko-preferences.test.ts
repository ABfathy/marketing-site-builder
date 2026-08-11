import { describe, expect, it, vi } from "vitest";
import {
  MIKO_TUCKED_STORAGE_KEY,
  readMikoTuckedPreference,
  writeMikoTuckedPreference,
} from "@/lib/dashboard/ai/miko-preferences";

describe("Miko tuck preference", () => {
  it("only restores the explicit tucked value", () => {
    expect(readMikoTuckedPreference({ getItem: () => "true" })).toBe(true);
    expect(readMikoTuckedPreference({ getItem: () => "false" })).toBe(false);
    expect(readMikoTuckedPreference({ getItem: () => null })).toBe(false);
    expect(readMikoTuckedPreference({ getItem: () => "1" })).toBe(false);
  });

  it("uses the stable browser key and serializes both states", () => {
    const setItem = vi.fn();

    expect(writeMikoTuckedPreference({ setItem }, true)).toBe(true);
    expect(writeMikoTuckedPreference({ setItem }, false)).toBe(true);
    expect(setItem).toHaveBeenNthCalledWith(1, MIKO_TUCKED_STORAGE_KEY, "true");
    expect(setItem).toHaveBeenNthCalledWith(2, MIKO_TUCKED_STORAGE_KEY, "false");
  });

  it("falls back safely when browser storage is blocked", () => {
    expect(readMikoTuckedPreference({ getItem: () => { throw new Error("blocked"); } })).toBe(false);
    expect(writeMikoTuckedPreference({ setItem: () => { throw new Error("blocked"); } }, true)).toBe(false);
  });
});
