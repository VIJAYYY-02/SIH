import { describe, expect, it } from "vitest";
import { getAssessmentSourceCopy, getWorkspaceAssistantSourceCopy } from "./aiStatus";

describe("AI availability labels", () => {
  it("clearly labels live Gemini assessment output", () => {
    const live = getAssessmentSourceCopy("gemini");
    expect(live.title).toBe("Gemini AI-Assisted Assessment");
    expect(live.message).toContain("Gemini provided");
  });

  it("clearly labels a demonstration assessment without a technical error", () => {
    const fallback = getAssessmentSourceCopy("demo-fallback");
    expect(fallback.title).toBe("Demonstration AI Assessment");
    expect(fallback.message).toBe("Live AI analysis is currently unavailable. Showing a demonstration assessment.");
    expect(fallback.message).not.toMatch(/quota|resource_exhausted|api key/i);
  });

  it("keeps workspace fallback guidance honest and user-friendly", () => {
    const fallback = getWorkspaceAssistantSourceCopy("demo-fallback");
    expect(fallback).toContain("Live AI is currently unavailable");
    expect(fallback).not.toMatch(/quota|resource_exhausted|api key/i);
  });

  it("identifies a live workspace answer without conflating it with a demonstration", () => {
    expect(getWorkspaceAssistantSourceCopy("gemini")).toBe("Gemini AI-assisted workspace response.");
  });
});
