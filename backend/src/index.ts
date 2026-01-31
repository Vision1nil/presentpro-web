import "dotenv/config";
import cors from "cors";
import express from "express";
import multer from "multer";
import { z } from "zod";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { env } from "./env";
import { createSupabaseAdminClient } from "./supabase";

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "10mb" }));

// Multer for file uploads (audio transcription)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB max (Whisper limit)
});

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/v1/version", (_req, res) => {
  res.json({ name: "presentpro-web-backend", phase: 1 });
});

// Minimal (optional) endpoint: aggregates by user_id using the server key.
// Phase 1 frontend reads insights directly via RLS; this exists mainly to prove
// the backend is runnable and ready for Phase 2 endpoints.
app.get("/v1/insights/:userId", async (req, res) => {
  const schema = z.object({ userId: z.string().uuid() });
  const parsed = schema.safeParse(req.params);
  if (!parsed.success) return res.status(400).json({ error: "Invalid userId" });

  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return res.status(501).json({
      error:
        "Backend not configured for Supabase admin access. Set SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY)."
    });
  }

  const { userId } = parsed.data;
  const { data, error } = await supabase
    .from("practice_sessions")
    .select("duration_seconds, created_at")
    .eq("user_id", userId);

  if (error) return res.status(500).json({ error: error.message });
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

app.post("/v1/transcribe", upload.single("audio"), async (req, res) => {
  const e = env();
  const apiKey = e.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(501).json({
      error: "Transcription not configured. Set GEMINI_API_KEY environment variable.",
    });
  }

  if (!req.file) {
    return res.status(400).json({ error: "No audio file provided" });
  }

  try {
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
    return res.status(500).json({
      error: error instanceof Error ? error.message : "Transcription failed",
    });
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

app.post("/v1/coach-notes", async (req, res) => {
  const e = env();
  const apiKey = e.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(501).json({
      error: "Coach notes not configured. Set GEMINI_API_KEY environment variable.",
    });
  }

  const parsed = CoachNotesRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Invalid request body",
      details: parsed.error.issues,
    });
  }

  const { sessionId, userId, transcript, durationSeconds, speechStats, postureStats, subject } = parsed.data;

  try {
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
    return res.status(500).json({
      error: error instanceof Error ? error.message : "Coach notes generation failed",
    });
  }
});

const port = env().PORT;
app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`presentpro-web-backend listening on http://localhost:${port}`);
});
