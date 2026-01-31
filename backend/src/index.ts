import "dotenv/config";
import cors from "cors";
import express from "express";
import multer from "multer";
import { z } from "zod";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { PDFParse } from "pdf-parse";
import { env } from "./env.js";
import { createSupabaseAdminClient } from "./supabase.js";
import { healthRouter, v1Router } from "./routes/index.js";
import { errorHandler, authMiddleware, transcriptionLimiter, coachLimiter, defaultLimiter, pdfLimiter } from "./middleware/index.js";

export const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "10mb" }));

// Apply default rate limiting to all routes
app.use(defaultLimiter);

// Multer for file uploads (audio transcription)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB max (Whisper limit)
});

// Mount health router
app.use("/health", healthRouter);

// Mount v1 router (sessions, version)
app.use("/v1", v1Router);

// Minimal (optional) endpoint: aggregates by user_id using the server key.
// Phase 1 frontend reads insights directly via RLS; this exists mainly to prove
// the backend is runnable and ready for Phase 2 endpoints.
app.get("/v1/insights/:userId", async (req, res, next) => {
  try {
    const schema = z.object({ userId: z.string().uuid() });
    const parsed = schema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid userId" });
      return;
    }

    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      res.status(501).json({
        error:
          "Backend not configured for Supabase admin access. Set SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY)."
      });
      return;
    }

    const { userId } = parsed.data;
    const { data, error } = await supabase
      .from("practice_sessions")
      .select("duration_seconds, created_at")
      .eq("user_id", userId);

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    const totalSessions = data?.length ?? 0;
    const totalSeconds = (data ?? []).reduce(
      (sum, row) => sum + (row.duration_seconds ?? 0),
      0
    );
    const lastPracticedAt =
      (data ?? [])
        .map((r) => r.created_at as string | null)
        .filter(Boolean)
        .sort()
        .at(-1) ?? null;

    res.json({ totalSessions, totalSeconds, lastPracticedAt });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// Phase 2C: Transcription Endpoint
// ============================================================================

const TranscriptTokenSchema = z.object({
  text: z.string(),
  timeOffsetSeconds: z.number(),
  durationSeconds: z.number().optional(),
});

const TranscriptResponseSchema = z.object({
  fullText: z.string(),
  tokens: z.array(TranscriptTokenSchema),
});

app.post("/v1/transcribe", authMiddleware, transcriptionLimiter, upload.single("audio"), async (req, res, next) => {
  try {
    const e = env();
    const apiKey = e.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(501).json({
        error: "Transcription not configured. Set GEMINI_API_KEY environment variable.",
      });
      return;
    }

    if (!req.file) {
      res.status(400).json({ error: "No audio file provided" });
      return;
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: e.GEMINI_TRANSCRIBE_MODEL ?? "gemini-2.0-flash",
    });

    // Convert audio buffer to base64
    const audioBase64 = req.file.buffer.toString("base64");
    const mimeType = req.file.mimetype || "audio/webm";

    // Call Gemini with audio
    const result = await model.generateContent([
      {
        inlineData: {
          mimeType,
          data: audioBase64,
        },
      },
      {
        text: `Transcribe this audio recording accurately. Return ONLY the transcription text, nothing else. No explanations, no formatting, just the spoken words.`,
      },
    ]);

    const fullText = result.response.text().trim();

    // Split into word tokens (Gemini doesn't provide timestamps, so we estimate)
    const words = fullText.split(/\s+/).filter(Boolean);
    const tokens: z.infer<typeof TranscriptTokenSchema>[] = words.map((word, index) => ({
      text: word,
      timeOffsetSeconds: index * 0.3, // Rough estimate: ~3 words per second
    }));

    const response: z.infer<typeof TranscriptResponseSchema> = {
      fullText,
      tokens,
    };

    res.json(response);
  } catch (error) {
    console.error("[Transcribe] Error:", error);
    next(error);
  }
});

// ============================================================================
// PDF Text Extraction Endpoint
// ============================================================================

app.post("/v1/extract-pdf", authMiddleware, pdfLimiter, upload.single("file"), async (req, res, next) => {
  try {
    const e = env();

    if (!req.file) {
      res.status(400).json({ error: "No PDF file provided" });
      return;
    }

    // Validate file type
    if (req.file.mimetype !== "application/pdf") {
      res.status(400).json({ error: "File must be a PDF" });
      return;
    }

    // Check file size (10MB max)
    const MAX_SIZE = 10 * 1024 * 1024;
    if (req.file.size > MAX_SIZE) {
      res.status(400).json({
        error: "File too large. Maximum size is 10MB. Try removing images from your PDF.",
      });
      return;
    }

    const buffer = req.file.buffer;
    let extractedText = "";
    let usedFallback = false;

    try {
      // Try pdf-parse first (free)
      const parser = new PDFParse({ data: buffer });
      const textResult = await parser.getText({
        first: 10, // Max 10 pages
      });
      await parser.destroy();

      extractedText = textResult.text.trim();

      // Check if extraction yielded meaningful text
      const wordCount = extractedText.split(/\s+/).filter((w: string) => w.length > 0).length;

      if (wordCount < 10) {
        // Too little text - likely image-heavy PDF, use Gemini fallback
        throw new Error("Insufficient text extracted, falling back to Gemini");
      }
    } catch (pdfError) {
      // Fallback to Gemini 2.0 Flash for image-heavy PDFs
      console.log("[ExtractPDF] pdf-parse failed or insufficient text, using Gemini fallback:", pdfError);
      usedFallback = true;

      const apiKey = e.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(422).json({
          error: "Could not extract text from PDF. The file may contain mostly images. Please enter text manually.",
        });
        return;
      }

      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({
        model: "gemini-2.0-flash",
      });

      const base64Pdf = buffer.toString("base64");

      const result = await model.generateContent([
        {
          inlineData: {
            mimeType: "application/pdf",
            data: base64Pdf,
          },
        },
        {
          text: "Extract all text content from this PDF. Return only the extracted text, no commentary or formatting. If there are images with text, include that text as well. Maximum 10 pages.",
        },
      ]);

      extractedText = result.response.text().trim();

      if (!extractedText) {
        res.status(422).json({
          error: "Could not extract text from PDF. The file may be corrupted or contain only images without readable text.",
        });
        return;
      }
    }

    // Truncate if needed (respect 500 word / 10000 char limit from frontend)
    const words = extractedText.split(/\s+/).filter((w: string) => w.length > 0);
    if (words.length > 500) {
      extractedText = words.slice(0, 500).join(" ") + "...";
    }
    if (extractedText.length > 10000) {
      extractedText = extractedText.slice(0, 10000);
    }

    res.json({
      text: extractedText,
      wordCount: extractedText.split(/\s+/).filter((w: string) => w.length > 0).length,
      usedFallback,
    });
  } catch (error) {
    console.error("[ExtractPDF] Error:", error);
    next(error);
  }
});

// ============================================================================
// Session Label Generation Endpoint
// ============================================================================

app.post("/v1/generate-session-label", authMiddleware, async (req, res, next) => {
  try {
    const e = env();
    const apiKey = e.GEMINI_API_KEY;

    const { prompt } = req.body;

    if (!prompt || typeof prompt !== "string") {
      res.status(400).json({ error: "Prompt is required" });
      return;
    }

    if (!apiKey) {
      // Return default label if no API key configured
      res.json({ label: "Practice Session" });
      return;
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash",
    });

    const result = await model.generateContent(
      `Create a brief, descriptive title (maximum 20 words) for a presentation practice session based on this topic description. Return only the title, no quotes or extra formatting.

Topic: ${prompt.slice(0, 2000)}`
    );

    let label = result.response.text().trim() || "Practice Session";

    // Ensure max 20 words
    const words = label.split(/\s+/);
    if (words.length > 20) {
      label = words.slice(0, 20).join(" ");
    }

    // Remove any quotes that might be included
    label = label.replace(/^["']|["']$/g, "");

    res.json({ label });
  } catch (error) {
    console.error("[GenerateSessionLabel] Error:", error);
    // Return a default label on error
    res.json({ label: "Practice Session" });
  }
});

// ============================================================================
// Phase 2D: LLM Coach Notes Endpoint
// ============================================================================

const CoachNotesRequestSchema = z.object({
  sessionId: z.string(),
  userId: z.string().optional(),
  transcript: z.string(),
  durationSeconds: z.number(),
  speechStats: z.object({
    wordCount: z.number(),
    fillerWordCount: z.number(),
    weakLanguageCount: z.number(),
    averageWPM: z.number(),
  }).optional(),
  postureStats: z.object({
    goodSeconds: z.number(),
    armsCrossedSeconds: z.number(),
    handsHiddenSeconds: z.number(),
    slouchingSeconds: z.number(),
  }).optional(),
  subject: z.string().optional(),
});

app.post("/v1/coach-notes", authMiddleware, coachLimiter, async (req, res, next) => {
  try {
    const e = env();
    const apiKey = e.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(501).json({
        error: "Coach notes not configured. Set GEMINI_API_KEY environment variable.",
      });
      return;
    }

    const parsed = CoachNotesRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid request body",
        details: parsed.error.issues,
      });
      return;
    }

    const { transcript, durationSeconds, speechStats, postureStats, subject } = parsed.data;

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: e.GEMINI_COACH_MODEL ?? "gemini-3-flash-preview",
    });

    // Build context for the coach
    const contextParts: string[] = [];

    if (subject) {
      contextParts.push(`Topic: ${subject}`);
    }
    contextParts.push(`Duration: ${Math.round(durationSeconds / 60)} minutes`);

    if (speechStats) {
      contextParts.push(`Speech: ${speechStats.wordCount} words, ${speechStats.averageWPM} WPM avg`);
      if (speechStats.fillerWordCount > 0) {
        contextParts.push(`Filler words: ${speechStats.fillerWordCount}`);
      }
      if (speechStats.weakLanguageCount > 0) {
        contextParts.push(`Weak language phrases: ${speechStats.weakLanguageCount}`);
      }
    }

    if (postureStats) {
      const totalPostureTime = postureStats.goodSeconds + postureStats.armsCrossedSeconds +
                               postureStats.handsHiddenSeconds + postureStats.slouchingSeconds;
      if (totalPostureTime > 0) {
        const goodPercent = Math.round((postureStats.goodSeconds / totalPostureTime) * 100);
        contextParts.push(`Good posture: ${goodPercent}% of session`);
        if (postureStats.armsCrossedSeconds > 5) {
          contextParts.push(`Arms crossed: ${Math.round(postureStats.armsCrossedSeconds)}s`);
        }
        if (postureStats.handsHiddenSeconds > 5) {
          contextParts.push(`Hands hidden: ${Math.round(postureStats.handsHiddenSeconds)}s`);
        }
      }
    }

    const prompt = `You are a supportive presentation coach helping someone improve their public speaking skills.
Provide constructive, actionable feedback based on their practice session. Be encouraging but honest.
Focus on 2-3 specific areas for improvement. Keep your response concise (under 200 words).

Please review this practice session and provide coaching feedback.

Session context:
${contextParts.join('\n')}

Transcript:
${transcript.substring(0, 4000)}${transcript.length > 4000 ? '...(truncated)' : ''}

Please provide:
1. What went well
2. Areas for improvement (be specific with examples from the transcript)
3. One actionable tip for next time`;

    const result = await model.generateContent(prompt);
    const response = result.response;
    const coachNotes = response.text();

    res.json({
      notes: coachNotes,
    });
  } catch (error) {
    console.error("[CoachNotes] Error:", error);
    next(error);
  }
});

// Error handler must be last
app.use(errorHandler);

// Only start server if not in test environment
if (process.env.NODE_ENV !== 'test') {
  const port = env().PORT;
  app.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`presentpro-web-backend listening on http://localhost:${port}`);
  });
}
