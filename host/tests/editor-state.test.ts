import { describe, expect, it } from "vitest";
import { applyEditorFieldUpdate, areEditorRevisionsCurrent } from "@/lib/dashboard/editor-state";

describe("dashboard editor state updates", () => {
  it("preserves sibling fields across queued object updates", () => {
    const initial = { metaTitle: "Old title", metaDescription: "Old description" };
    const withTitle = applyEditorFieldUpdate(initial, (current) => ({
      ...current,
      metaTitle: "New title",
    }));
    const withDescription = applyEditorFieldUpdate(withTitle, (current) => ({
      ...current,
      metaDescription: "New description",
    }));

    expect(withDescription).toEqual({
      metaTitle: "New title",
      metaDescription: "New description",
    });
  });

  it.each([
    { field: "label", value: "Read more" },
    { field: "href", value: "/stories" },
    { field: "body", value: "A considered note." },
  ])("applies a nested $field update to the latest record", ({ field, value }) => {
    const initial = { label: "Old label", href: "/old", body: "Old body" };
    const updated = applyEditorFieldUpdate(initial, (current) => ({
      ...current,
      [field]: value,
    }));

    expect(updated).toEqual({
      ...initial,
      [field]: value,
    });
  });

  it("continues only when page and site revisions still match the save", () => {
    expect(areEditorRevisionsCurrent(4, 4, 2, 2)).toBe(true);
    expect(areEditorRevisionsCurrent(5, 4, 2, 2)).toBe(false);
    expect(areEditorRevisionsCurrent(4, 4, 3, 2)).toBe(false);
  });
});
