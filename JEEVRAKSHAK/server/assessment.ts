import { GoogleGenAI } from "@google/genai";

export type Urgency = "HIGH" | "MEDIUM" | "LOW";

export type ImagePayload = {
  data: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
};

export type PreliminaryAssessment = {
  animal: string;
  conditionCategory: string;
  urgency: Urgency;
  confidence: number;
  summary: string;
  riskIndicators: string[];
  recommendedActions: string[];
  disclaimer: string;
  source: "gemini" | "demo-fallback";
};

export type AssessmentInput = {
  animal: string;
  symptoms: string;
  urgencyHint?: Urgency;
  location?: string;
  image?: ImagePayload;
};

export type GeminiAssessmentResponse = {
  animalType: string;
  conditionCategory: string;
  urgency: Urgency;
  confidence: number;
  summary: string;
  recommendedAction: string;
};

const DISCLAIMER = "AI assessment is preliminary and does not replace professional veterinary diagnosis.";
const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-3.6-flash";
const highSignals = /bleed|blood|unable|can't stand|cannot stand|collapsed|collapse|difficulty walking|limp|limping|severe pain|poison|bite|accident|not breathing|labor|calving/i;
const mediumSignals = /skin|rash|cough|fever|not eating|reduced appetite|diarrh|vomit|wound|swelling|letharg|weak|irritation/i;

const geminiResponseSchema = {
  type: "object",
  properties: {
    animalType: { type: "string", description: "Observed or reported animal type. Do not overstate certainty." },
    conditionCategory: { type: "string", description: "A non-diagnostic concern category, such as possible injury or mobility concern." },
    urgency: { type: "string", enum: ["LOW", "MEDIUM", "HIGH"] },
    confidence: { type: "number", description: "Confidence from 0 to 100 for this preliminary classification." },
    summary: { type: "string", description: "Brief, non-diagnostic coordination summary." },
    recommendedAction: { type: "string", description: "One concise next action that directs the user to appropriate veterinary care or monitoring." },
  },
  required: ["animalType", "conditionCategory", "urgency", "confidence", "summary", "recommendedAction"],
  additionalProperties: false,
} as const;

function clampConfidence(value: unknown): number {
  const numberValue = typeof value === "number" ? value : 70;
  return Math.max(45, Math.min(90, Math.round(numberValue)));
}

function normaliseUrgency(value: unknown): Urgency {
  const candidate = String(value ?? "").toUpperCase();
  return candidate === "HIGH" || candidate === "MEDIUM" || candidate === "LOW" ? candidate : "MEDIUM";
}

function isGeminiAssessment(value: unknown): value is GeminiAssessmentResponse {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.animalType === "string" && typeof record.conditionCategory === "string" && typeof record.summary === "string" && typeof record.recommendedAction === "string" && typeof record.confidence === "number" && ["LOW", "MEDIUM", "HIGH"].includes(String(record.urgency));
}

function buildPrompt(input: AssessmentInput): string {
  return [
    "You are JeevRakshak's animal-health response assistant.",
    "Use the photo and report only for a PRELIMINARY, NON-DIAGNOSTIC care-coordination summary.",
    "Never state or imply a definitive medical diagnosis. Never prescribe medication, dosage, or treatment. A qualified veterinarian makes diagnosis and treatment decisions.",
    "Use cautious language such as 'possible', 'reported', or 'may warrant'. If concerning signs are visible or reported, recommend prompt veterinary contact.",
    `Reported animal type: ${input.animal}.`,
    `Reported observations: ${input.symptoms || "No specific observations provided."}.`,
    `Reported location: ${input.location || "Not provided"}.`,
    `Reporter urgency hint: ${input.urgencyHint || "Not provided"}.`,
    "Return only the requested JSON structure.",
  ].join("\n");
}

function buildGeminiContents(input: AssessmentInput) {
  const parts: Array<{ text: string } | { inlineData: ImagePayload }> = [{ text: buildPrompt(input) }];
  if (input.image) parts.push({ inlineData: input.image });
  return [{ role: "user" as const, parts }];
}

type GeminiSdkResult = {
  text?: unknown;
  candidates?: Array<{
    finishReason?: unknown;
    content?: {
      parts?: Array<{ text?: unknown }>;
    };
  }>;
};

function getGeminiText(result: unknown): string {
  if (!result || typeof result !== "object") return "";
  const response = result as GeminiSdkResult;
  if (typeof response.text === "string" && response.text.trim()) return response.text;
  return response.candidates?.flatMap((candidate) => candidate.content?.parts ?? []).map((part) => typeof part.text === "string" ? part.text : "").join("").trim() ?? "";
}

export function createFallbackAssessment(input: AssessmentInput): PreliminaryAssessment {
  const narrative = input.symptoms.trim() || "No specific observations were provided.";
  const urgency = input.urgencyHint ?? (highSignals.test(narrative) ? "HIGH" : mediumSignals.test(narrative) ? "MEDIUM" : "LOW");
  const lowerCaseAnimal = input.animal.toLowerCase();
  const isSkinConcern = /skin|rash|irritation|itch/i.test(narrative);
  const isMobilityConcern = /walk|limp|leg|stand|injur/i.test(narrative);
  const conditionCategory = isMobilityConcern ? "Possible injury or mobility concern" : isSkinConcern ? "Possible dermatological concern" : urgency === "HIGH" ? "Possible acute health concern" : urgency === "MEDIUM" ? "Possible health concern requiring review" : "No obvious emergency indicator from the provided information";
  const riskIndicators = urgency === "HIGH" ? ["Reported signs may require prompt in-person evaluation", "Case should be prioritised for veterinary contact"] : urgency === "MEDIUM" ? ["Symptoms warrant monitoring and a veterinary review", "Escalate if signs worsen or new red flags appear"] : ["No emergency indicator was identified from the description alone", "Continue observation and keep routine care records current"];
  const recommendedActions = urgency === "HIGH" ? ["Contact an available veterinarian promptly", "Keep the animal safe, calm, and away from further hazards", "Do not delay professional evaluation if condition worsens"] : urgency === "MEDIUM" ? ["Request a veterinary review within the recommended response window", "Record changes in appetite, movement, and behaviour", "Keep fresh water and a calm environment available"] : ["Continue to observe the animal", "Record any change in symptoms", "Check whether preventative care is up to date"];

  return { animal: input.animal || "Animal", conditionCategory, urgency, confidence: urgency === "HIGH" ? 82 : urgency === "MEDIUM" ? 74 : 62, summary: `The reported observations for this ${lowerCaseAnimal || "animal"} suggest ${conditionCategory.toLowerCase()}. A qualified veterinarian should make all diagnostic and treatment decisions.`, riskIndicators, recommendedActions, disclaimer: DISCLAIMER, source: "demo-fallback" };
}

export function createGeminiAssessment(input: AssessmentInput, parsed: GeminiAssessmentResponse): PreliminaryAssessment {
  const fallback = createFallbackAssessment(input);
  return {
    animal: parsed.animalType || fallback.animal,
    conditionCategory: parsed.conditionCategory,
    urgency: normaliseUrgency(parsed.urgency),
    confidence: clampConfidence(parsed.confidence),
    summary: parsed.summary,
    riskIndicators: ["Photo and reported observations were reviewed as preliminary guidance only."],
    recommendedActions: [parsed.recommendedAction],
    disclaimer: DISCLAIMER,
    source: "gemini",
  };
}

export function hasGeminiApiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export type GeminiVerification = {
  isValid: boolean;
  reason: "verified" | "not-configured" | "quota-exhausted" | "model-unavailable" | "access-denied" | "request-failed" | "empty-response";
};

export function sanitiseGeminiError(error: unknown): GeminiVerification["reason"] {
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  if (message.includes("429") || message.includes("quota") || message.includes("resource_exhausted") || message.includes("rate limit")) return "quota-exhausted";
  if (message.includes("404") || message.includes("not found") || message.includes("model")) return "model-unavailable";
  if (message.includes("401") || message.includes("403") || message.includes("api key") || message.includes("permission")) return "access-denied";
  return "request-failed";
}

export async function verifyGeminiCredential(): Promise<GeminiVerification> {
  if (!hasGeminiApiKey()) return { isValid: false, reason: "not-configured" };
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, apiVersion: "v1beta" });
    const result = await ai.models.generateContent({ model: GEMINI_MODEL, contents: "Respond with the single word OK.", config: { maxOutputTokens: 128 } });
    const hasCandidate = Array.isArray(result.candidates) && result.candidates.length > 0;
    return hasCandidate || getGeminiText(result).length > 0 ? { isValid: true, reason: "verified" } : { isValid: false, reason: "empty-response" };
  } catch (error) {
    return { isValid: false, reason: sanitiseGeminiError(error) };
  }
}

export async function generatePreliminaryAssessment(input: AssessmentInput): Promise<PreliminaryAssessment> {
  const fallback = createFallbackAssessment(input);
  if (!hasGeminiApiKey()) return fallback;
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, apiVersion: "v1beta" });
    const result = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: buildGeminiContents(input),
      config: { responseMimeType: "application/json", responseJsonSchema: geminiResponseSchema, maxOutputTokens: 4096, temperature: 0.2 },
    });
    const text = getGeminiText(result);
    const parsed = text ? JSON.parse(text) : null;
    if (!isGeminiAssessment(parsed)) {
      const candidateCount = Array.isArray((result as GeminiSdkResult).candidates) ? (result as GeminiSdkResult).candidates?.length ?? 0 : 0;
      const finishReason = (result as GeminiSdkResult).candidates?.[0]?.finishReason;
      console.warn("[Gemini] Preliminary assessment response was unusable; serving fallback", { candidateCount, finishReason: typeof finishReason === "string" ? finishReason : "unknown", hasText: Boolean(text) });
      return fallback;
    }
    return createGeminiAssessment(input, parsed);
  } catch (error) {
    console.warn("[Gemini] Preliminary assessment request was unavailable; serving fallback", { reason: sanitiseGeminiError(error) });
    return fallback;
  }
}
