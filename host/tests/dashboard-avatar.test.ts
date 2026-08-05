import { describe, expect, it } from "vitest";
import { avatarPaletteFor } from "../lib/dashboard/avatar";

describe("dashboard avatar palettes", () => {
  it("keeps an identity stable within a theme", () => {
    expect(avatarPaletteFor("Owner@Example.com", "dark")).toEqual(
      avatarPaletteFor(" owner@example.com ", "dark"),
    );
  });

  it("uses coordinated but distinct palettes in light and dark themes", () => {
    expect(avatarPaletteFor("owner@example.com", "light")).not.toEqual(
      avatarPaletteFor("owner@example.com", "dark"),
    );
  });

  it("returns a fresh palette so the avatar library cannot mutate shared colors", () => {
    const firstPalette = avatarPaletteFor("owner@example.com", "dark");
    firstPalette[0] = "#000000";

    expect(avatarPaletteFor("owner@example.com", "dark")[0]).not.toBe("#000000");
  });
});
