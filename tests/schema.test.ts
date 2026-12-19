import { describe, expect, it } from "vitest";
import { ResumeSchema, parseResume } from "@/lib/schema/resume";
import kevinFixture from "@/fixtures/kevin-v13-swe.json";
import skillsFixture from "@/fixtures/skills-achievements.json";

describe("ResumeSchema", () => {
  it("validates kevin-v13-swe fixture", () => {
    const parsed = parseResume(kevinFixture);
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.header.fullName).toBe("Kevin Safrisal Maulana");
    expect(parsed.sections.length).toBeGreaterThanOrEqual(4);
  });

  it("validates skills-achievements fixture", () => {
    const parsed = parseResume(skillsFixture);
    expect(parsed.sections).toHaveLength(1);
    expect(parsed.sections[0].blocks[0].type).toBe("subheading");
    const labeledLines = parsed.sections[0].blocks.filter((b) => b.type === "labeledLine");
    expect(labeledLines.length).toBe(7);
    expect(labeledLines.filter((b) => b.type === "labeledLine" && b.bulleted)).toHaveLength(3);
  });

  it("rejects invalid schemaVersion and out-of-range style values", () => {
    const badVersion = { ...kevinFixture, schemaVersion: 2 };
    expect(ResumeSchema.safeParse(badVersion).success).toBe(false);

    const badBodySize = {
      ...kevinFixture,
      style: { ...kevinFixture.style, bodySize: 20 },
    };
    expect(ResumeSchema.safeParse(badBodySize).success).toBe(false);
  });
});
