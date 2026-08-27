export type AiSource = "gemini" | "demo-fallback";

export function getAssessmentSourceCopy(source: AiSource) {
  return source === "gemini"
    ? {
        title: "Gemini AI-Assisted Assessment",
        message: "Gemini provided this preliminary, non-diagnostic assessment.",
      }
    : {
        title: "Demonstration AI Assessment",
        message: "Live AI analysis is currently unavailable. Showing a demonstration assessment.",
      };
}

export function getWorkspaceAssistantSourceCopy(source: AiSource) {
  return source === "gemini"
    ? "Gemini AI-assisted workspace response."
    : "Live AI is currently unavailable. Showing workspace demonstration guidance.";
}
