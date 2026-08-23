import type { Express, Request } from "express";
import multer from "multer";
import { generatePreliminaryAssessment, type Urgency } from "./assessment";

const allowedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5_500_000, files: 1 } });

function stringField(value: unknown, maximum: number): string {
  return typeof value === "string" ? value.slice(0, maximum) : "";
}

function urgencyField(value: unknown): Urgency | undefined {
  return value === "HIGH" || value === "MEDIUM" || value === "LOW" ? value : undefined;
}

function imageFromRequest(request: Request) {
  const file = request.file;
  if (!file || !allowedMimeTypes.has(file.mimetype)) return undefined;
  return { data: file.buffer.toString("base64"), mimeType: file.mimetype as "image/jpeg" | "image/png" | "image/webp" };
}

export function registerAssessmentUploadRoute(app: Express) {
  app.post("/api/assessment/preliminary", upload.single("image"), async (request, response) => {
    try {
      const animal = stringField(request.body.animal, 50);
      if (animal.length < 2) return response.status(400).json({ error: "Animal type is required." });
      const image = imageFromRequest(request);
      if (!image) return response.status(400).json({ error: "A supported animal image is required." });
      const assessment = await generatePreliminaryAssessment({
        animal,
        symptoms: stringField(request.body.symptoms, 1200),
        location: stringField(request.body.location, 160) || undefined,
        urgencyHint: urgencyField(request.body.urgencyHint),
        image,
      });
      return response.json(assessment);
    } catch {
      return response.status(500).json({ error: "The preliminary assessment could not be generated." });
    }
  });
}
