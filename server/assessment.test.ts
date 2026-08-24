import { describe, expect, it } from "vitest";
import { createFallbackAssessment, createGeminiAssessment, generatePreliminaryAssessment, hasGeminiApiKey, sanitiseGeminiError, verifyGeminiCredential } from "./assessment";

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

  it("classifies Gemini quota exhaustion accurately without exposing provider details", () => {
    expect(sanitiseGeminiError(new Error("HTTP 429 RESOURCE_EXHAUSTED: quota exceeded"))).toBe("quota-exhausted");
  });

  it("classifies rate limits and keeps unavailable providers on the safe fallback path", () => {
    expect(sanitiseGeminiError(new Error("Rate limit reached"))).toBe("quota-exhausted");
    expect(sanitiseGeminiError(new Error("Service unavailable"))).toBe("request-failed");
  });

  it("maps a successful Gemini response into the required structured live-assessment source", () => {
    const assessment = createGeminiAssessment(
      { animal: "Cow", symptoms: "Reduced movement after slipping.", urgencyHint: "HIGH" },
      { animalType: "Cow", conditionCategory: "Possible mobility concern", urgency: "HIGH", confidence: 81, summary: "Reported movement changes warrant prompt veterinary review.", recommendedAction: "Contact a veterinarian promptly." }
    );

    expect(assessment.source).toBe("gemini");
    expect(assessment.animal).toBe("Cow");
    expect(assessment.recommendedActions).toEqual(["Contact a veterinarian promptly."]);
    expect(assessment.disclaimer).toContain("does not replace professional veterinary diagnosis");
  });
});

const runLiveGeminiTests = process.env.RUN_LIVE_GEMINI_TESTS === "true";

describe.skipIf(!runLiveGeminiTests)("Gemini server credential", () => {
  it("is available only to the server-side assessment integration", async () => {
    expect(hasGeminiApiKey()).toBe(true);
    const verification = await verifyGeminiCredential();
    expect(verification.isValid, `Gemini credential verification failed: ${verification.reason}`).toBe(true);
  }, 30_000);
});

describe.skipIf(!runLiveGeminiTests)("Gemini multimodal preliminary assessment", () => {
  it("accepts image bytes and returns a safe structured preliminary assessment", async () => {
    const assessment = await generatePreliminaryAssessment({
      animal: "Cow",
      symptoms: "The animal is limping and has reduced movement after slipping.",
      urgencyHint: "HIGH",
      location: "Meerut rural belt",
      image: {
        mimeType: "image/png",
        data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9WlcnzQAAAAASUVORK5CYII=",
      },
    });

    expect(assessment.source).toBe("gemini");
    expect(["HIGH", "MEDIUM", "LOW"]).toContain(assessment.urgency);
    expect(assessment.summary.toLowerCase()).not.toContain("definitive diagnosis");
    expect(assessment.disclaimer).toContain("does not replace professional veterinary diagnosis");
    expect(assessment.recommendedActions).toHaveLength(1);
  }, 45_000);

  it("uses the deterministic fallback when Gemini is unavailable", async () => {
    const originalKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const assessment = await generatePreliminaryAssessment({ animal: "Goat", symptoms: "Mild skin irritation and scratching." });
      expect(assessment.source).toBe("demo-fallback");
      expect(assessment.urgency).toBe("MEDIUM");
    } finally {
      process.env.GEMINI_API_KEY = originalKey;
    }
  });
});
