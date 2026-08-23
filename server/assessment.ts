import { invokeLLM, listLLMModels } from "./_core/llm";

export type Urgency = "HIGH" | "MEDIUM" | "LOW";

export type PreliminaryAssessment = {
  animal: string;
  conditionCategory: string;
  urgency: Urgency;
  confidence: number;
  summary: string;
  riskIndicators: string[];
  recommendedActions: string[];
  disclaimer: string;
  source: "ai" | "demo-fallback";
};

export type AssessmentInput = {
  animal: string;
  symptoms: string;
  urgencyHint?: Urgency;
  location?: string;
};

const DISCLAIMER =
  "AI assessment is preliminary and does not replace professional veterinary diagnosis.";

const highSignals = /bleed|blood|unable|can't stand|cannot stand|collapsed|collapse|difficulty walking|limp|limping|severe pain|poison|bite|accident|not breathing|labor|calving/i;
const mediumSignals = /skin|rash|cough|fever|not eating|reduced appetite|diarrh|vomit|wound|swelling|letharg|weak|irritation/i;

function clampConfidence(value: unknown): number {
  const numberValue = typeof value === "number" ? value : 70;
  return Math.max(45, Math.min(90, Math.round(numberValue)));
}

function normaliseUrgency(value: unknown): Urgency {
  const candidate = String(value ?? "").toUpperCase();
  if (candidate === "HIGH" || candidate === "MEDIUM" || candidate === "LOW") return candidate;
  return "MEDIUM";
}

export function createFallbackAssessment(input: AssessmentInput): PreliminaryAssessment {
  const narrative = input.symptoms.trim() || "No specific observations were provided.";
  const urgency = input.urgencyHint ?? (highSignals.test(narrative) ? "HIGH" : mediumSignals.test(narrative) ? "MEDIUM" : "LOW");
  const lowerCaseAnimal = input.animal.toLowerCase();
  const isSkinConcern = /skin|rash|irritation|itch/i.test(narrative);
  const isMobilityConcern = /walk|limp|leg|stand|injur/i.test(narrative);

  const conditionCategory = isMobilityConcern
    ? "Possible injury or mobility concern"
    : isSkinConcern
      ? "Possible dermatological concern"
      : urgency === "HIGH"
        ? "Possible acute health concern"
        : urgency === "MEDIUM"
          ? "Possible health concern requiring review"
          : "No obvious emergency indicator from the provided information";

  const riskIndicators = urgency === "HIGH"
    ? ["Reported signs may require prompt in-person evaluation", "Case should be prioritised for veterinary contact"]
    : urgency === "MEDIUM"
      ? ["Symptoms warrant monitoring and a veterinary review", "Escalate if signs worsen or new red flags appear"]
      : ["No emergency indicator was identified from the description alone", "Continue observation and keep routine care records current"];

  const recommendedActions = urgency === "HIGH"
    ? ["Contact an available veterinarian promptly", "Keep the animal safe, calm, and away from further hazards", "Do not delay professional evaluation if condition worsens"]
    : urgency === "MEDIUM"
      ? ["Request a veterinary review within the recommended response window", "Record changes in appetite, movement, and behaviour", "Keep fresh water and a calm environment available"]
      : ["Continue to observe the animal", "Record any change in symptoms", "Check whether preventative care is up to date"];

  return {
    animal: input.animal || "Animal",
    conditionCategory,
    urgency,
    confidence: urgency === "HIGH" ? 82 : urgency === "MEDIUM" ? 74 : 62,
    summary: `The reported observations for this ${lowerCaseAnimal || "animal"} suggest ${conditionCategory.toLowerCase()}. A qualified veterinarian should make all diagnostic and treatment decisions.`,
    riskIndicators,
    recommendedActions,
    disclaimer: DISCLAIMER,
    source: "demo-fallback",
  };
}

function isAssessment(value: unknown): value is Omit<PreliminaryAssessment, "source" | "disclaimer"> {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.animal === "string" && typeof record.conditionCategory === "string" &&
    typeof record.summary === "string" && Array.isArray(record.riskIndicators) && Array.isArray(record.recommendedActions);
}

export async function generatePreliminaryAssessment(input: AssessmentInput): Promise<PreliminaryAssessment> {
  const fallback = createFallbackAssessment(input);
  try {
    const { data: models } = await listLLMModels();
    const model = models.find((item) => item.id === "gpt-5-mini")?.id ?? models[0]?.id;
    if (!model) return fallback;

    const result = await invokeLLM({
      model,
      messages: [
        {
          role: "system",
          content: "You are JeevRakshak's preliminary animal-health guidance assistant. Never diagnose, prescribe medication, or claim certainty. Produce only non-diagnostic risk guidance intended to help coordinate a veterinary response. If an emergency-like sign is described, recommend prompt professional contact."
        },
        {
          role: "user",
          content: `Create a preliminary, non-diagnostic assessment for a reported ${input.animal}. Observations: ${input.symptoms || "None provided"}. Reported location: ${input.location || "Not provided"}. Optional reporter urgency: ${input.urgencyHint || "Not provided"}.`
        }
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "preliminary_animal_assessment",
          strict: true,
          schema: {
            type: "object",
            properties: {
              animal: { type: "string" },
              conditionCategory: { type: "string" },
              urgency: { type: "string", enum: ["HIGH", "MEDIUM", "LOW"] },
              confidence: { type: "number" },
              summary: { type: "string" },
              riskIndicators: { type: "array", items: { type: "string" } },
              recommendedActions: { type: "array", items: { type: "string" } }
            },
            required: ["animal", "conditionCategory", "urgency", "confidence", "summary", "riskIndicators", "recommendedActions"],
            additionalProperties: false
          }
        }
      },
      maxTokens: 700,
    });

    const content = result.choices[0]?.message?.content;
    const parsed = typeof content === "string" ? JSON.parse(content) : null;
    if (!isAssessment(parsed)) return fallback;

    return {
      animal: parsed.animal || fallback.animal,
      conditionCategory: parsed.conditionCategory,
      urgency: normaliseUrgency(parsed.urgency),
      confidence: clampConfidence(parsed.confidence),
      summary: parsed.summary,
      riskIndicators: parsed.riskIndicators.filter((item): item is string => typeof item === "string").slice(0, 3),
      recommendedActions: parsed.recommendedActions.filter((item): item is string => typeof item === "string").slice(0, 3),
      disclaimer: DISCLAIMER,
      source: "ai",
    };
  } catch (error) {
    console.warn("[JeevRakshak] Preliminary assessment fell back to demo guidance", error);
    return fallback;
  }
}
