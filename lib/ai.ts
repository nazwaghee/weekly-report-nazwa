import { google } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import { generationResultSchema, type GenerationResult } from "./schema";
import { SYSTEM_PROMPT, buildUserPrompt, type PromptContext } from "./prompt";

const DEFAULT_MODEL = "gemini-3.5-flash";
const FALLBACK_MODELS = ["gemini-3.5-flash-lite", "gemini-3.5-flash"];

export function getGeminiModelId(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
}

function getModelCandidates(): string[] {
  const preferred = getGeminiModelId();
  return [preferred, ...FALLBACK_MODELS.filter((model) => model !== preferred)];
}

function isRetryableModelError(error: unknown): boolean {
  const statusCode = (error as { statusCode?: number } | null)?.statusCode;
  return statusCode === 404 || statusCode === 429 || statusCode === 503;
}

export async function generateReportDraft(
  context: PromptContext,
): Promise<GenerationResult> {
  let lastError: unknown;

  for (const [index, modelId] of getModelCandidates().entries()) {
    try {
      const result = await generateText({
        model: google(modelId),
        output: Output.object({
          schema: generationResultSchema,
          name: "weekly_report_draft",
          description:
            "Penilaian kualitas MoM dan konten laporan progress mingguan yang hanya berisi apa yang ada di MoM.",
        }),
        system: SYSTEM_PROMPT,
        prompt: buildUserPrompt(context),
        temperature: 0.2,
        maxRetries: 2,
      });
      // Validasi ulang dengan zod agar aman type-wise dan runtime.
      const output = await result.output;
      return generationResultSchema.parse(output);
    } catch (error) {
      lastError = error;
      const hasNext = index < getModelCandidates().length - 1;
      if (!hasNext || !isRetryableModelError(error)) {
        throw error;
      }
      console.warn(`[ai] model ${modelId} gagal, mencoba fallback...`);
    }
  }

  throw lastError ?? new Error("Gagal membuat draft.");
}
