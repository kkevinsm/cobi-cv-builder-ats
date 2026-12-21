import { describe, expect, it } from "vitest";
import { runAtsChecks } from "@/lib/ats/rules";
import { DEFAULT_STYLE } from "@/lib/schema/templates";
import type { Resume } from "@/lib/schema/resume";

const base = (over: Partial<Resume> = {}): Resume => ({
  schemaVersion: 1, id: "r", name: "x", updatedAt: "", style: DEFAULT_STYLE,
  header: { fullName: "A", email: "a@b.co", phone: "0812345678", links: [] },
  sections: [], ...over,
});
const ids = (r: Resume, ctx = {}) => runAtsChecks(r, ctx).map((i) => i.id);

describe("ats rules", () => {
  it("clean resume has no issues", () => expect(ids(base())).toEqual([]));
  it("flags missing email/phone", () => {
    const r = base({ header: { fullName: "A", links: [] } });
    expect(ids(r)).toEqual(expect.arrayContaining(["email-missing", "phone-missing"]));
  });
  it("flags nonstandard section and suggests", () => {
    const r = base({ sections: [{ id: "s1", title: "My Journey", visible: true, blocks: [] }] });
    const i = runAtsChecks(r).find((x) => x.id === "section-s1");
    expect(i?.suggestion).toContain("Work Experience");
  });
  it("flags undated entry, mixed dates, emoji, pages; never flags bullet length", () => {
    const entry = (id: string, start?: string) => ({ id, type: "entry" as const, title: "T", current: false, start, bullets: [{ id: "b" + id, text: id === "e1" ? "x".repeat(250) + " 🚀" : "ok" }] });
    const r = base({ sections: [{ id: "s", title: "Experience", visible: true, blocks: [entry("e1"), entry("e2", "Jan 2025"), entry("e3", "01/2024")] }] });
    const found = ids(r, { pageCount: 3 });
    expect(found).toEqual(expect.arrayContaining(["nodate-e1", "date-mixed", "risky-be1", "pages"]));
    expect(found.some((id) => id.startsWith("long-"))).toBe(false);
  });
});
