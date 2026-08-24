import { describe, expect, it } from "vitest";
import { answerWorkspaceQuestion, createWorkspaceFallbackAnswer, type WorkspaceCaseContext } from "./caseAssistant";

const cases: WorkspaceCaseContext[] = [
  {
    id: "JR-2026-1024",
    animal: "Gauri · C1024",
    species: "Cow",
    urgency: "HIGH",
    status: "UNDER TREATMENT",
    location: "Meerut rural belt",
    symptoms: "Difficulty walking after slipping near the shed.",
    assignedVet: "Dr. Ankit Sharma",
    createdAt: "11:10",
    conditionCategory: "Possible injury or mobility concern",
    treatment: "Field review completed. Supportive care plan logged.",
    vaccine: "FMD vaccine · recorded today",
    followUp: "30 Aug 2026 · 10:30",
  },
];

describe("JeevRakshak workspace assistant fallback", () => {
  it("answers status questions from the active case without claiming a diagnosis", () => {
    const answer = createWorkspaceFallbackAnswer("What is the current case status?", cases, "JR-2026-1024");
    expect(answer).toContain("UNDER TREATMENT");
    expect(answer).toContain("not a veterinary diagnosis");
  });

  it("answers vaccination and follow-up questions from workspace data", () => {
    const answer = createWorkspaceFallbackAnswer("When is the next vaccination follow-up?", cases, "JR-2026-1024");
    expect(answer).toContain("FMD vaccine");
    expect(answer).toContain("30 Aug 2026");
  });

  it("combines treatment and follow-up facts when both are requested", () => {
    const answer = createWorkspaceFallbackAnswer("Summarize the treatment and follow-up history", cases, "JR-2026-1024");
    expect(answer).toContain("Field review completed");
    expect(answer).toContain("30 Aug 2026");
  });

  it("uses a Gemini-labelled workspace response when the injected live generator succeeds", async () => {
    const originalKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = "test-key";
    try {
      const response = await answerWorkspaceQuestion(
        { question: "What is the current case status?", cases, activeCaseId: "JR-2026-1024" },
        async (prompt) => {
          expect(prompt).toContain("JR-2026-1024");
          return "The current workspace status is under treatment.";
        }
      );
      expect(response.source).toBe("gemini");
      expect(response.answer).toContain("under treatment");
      expect(response.answer).toContain("not a veterinary diagnosis");
    } finally {
      process.env.GEMINI_API_KEY = originalKey;
    }
  });

  it("uses workspace demonstration guidance when the injected live generator is quota-limited", async () => {
    const originalKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = "test-key";
    try {
      const response = await answerWorkspaceQuestion(
        { question: "When is the next vaccination follow-up?", cases, activeCaseId: "JR-2026-1024" },
        async () => { throw new Error("429 RESOURCE_EXHAUSTED"); }
      );
      expect(response.source).toBe("demo-fallback");
      expect(response.fallbackReason).toBe("quota-exhausted");
      expect(response.answer).toContain("FMD vaccine");
      expect(response.answer).not.toContain("RESOURCE_EXHAUSTED");
    } finally {
      process.env.GEMINI_API_KEY = originalKey;
    }
  });
});
