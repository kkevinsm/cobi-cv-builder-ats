import { describe, expect, it } from "vitest";
import { ResumeSchema, parseResume } from "@/lib/schema/resume";
import sampleFixture from "@/fixtures/sample-resume.json";
import skillsFixture from "@/fixtures/skills-achievements.json";

describe("ResumeSchema", () => {
  it("validates sample-resume fixture", () => {
    const parsed = parseResume(sampleFixture);
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.header.fullName).toBe("Rina Wulandari");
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
    const badVersion = { ...sampleFixture, schemaVersion: 2 };
    expect(ResumeSchema.safeParse(badVersion).success).toBe(false);

    const badBodySize = {
      ...sampleFixture,
      style: { ...sampleFixture.style, bodySize: 20 },
    };
    expect(ResumeSchema.safeParse(badBodySize).success).toBe(false);
  });
});
