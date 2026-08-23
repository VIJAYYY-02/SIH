import { describe, expect, it } from "vitest";
import { createFallbackAssessment } from "./assessment";

describe("JeevRakshak preliminary assessment fallback", () => {
  it("prioritises reported mobility and injury signs without diagnosing", () => {
    const assessment = createFallbackAssessment({
      animal: "Cow",
      symptoms: "The cow is limping and cannot stand comfortably after an injury.",
    });

    expect(assessment.urgency).toBe("HIGH");
    expect(assessment.conditionCategory).toContain("injury");
    expect(assessment.summary.toLowerCase()).toContain("qualified veterinarian");
    expect(assessment.disclaimer).toContain("does not replace");
  });

  it("gives medium non-diagnostic guidance for a skin concern", () => {
    const assessment = createFallbackAssessment({ animal: "Goat", symptoms: "Mild skin irritation and scratching." });

    expect(assessment.urgency).toBe("MEDIUM");
    expect(assessment.conditionCategory).toContain("dermatological");
    expect(assessment.source).toBe("demo-fallback");
  });
});
