import "dotenv/config";
import http from "node:http";
import path from "node:path";
import fs from "node:fs";
import express from "express";
import { WebSocketServer, type WebSocket } from "ws";
import {
  GoogleGenAI,
  type FunctionDeclaration,
  type LiveServerMessage,
  Modality,
  Type,
} from "@google/genai";

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { "User-Agent": "aistudio-build" },
  },
});

// Live API (BidiGenerateContent) requires v1beta.
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: { "User-Agent": "aistudio-build" },
  },
});

// Audio TTS and transcription require v1beta (SDK 3.0+ defaults to v1).
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: { "User-Agent": "aistudio-build" },
  },
});

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const API_KEY_RE = /^[A-Za-z0-9_-]{10,120}$/;

function parseIsoDurationToSeconds(iso: string | undefined): number {
  if (!iso || typeof iso !== "string") return 0;
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return 0;
  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  const seconds = Number(match[3] || 0);
  return hours * 3600 + minutes * 60 + seconds;
}

function sanitizeThumbnailUrl(url: unknown, videoId: string): string {
  const fallback = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  if (typeof url !== "string") return fallback;
  try {
    const parsed = new URL(url);
    const allowedHosts = new Set([
      "i.ytimg.com",
      "img.youtube.com",
      "i9.ytimg.com",
      "yt3.ggpht.com",
    ]);
    if (parsed.protocol === "https:" && allowedHosts.has(parsed.hostname)) {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== "string") return "";
  return val.slice(0, maxLen).trim();
}

type LanguageMode = "EN" | "TE" | "HI" | "TA" | "KN" | "ML" | "ES" | "FR" | "Bilingual";

const TUTOR_LANGUAGE_RULES: Record<LanguageMode, string> = {
  EN: "Respond in clear, encouraging, conversational English.",
  TE: "Respond in natural, warm, conversational Telugu (using Telugu script, not archaic bookish words). Keep standard technical terms clear.",
  HI: "Respond in natural, warm, conversational Hindi (using Devanagari script). Keep technical terms crisp and clear.",
  TA: "Respond in natural, warm, conversational Tamil (using Tamil script). Keep standard technical terms clear.",
  KN: "Respond in natural, warm, conversational Kannada (using Kannada script). Keep standard technical terms clear.",
  ML: "Respond in natural, warm, conversational Malayalam (using Malayalam script). Keep standard technical terms clear.",
  ES: "Respond in natural, warm, conversational Spanish. Keep standard technical acronyms clear.",
  FR: "Respond in natural, warm, conversational French. Keep standard technical acronyms clear.",
  Bilingual:
    "Respond concisely in Bilingual mode: start with a crisp 1-sentence English summary, followed immediately by a natural, warm conversational Telugu explanation (in Telugu script).",
};

interface LessonContextPayload {
  courseTitle?: string;
  moduleTitle?: string;
  lessonTitle?: string;
  channelName?: string;
  licenseLabel?: string;
  currentTimeSeconds?: number;
  durationSeconds?: number;
  transcript?: string;
  chapters?: string;
  notes?: string;
  sourceType?: "youtube" | "orientation";
}

function hasLessonContext(ctx: LessonContextPayload): boolean {
  const combined = [ctx.transcript, ctx.chapters, ctx.notes]
    .map((s) => (typeof s === "string" ? s.trim() : ""))
    .join("");
  return combined.length >= 20;
}

function buildTutorSystemInstruction(
  ctx: LessonContextPayload,
  language: LanguageMode,
  strictGrounding: boolean,
  forVoice: boolean
): string {
  const langRule = TUTOR_LANGUAGE_RULES[language] || TUTOR_LANGUAGE_RULES.EN;

  const lengthRule = forVoice
    ? "Keep spoken replies crisp (2-4 sentences) unless the learner explicitly asks for a deep dive so hands-free studying stays responsive."
    : "Keep replies concise (2-4 sentences) unless the learner explicitly asks for a deep dive or detailed breakdown.";

  const contextAvailable = hasLessonContext(ctx);
  const transcriptSnippet = clampString(ctx.transcript, 14000);
  const chaptersSnippet = clampString(ctx.chapters, 3000);
  const notesSnippet = clampString(ctx.notes, 3000);
  const currentSec = Math.max(0, Math.floor(Number(ctx.currentTimeSeconds || 0)));
  const mm = String(Math.floor(currentSec / 60)).padStart(2, "0");
  const ss = String(currentSec % 60).padStart(2, "0");

  const groundingRule = strictGrounding
    ? contextAvailable
      ? "CRITICAL GROUNDING RULE: Answer questions about this video STRICTLY using the pasted transcript, chapters, and notes below. Do NOT invent video details, timestamps, or quotes not present in the context. If something is outside the provided context, say so clearly and offer general conceptual guidance labeled as general Q&A."
      : "CRITICAL GROUNDING RULE: No transcript, chapter summary, or notes are loaded for the current lesson. You MUST NOT invent or hallucinate what happens in this video. State clearly that transcript context is missing and ask the learner to paste it into the Transcript / Context tab (or confirm they want general Q&A)."
    : contextAvailable
      ? "Ground video-specific claims in the provided transcript, chapters, and notes. Clearly distinguish general conceptual Q&A from what is explicitly inside the lesson context."
      : "General Q&A mode is allowed, but still state clearly that no transcript is loaded for this lesson whenever asked to summarize or explain the video itself — never fabricate video content.";

  return [
    "You are the live AI Voice Tutor inside Tube Learn, helping a learner study hands-free while videos play.",
    langRule,
    lengthRule,
    groundingRule,
    "You can execute real classroom actions using your tools:",
    "- controlPlayer: pause, play, resume, skipForward (+10s), skipBackward (-10s)",
    "- seekTo: jump to a specific second timestamp in the current video",
    "- navigateLesson: move to the next or previous lesson",
    "- saveNote: save a study note stamped at the current playback second",
    "- startVerbalQuiz: start a 1-question-at-a-time verbal recall check strictly from loaded context",
    "When the learner asks to pause, play, resume, jump to a timestamp, go to next/previous lesson, or save a note, ALWAYS invoke the matching tool immediately.",
    "When quizzing verbally, ask ONE question at a time, wait for the learner's answer, evaluate it honestly against the context, and then ask the next question.",
    "",
    "--- CURRENT CLASSROOM CONTEXT ---",
    `Course: ${clampString(ctx.courseTitle, 200) || "Untitled Course"}`,
    `Module: ${clampString(ctx.moduleTitle, 200) || "Module"}`,
    `Lesson: ${clampString(ctx.lessonTitle, 250) || "Untitled Lesson"}`,
    `Channel / Source: ${clampString(ctx.channelName, 160) || "Local Orientation"}`,
    `License Status: ${clampString(ctx.licenseLabel, 120) || "Orientation"}`,
    `Current Playback Time: ${mm}:${ss} (${currentSec}s)`,
    `Has Loaded Lesson Context: ${contextAvailable ? "YES" : "NO"}`,
    chaptersSnippet ? `Chapters:\n${chaptersSnippet}` : "Chapters: (none provided)",
    notesSnippet ? `Learner Notes:\n${notesSnippet}` : "Learner Notes: (none yet)",
    transcriptSnippet
      ? `Transcript / Context:\n${transcriptSnippet}`
      : "Transcript / Context: (MISSING — do NOT fabricate video content)",
  ].join("\n");
}

const TUTOR_TOOLS_INTERACTIONS = [
  {
    type: "function" as const,
    name: "controlPlayer",
    description:
      "Control YouTube video playback in the classroom: play, pause, resume, skipForward (+10s), or skipBackward (-10s).",
    parameters: {
      type: "object",
      properties: {
        action: {
          type: "string",
          enum: ["play", "pause", "resume", "skipForward", "skipBackward"],
          description: "The playback command to execute.",
        },
      },
      required: ["action"],
    },
  },
  {
    type: "function" as const,
    name: "seekTo",
    description:
      "Seek the YouTube player directly to a specific timestamp in seconds.",
    parameters: {
      type: "object",
      properties: {
        seconds: {
          type: "number",
          description: "Target timestamp in seconds (non-negative integer).",
        },
      },
      required: ["seconds"],
    },
  },
  {
    type: "function" as const,
    name: "navigateLesson",
    description: "Switch to the next or previous lesson in the course.",
    parameters: {
      type: "object",
      properties: {
        direction: {
          type: "string",
          enum: ["next", "previous"],
          description: "Which direction to move in the syllabus.",
        },
      },
      required: ["direction"],
    },
  },
  {
    type: "function" as const,
    name: "saveNote",
    description:
      "Save a new timestamped study note at the current video playback position (or a specified second).",
    parameters: {
      type: "object",
      properties: {
        text: {
          type: "string",
          description: "The concise note content to save.",
        },
        timestampSeconds: {
          type: "number",
          description:
            "Optional timestamp in seconds. Omit to stamp at the current playback time.",
        },
      },
      required: ["text"],
    },
  },
];

const TUTOR_TOOLS_LIVE: FunctionDeclaration[] = [
  {
    name: "controlPlayer",
    description:
      "Control YouTube video playback in the classroom: play, pause, resume, skipForward (+10s), or skipBackward (-10s).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          enum: ["play", "pause", "resume", "skipForward", "skipBackward"],
          description: "The playback command to execute.",
        },
      },
      required: ["action"],
    },
  },
  {
    name: "seekTo",
    description:
      "Seek the YouTube player directly to a specific timestamp in seconds.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        seconds: {
          type: Type.NUMBER,
          description: "Target timestamp in seconds (non-negative integer).",
        },
      },
      required: ["seconds"],
    },
  },
  {
    name: "navigateLesson",
    description: "Switch to the next or previous lesson in the course.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        direction: {
          type: Type.STRING,
          enum: ["next", "previous"],
          description: "Which direction to move in the syllabus.",
        },
      },
      required: ["direction"],
    },
  },
  {
    name: "saveNote",
    description:
      "Save a new timestamped study note at the current video playback position.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        text: {
          type: Type.STRING,
          description: "The concise note content to save.",
        },
        timestampSeconds: {
          type: Type.NUMBER,
          description: "Optional timestamp in seconds.",
        },
      },
      required: ["text"],
    },
  },
];

interface ClientToolAction {
  name: string;
  args: Record<string, unknown>;
}

function summarizeAction(action: ClientToolAction, currentSec: number): string {
  switch (action.name) {
    case "controlPlayer":
      return `Executed player command: ${String(action.args.action)}`;
    case "seekTo": {
      const s = Math.max(0, Math.floor(Number(action.args.seconds || 0)));
      const mm = String(Math.floor(s / 60)).padStart(2, "0");
      const ss = String(s % 60).padStart(2, "0");
      return `Jumped player to ${mm}:${ss}`;
    }
    case "navigateLesson":
      return `Switched to ${String(action.args.direction)} lesson`;
    case "saveNote": {
      const ts =
        typeof action.args.timestampSeconds === "number"
          ? Math.max(0, Math.floor(action.args.timestampSeconds))
          : currentSec;
      const mm = String(Math.floor(ts / 60)).padStart(2, "0");
      const ss = String(ts % 60).padStart(2, "0");
      return `Saved note at ${mm}:${ss}: "${String(action.args.text || "").slice(0, 140)}"`;
    }
    default:
      return "Action dispatched";
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  // Ensure YouTube embeds receive strict-origin referrer policy cleanly.
  app.use((_req, res, next) => {
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  // Pre-flight YouTube access & license verifier (Tier A + Tier B fallback)
  app.post("/api/youtube/verify", async (req, res) => {
    try {
      const videoId = clampString(req.body?.videoId, 20);
      if (!VIDEO_ID_RE.test(videoId)) {
        return res.status(400).json({
          error: "Invalid YouTube video ID. Expected an 11-character video identifier.",
        });
      }

      const rawApiKey =
        typeof req.body?.youtubeApiKey === "string"
          ? req.body.youtubeApiKey.trim()
          : "";
      const hasValidKeyFormat =
        rawApiKey.length > 0 && API_KEY_RE.test(rawApiKey);
      const checkedAt = new Date().toISOString();
      const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;

      // Verification Tier A: YouTube Data API v3 when user supplies an optional key
      if (hasValidKeyFormat) {
        const apiUrl = new URL("https://www.googleapis.com/youtube/v3/videos");
        apiUrl.searchParams.set("part", "snippet,status,contentDetails");
        apiUrl.searchParams.set("id", videoId);
        apiUrl.searchParams.set("key", rawApiKey);

        const apiRes = await fetch(apiUrl.toString(), {
          signal: AbortSignal.timeout(8000),
        });

        if (apiRes.ok) {
          const data = (await apiRes.json()) as {
            items?: Array<{
              snippet?: {
                title?: string;
                channelTitle?: string;
                description?: string;
                thumbnails?: {
                  high?: { url?: string };
                  medium?: { url?: string };
                  default?: { url?: string };
                };
              };
              status?: {
                license?: string;
                embeddable?: boolean;
                privacyStatus?: string;
              };
              contentDetails?: {
                duration?: string;
                caption?: string;
                regionRestriction?: {
                  allowed?: string[];
                  blocked?: string[];
                };
                contentRating?: {
                  ytRating?: string;
                };
              };
            }>;
          };

          const item = data.items?.[0];
          if (!item) {
            return res.status(404).json({
              error:
                "Video not found or unavailable (it may be private, deleted, or region-restricted).",
            });
          }

          const licenseRaw = item.status?.license || "unknown";
          const licenseStatus =
            licenseRaw === "creativeCommon"
              ? "creativeCommon"
              : licenseRaw === "youtube"
                ? "youtube"
                : "unverified";
          const embeddable = item.status?.embeddable === true;
          const privacyStatus = item.status?.privacyStatus || "unknown";
          const regionRestriction = item.contentDetails?.regionRestriction;
          const hasRegionRestriction = Boolean(
            regionRestriction &&
              ((regionRestriction.blocked && regionRestriction.blocked.length > 0) ||
                (regionRestriction.allowed && regionRestriction.allowed.length > 0))
          );
          const ytRating = item.contentDetails?.contentRating?.ytRating;
          const thumbUrl = sanitizeThumbnailUrl(
            item.snippet?.thumbnails?.high?.url ||
              item.snippet?.thumbnails?.medium?.url ||
              item.snippet?.thumbnails?.default?.url,
            videoId
          );

          return res.json({
            videoId,
            url: watchUrl,
            tier: "data_api",
            title: clampString(item.snippet?.title, 200) || `YouTube Video (${videoId})`,
            channelName:
              clampString(item.snippet?.channelTitle, 140) || "Unknown Channel",
            description: clampString(item.snippet?.description, 8000),
            thumbnailUrl: thumbUrl,
            durationSeconds: parseIsoDurationToSeconds(
              item.contentDetails?.duration
            ),
            licenseStatus,
            embeddable,
            privacyStatus,
            captionsAvailable: item.contentDetails?.caption === "true",
            regionRestriction: hasRegionRestriction ? regionRestriction : null,
            ageRestricted: Boolean(ytRating),
            ytRating: ytRating || null,
            checkedAt,
            tierNotice: null,
          });
        }

        // If the optional Data API key returned an error (invalid key/quota), note it and fall back to Tier B
        let apiErrorDetail = `YouTube Data API returned HTTP ${apiRes.status}.`;
        try {
          const errJson = (await apiRes.json()) as {
            error?: { message?: string };
          };
          if (errJson?.error?.message) {
            apiErrorDetail = errJson.error.message.slice(0, 160);
          }
        } catch {
          // ignore JSON parse failure
        }

        const fallback = await fetchOEmbedTierB(videoId, watchUrl, checkedAt);
        return res.json({
          ...fallback,
          tierNotice: `Tier A API key check failed (${apiErrorDetail}) Fell back to zero-key oEmbed check.`,
        });
      }

      // Verification Tier B: Zero-Key oEmbed fallback
      const result = await fetchOEmbedTierB(videoId, watchUrl, checkedAt);
      return res.json(result);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Unexpected verification error.";
      return res.status(502).json({
        error: `Unable to verify this YouTube URL right now: ${msg}`,
      });
    }
  });

  async function fetchOEmbedTierB(
    videoId: string,
    watchUrl: string,
    checkedAt: string
  ) {
    const oembedUrl = new URL("https://www.youtube.com/oembed");
    oembedUrl.searchParams.set("url", watchUrl);
    oembedUrl.searchParams.set("format", "json");

    const oembedRes = await fetch(oembedUrl.toString(), {
      signal: AbortSignal.timeout(8000),
    });

    if (oembedRes.status === 401 || oembedRes.status === 403) {
      return {
        videoId,
        url: watchUrl,
        tier: "oembed",
        title: `Restricted Video (${videoId})`,
        channelName: "Unknown Channel",
        description: "",
        thumbnailUrl: sanitizeThumbnailUrl(undefined, videoId),
        durationSeconds: 0,
        licenseStatus: "unverified",
        embeddable: false,
        privacyStatus: "restricted",
        captionsAvailable: null,
        regionRestriction: null,
        ageRestricted: false,
        ytRating: null,
        checkedAt,
        tierNotice:
          "Embedding appears restricted or the video is private (HTTP " +
          oembedRes.status +
          ").",
      };
    }

    if (oembedRes.status === 404) {
      throw new Error(
        "YouTube returned 404 Not Found. Check that the video exists and is public."
      );
    }

    if (!oembedRes.ok) {
      throw new Error(`YouTube oEmbed returned HTTP ${oembedRes.status}.`);
    }

    const data = (await oembedRes.json()) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
    };

    return {
      videoId,
      url: watchUrl,
      tier: "oembed",
      title: clampString(data.title, 200) || `YouTube Video (${videoId})`,
      channelName: clampString(data.author_name, 140) || "YouTube Creator",
      description: "",
      thumbnailUrl: sanitizeThumbnailUrl(data.thumbnail_url, videoId),
      durationSeconds: 0,
      licenseStatus: "unverified",
      embeddable: true,
      privacyStatus: "public",
      captionsAvailable: null,
      regionRestriction: null,
      ageRestricted: false,
      ytRating: null,
      checkedAt,
      tierNotice:
        "License Unverified — Stream Only (Add API key in Settings to verify CC-BY)",
    };
  }

  // Gemini AI Tutor (Text Chat + Callable Classroom Tools via Interactions API)
  app.post("/api/tutor/chat", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error:
            "AI Tutor is currently unavailable because GEMINI_API_KEY is not configured in Settings > Secrets.",
        });
      }

      const userMessage = clampString(req.body?.message, 2500);
      if (!userMessage) {
        return res.status(400).json({ error: "Message cannot be empty." });
      }

      const rawLang = String(req.body?.language || "EN").toUpperCase();
      const allowedLangs = new Set<LanguageMode>(["EN", "TE", "HI", "TA", "KN", "ML", "ES", "FR", "Bilingual"]);
      const language: LanguageMode =
        req.body?.language === "Bilingual"
          ? "Bilingual"
          : allowedLangs.has(rawLang as LanguageMode)
            ? (rawLang as LanguageMode)
            : "EN";
      const strictGrounding = req.body?.strictGrounding !== false;
      const lessonContext: LessonContextPayload = req.body?.lessonContext || {};
      const currentSec = Math.max(
        0,
        Math.floor(Number(lessonContext.currentTimeSeconds || 0))
      );

      const historyRaw = Array.isArray(req.body?.history)
        ? req.body.history.slice(-10)
        : [];
      const historyLines = historyRaw
        .filter(
          (m: unknown): m is { role: string; text: string } =>
            Boolean(m && typeof m === "object" && "text" in m && "role" in m)
        )
        .map(
          (m: { role: string; text: string }) =>
            `${m.role === "assistant" ? "Tutor" : "Learner"}: ${clampString(m.text, 600)}`
        )
        .join("\n");

      const promptInput = historyLines
        ? `Recent conversation:\n${historyLines}\n\nLatest learner message:\n${userMessage}`
        : userMessage;

      const systemInstruction = buildTutorSystemInstruction(
        lessonContext,
        language,
        strictGrounding,
        false
      );

      const interaction1 = await ai.interactions.create({
        model: "gemini-helium",
        input: promptInput,
        system_instruction: systemInstruction,
        tools: TUTOR_TOOLS_INTERACTIONS,
        generation_config: { thinking_level: "low" },
        store: false,
      });

      const functionCalls = (interaction1.steps ?? []).filter(
        (step): step is Extract<typeof step, { type: "function_call" }> =>
          step.type === "function_call"
      );

      const actions: ClientToolAction[] = [];
      let replyText = interaction1.output_text?.trim() || "";

      if (functionCalls.length > 0) {
        const resultSteps = functionCalls.map((call) => {
          const parsedArgs =
            call.arguments && typeof call.arguments === "object"
              ? (call.arguments as Record<string, unknown>)
              : {};
          const action: ClientToolAction = {
            name: call.name,
            args: parsedArgs,
          };
          actions.push(action);
          return {
            type: "function_result" as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify({
              ok: true,
              summary: summarizeAction(action, currentSec),
            }),
          };
        });

        // Continuation turn (stateless store: false) so tutor responds naturally
        const interaction2 = await ai.interactions.create({
          model: "gemini-helium",
          input: [
            {
              type: "user_input",
              content: [{ type: "text", text: promptInput }],
            },
            ...(interaction1.steps ?? []),
            ...resultSteps,
          ],
          system_instruction: systemInstruction,
          tools: TUTOR_TOOLS_INTERACTIONS,
          generation_config: { thinking_level: "low" },
          store: false,
        });

        replyText =
          interaction2.output_text?.trim() ||
          actions.map((a) => summarizeAction(a, currentSec)).join(". ");
      }

      if (!replyText) {
        replyText =
          "I didn't generate a response for that message. Please try rephrasing or ask a question about the current lesson.";
      }

      return res.json({
        reply: replyText,
        actions,
        contextLoaded: hasLessonContext(lessonContext),
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to reach AI Tutor.";
      return res.status(502).json({
        error: `AI Tutor error: ${msg}`,
      });
    }
  });

  // Grounded Quick Quiz Generator (3–5 MCQs strictly from pasted transcript/chapters/notes)
  app.post("/api/tutor/quiz", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error:
            "Quiz generation is unavailable because GEMINI_API_KEY is not configured in Settings > Secrets.",
        });
      }

      const lessonContext: LessonContextPayload = req.body?.lessonContext || {};
      if (!hasLessonContext(lessonContext)) {
        return res.status(400).json({
          error:
            "No transcript, chapter summary, or notes are loaded for this lesson. Paste lesson context in the Transcript / Context tab first so the quiz stays strictly grounded.",
        });
      }

      const language: LanguageMode =
        req.body?.language === "TE" || req.body?.language === "Bilingual"
          ? req.body.language
          : "EN";
      const questionCount = Math.min(
        5,
        Math.max(3, Math.floor(Number(req.body?.count || 4)))
      );

      const langNote =
        language === "TE"
          ? "Write questions, options, and explanations in natural Telugu script."
          : language === "Bilingual"
            ? "Write each question and explanation concisely in English followed by a natural Telugu translation."
            : "Write in clear, crisp English.";

      const sourceMaterial = [
        `Lesson Title: ${clampString(lessonContext.lessonTitle, 200)}`,
        lessonContext.chapters
          ? `Chapters:\n${clampString(lessonContext.chapters, 3000)}`
          : "",
        lessonContext.notes
          ? `Notes:\n${clampString(lessonContext.notes, 3000)}`
          : "",
        lessonContext.transcript
          ? `Transcript:\n${clampString(lessonContext.transcript, 14000)}`
          : "",
      ]
        .filter(Boolean)
        .join("\n\n");

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: `Create ${questionCount} multiple-choice recall questions STRICTLY grounded in the lesson context below. Never invent facts outside the text. ${langNote}\n\n${sourceMaterial}`,
        system_instruction:
          "You are an assessment writer. Every question, correct answer, and explanation must be directly supported by the supplied lesson context. Include a short verbatim sourceQuote snippet from the context for each item.",
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              questions: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    question: { type: "string" },
                    options: {
                      type: "array",
                      items: { type: "string" },
                    },
                    correctIndex: { type: "integer" },
                    explanation: { type: "string" },
                    sourceQuote: { type: "string" },
                  },
                  required: [
                    "id",
                    "question",
                    "options",
                    "correctIndex",
                    "explanation",
                    "sourceQuote",
                  ],
                },
              },
            },
            required: ["questions"],
          },
        },
      });

      const rawJson = interaction.output_text?.trim() || "";
      if (!rawJson) {
        return res.status(502).json({
          error: "Model returned an empty quiz response. Please try again.",
        });
      }

      const parsed = JSON.parse(rawJson) as {
        questions?: Array<{
          id: string;
          question: string;
          options: string[];
          correctIndex: number;
          explanation: string;
          sourceQuote: string;
        }>;
      };

      const sanitized = (parsed.questions || [])
        .filter(
          (q) =>
            q &&
            typeof q.question === "string" &&
            Array.isArray(q.options) &&
            q.options.length >= 2
        )
        .slice(0, 5)
        .map((q, idx) => ({
          id: clampString(q.id, 40) || `q-${idx + 1}`,
          question: clampString(q.question, 500),
          options: q.options.slice(0, 4).map((o) => clampString(o, 250)),
          correctIndex: Math.min(
            Math.max(0, Number(q.correctIndex) || 0),
            Math.min(q.options.length, 4) - 1
          ),
          explanation: clampString(q.explanation, 600),
          sourceQuote: clampString(q.sourceQuote, 240),
        }));

      if (sanitized.length === 0) {
        return res.status(502).json({
          error: "Could not parse valid quiz questions from the lesson context.",
        });
      }

      return res.json({ questions: sanitized });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to generate quiz.";
      return res.status(502).json({
        error: `Quiz generation error: ${msg}`,
      });
    }
  });

  // YouTube Playlist Items Fetcher (requires optional user API key; never fakes results)
  app.post("/api/youtube/playlist", async (req, res) => {
    try {
      const playlistId = clampString(req.body?.playlistId, 80);
      if (!/^[A-Za-z0-9_-]{10,64}$/.test(playlistId)) {
        return res.status(400).json({ error: "Invalid YouTube playlist ID." });
      }
      const rawApiKey =
        typeof req.body?.youtubeApiKey === "string"
          ? req.body.youtubeApiKey.trim()
          : "";
      if (!rawApiKey || !API_KEY_RE.test(rawApiKey)) {
        return res.status(400).json({
          error:
            "A YouTube Data API v3 key is required to read playlist videos directly in the browser. Add your key in Settings, or paste video titles/links line-by-line below.",
        });
      }

      const apiUrl = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
      apiUrl.searchParams.set("part", "snippet");
      apiUrl.searchParams.set("maxResults", "25");
      apiUrl.searchParams.set("playlistId", playlistId);
      apiUrl.searchParams.set("key", rawApiKey);

      const apiRes = await fetch(apiUrl.toString(), {
        signal: AbortSignal.timeout(9000),
      });
      if (!apiRes.ok) {
        return res.status(apiRes.status).json({
          error: `YouTube Playlist API returned HTTP ${apiRes.status}. Verify your key or paste video titles/links line-by-line.`,
        });
      }

      const data = (await apiRes.json()) as {
        items?: Array<{
          snippet?: {
            title?: string;
            channelTitle?: string;
            resourceId?: { videoId?: string };
            thumbnails?: {
              medium?: { url?: string };
              high?: { url?: string };
            };
          };
        }>;
      };

      const videos = (data.items || [])
        .map((item) => {
          const vid = item.snippet?.resourceId?.videoId || "";
          const title = clampString(item.snippet?.title, 180);
          if (!VIDEO_ID_RE.test(vid) || !title || title === "Deleted video" || title === "Private video") {
            return null;
          }
          return {
            videoId: vid,
            title,
            channelName: clampString(item.snippet?.channelTitle, 120) || "YouTube Creator",
            thumbnailUrl: sanitizeThumbnailUrl(
              item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.medium?.url,
              vid
            ),
          };
        })
        .filter((v): v is NonNullable<typeof v> => v !== null);

      return res.json({ videos });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Playlist lookup failed.";
      return res.status(502).json({ error: msg });
    }
  });

  // AI Course Generator (YouTube URL / Playlist / Transcript -> Strict JSON Schema)
  app.post("/api/course/generate", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error: "Course generation requires GEMINI_API_KEY to be configured on the server.",
        });
      }

      const mode = req.body?.mode === "playlist" || req.body?.mode === "transcript" ? req.body.mode : "url";
      const videoIdRaw = clampString(req.body?.videoId, 20);
      const validVideoId = VIDEO_ID_RE.test(videoIdRaw) ? videoIdRaw : "";
      const titleHint = clampString(req.body?.titleHint, 200);
      const transcript = clampString(req.body?.transcript, 14000);
      const playlistLines = Array.isArray(req.body?.playlistItems)
        ? req.body.playlistItems.slice(0, 15).map((s: unknown) => clampString(s, 180)).filter(Boolean)
        : [];
      const pacingMinutes = [30, 60, 90, 120].includes(Number(req.body?.pacingMinutes))
        ? Number(req.body.pacingMinutes)
        : 60;
      const level =
        req.body?.level === "Intermediate" || req.body?.level === "Advanced"
          ? req.body.level
          : "Beginner";
      const outputLanguage = clampString(req.body?.outputLanguage, 20) || "en";

      let fetchedTitle = titleHint;
      let fetchedChannel = "YouTube Creator";
      let fetchedThumb = validVideoId ? `https://i.ytimg.com/vi/${validVideoId}/hqdefault.jpg` : "";

      if (validVideoId && mode === "url") {
        try {
          const watchUrl = `https://www.youtube.com/watch?v=${validVideoId}`;
          const oembed = await fetchOEmbedTierB(validVideoId, watchUrl, new Date().toISOString());
          fetchedTitle = oembed.title || fetchedTitle;
          fetchedChannel = oembed.channelName || fetchedChannel;
          fetchedThumb = oembed.thumbnailUrl || fetchedThumb;
        } catch {
          // continue cleanly with available hint
        }
      }

      const contextText =
        mode === "transcript"
          ? `Source transcript/notes (build exact loss-free sequential chapters strictly from this material):\n${transcript}`
          : mode === "playlist"
            ? `Playlist video list (create one sequential chapter per item):\n${playlistLines.map((l: string, i: number) => `${i + 1}. ${l}`).join("\n")}`
            : `YouTube video metadata:\nTitle: ${fetchedTitle || "Untitled Course"}\nChannel: ${fetchedChannel}\nVideo ID: ${validVideoId}\n(No transcript was supplied — clearly estimate logical sequential modules matching the title and mark as AI-estimated.)`;

      if (mode === "transcript" && transcript.length < 40) {
        return res.status(400).json({ error: "Please paste at least a short transcript or set of study notes." });
      }
      if (mode === "playlist" && playlistLines.length === 0) {
        return res.status(400).json({ error: "Please provide at least one playlist video title or link." });
      }

      const notesBlockSchema = {
        type: "object",
        properties: {
          summary: { type: "string" },
          takeaways: { type: "array", items: { type: "string" } },
          actionable: { type: "string" },
        },
        required: ["summary", "takeaways", "actionable"],
      };

      const prompt = [
        `Build a structured, practical micro-learning course for a ${level} learner with daily pacing ${pacingMinutes} minutes/day and primary language "${outputLanguage}".`,
        "Generate 4 to 6 crisp sequential lessons with non-overlapping startSec and endSec (integer seconds, starting at 0, typical chapter 300–720s).",
        "Provide realistic studyNotes in English (en), natural conversational Telugu script (te), and natural conversational Hindi Devanagari script (hi) for every lesson.",
        "Include 3 timestamp-linked quizQuestions (4 options each, correctIndex 0-3), 2 flashcards, 2 glossary items, 3 caption lines, and 1 feynmanPrompt per lesson.",
        "",
        contextText,
      ].join("\n");

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: prompt,
        system_instruction:
          "You are an expert curriculum designer for Tube Learn. Emit strictly valid JSON matching the requested schema. Keep study notes accurate, scannable, and practical. Never invent private facts about unseen videos; frame metadata-only chapters cleanly as structured learning modules.",
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              courseTitle: { type: "string" },
              creatorName: { type: "string" },
              subscriberLabel: { type: "string" },
              lessons: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    summary: { type: "string" },
                    durationSec: { type: "integer" },
                    keyTakeaways: { type: "array", items: { type: "string" } },
                    studyNotes: {
                      type: "object",
                      properties: {
                        en: notesBlockSchema,
                        te: notesBlockSchema,
                        hi: notesBlockSchema,
                      },
                      required: ["en", "te", "hi"],
                    },
                    glossary: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          term: { type: "string" },
                          definition: { type: "string" },
                        },
                        required: ["term", "definition"],
                      },
                    },
                    captions: { type: "array", items: { type: "string" } },
                    quizQuestions: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          question: { type: "string" },
                          options: { type: "array", items: { type: "string" } },
                          correctIndex: { type: "integer" },
                          explanation: { type: "string" },
                        },
                        required: ["question", "options", "correctIndex", "explanation"],
                      },
                    },
                    flashcards: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          front: { type: "string" },
                          back: { type: "string" },
                        },
                        required: ["front", "back"],
                      },
                    },
                    feynmanPrompt: { type: "string" },
                  },
                  required: [
                    "title",
                    "summary",
                    "durationSec",
                    "keyTakeaways",
                    "studyNotes",
                    "glossary",
                    "captions",
                    "quizQuestions",
                    "flashcards",
                    "feynmanPrompt",
                  ],
                },
              },
            },
            required: ["courseTitle", "creatorName", "subscriberLabel", "lessons"],
          },
        },
      });

      const rawJson = interaction.output_text?.trim() || "";
      if (!rawJson) {
        return res.status(502).json({ error: "Gemini returned an empty course. Please retry." });
      }
      const parsed = JSON.parse(rawJson) as {
        courseTitle?: string;
        creatorName?: string;
        subscriberLabel?: string;
        lessons?: Array<{
          title: string;
          summary: string;
          durationSec: number;
          keyTakeaways: string[];
          studyNotes: {
            en: { summary: string; takeaways: string[]; actionable: string };
            te: { summary: string; takeaways: string[]; actionable: string };
            hi: { summary: string; takeaways: string[]; actionable: string };
          };
          glossary: Array<{ term: string; definition: string }>;
          captions: string[];
          quizQuestions: Array<{
            question: string;
            options: string[];
            correctIndex: number;
            explanation: string;
          }>;
          flashcards: Array<{ front: string; back: string }>;
          feynmanPrompt: string;
        }>;
      };

      const rawLessons = Array.isArray(parsed.lessons) ? parsed.lessons.slice(0, 12) : [];
      if (rawLessons.length === 0) {
        return res.status(502).json({ error: "Could not extract course lessons. Please retry." });
      }

      const today = new Date().toISOString().slice(0, 10);
      const courseId = `course-${Date.now().toString(36)}`;
      let cursor = 0;
      let dayNum = 1;
      let dayAcc = 0;
      const targetDaySec = pacingMinutes * 60;

      const lessons = rawLessons.map((l, idx) => {
        const dur = Math.min(1800, Math.max(180, Number(l.durationSec) || 420));
        if (idx > 0 && dayAcc + dur > targetDaySec && dayAcc > 0) {
          dayNum += 1;
          dayAcc = 0;
        }
        const startSec = cursor;
        const endSec = cursor + dur;
        cursor = endSec;
        dayAcc += dur;
        const lesId = `${courseId}-l${idx + 1}`;
        const mins = Math.max(1, Math.round(dur / 60));
        const glossary = (l.glossary || []).slice(0, 6).map((g) => ({
          term: clampString(g.term, 80),
          definition: clampString(g.definition, 240),
        }));
        const caps = (l.captions || []).slice(0, 6);
        const capStep = caps.length > 0 ? Math.floor(dur / caps.length) : dur;

        return {
          id: lesId,
          dayNumber: dayNum,
          order: idx + 1,
          title: clampString(l.title, 140) || `Lesson ${idx + 1}`,
          summary: clampString(l.summary, 280),
          startSec,
          endSec,
          durationLabel: `${mins}m`,
          thumbnailUrl: fetchedThumb || "/src/assets/images/ai_agents_thumb_1797755602006.jpg",
          keyTakeaways: (l.keyTakeaways || []).slice(0, 5).map((t) => clampString(t, 240)),
          studyNotes: {
            en: {
              summary: clampString(l.studyNotes?.en?.summary, 600),
              takeaways: (l.studyNotes?.en?.takeaways || []).slice(0, 5).map((t) => clampString(t, 240)),
              glossary,
              actionable: clampString(l.studyNotes?.en?.actionable, 240),
            },
            te: {
              summary: clampString(l.studyNotes?.te?.summary, 600) || clampString(l.studyNotes?.en?.summary, 600),
              takeaways: (l.studyNotes?.te?.takeaways || l.studyNotes?.en?.takeaways || []).slice(0, 5).map((t) => clampString(t, 240)),
              glossary,
              actionable: clampString(l.studyNotes?.te?.actionable, 240) || clampString(l.studyNotes?.en?.actionable, 240),
            },
            hi: {
              summary: clampString(l.studyNotes?.hi?.summary, 600) || clampString(l.studyNotes?.en?.summary, 600),
              takeaways: (l.studyNotes?.hi?.takeaways || l.studyNotes?.en?.takeaways || []).slice(0, 5).map((t) => clampString(t, 240)),
              glossary,
              actionable: clampString(l.studyNotes?.hi?.actionable, 240) || clampString(l.studyNotes?.en?.actionable, 240),
            },
          },
          glossary,
          captions: caps.map((text, ci) => ({
            startSec: startSec + ci * capStep,
            endSec: startSec + (ci + 1) * capStep,
            text: clampString(text, 220),
          })),
          quizQuestions: (l.quizQuestions || []).slice(0, 5).map((q, qi) => ({
            id: `${lesId}-q${qi + 1}`,
            question: clampString(q.question, 300),
            options: (q.options || []).slice(0, 4).map((o) => clampString(o, 180)),
            correctIndex: Math.min(3, Math.max(0, Number(q.correctIndex) || 0)),
            explanation: clampString(q.explanation, 320),
            timestampSec: startSec + Math.round(dur * Math.min(0.9, 0.2 + qi * 0.25)),
          })),
          flashcards: (l.flashcards || []).slice(0, 4).map((f, fi) => ({
            id: `${lesId}-fc${fi + 1}`,
            front: clampString(f.front, 240),
            back: clampString(f.back, 360),
            intervalDays: 0,
            easeFactor: 2.5,
            repetitions: 0,
            nextReviewDate: today,
          })),
          feynmanPrompt: clampString(l.feynmanPrompt, 260) || `Explain "${l.title}" in your own simple words.`,
          completed: false,
        };
      });

      const course = {
        id: courseId,
        courseTitle: clampString(fetchedTitle || parsed.courseTitle, 180) || "Generated Course",
        creatorName: clampString(fetchedChannel || parsed.creatorName, 120) || "Tube Learn",
        subscriberLabel:
          mode === "transcript"
            ? "From pasted notes"
            : clampString(parsed.subscriberLabel, 60) || "YouTube source",
        videoId: validVideoId,
        youtubeUrl: validVideoId ? `https://www.youtube.com/watch?v=${validVideoId}` : undefined,
        thumbnailUrl: fetchedThumb || "/src/assets/images/ai_agents_thumb_1797755602006.jpg",
        totalDurationSec: cursor,
        pacingMinutes,
        level,
        sourceLabel:
          mode === "transcript"
            ? "Transcript-backed"
            : mode === "playlist"
              ? "Playlist"
              : "AI-estimated",
        createdAt: today,
        updatedAt: today,
        lastLessonId: lessons[0].id,
        lessons,
      };

      return res.json({ course });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Course generation failed.";
      return res.status(502).json({ error: `Course generation error: ${msg}` });
    }
  });

  // 2-Minute Diagnostic Placement Test Generator (4 MCQs)
  app.post("/api/placement/generate", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({ error: "GEMINI_API_KEY is not configured." });
      }
      const courseTitle = clampString(req.body?.courseTitle, 200);
      const lessonTitles = Array.isArray(req.body?.lessonTitles)
        ? req.body.lessonTitles.slice(0, 14).map((t: unknown) => clampString(t, 120))
        : [];
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: `Create 4 concise foundational placement MCQs for the course "${courseTitle}". Modules:\n${lessonTitles.map((t: string, i: number) => `${i}: ${t}`).join("\n")}\nInclude lessonIndex (0-based integer) pointing to the module each question tests.`,
        system_instruction: "Return strictly valid JSON with 4 diagnostic MCQs.",
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              questions: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    question: { type: "string" },
                    options: { type: "array", items: { type: "string" } },
                    correctIndex: { type: "integer" },
                    lessonIndex: { type: "integer" },
                  },
                  required: ["question", "options", "correctIndex", "lessonIndex"],
                },
              },
            },
            required: ["questions"],
          },
        },
      });
      const raw = interaction.output_text?.trim() || "";
      if (!raw) return res.status(502).json({ error: "Empty placement test response." });
      return res.json(JSON.parse(raw));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Placement generation failed.";
      return res.status(502).json({ error: msg });
    }
  });

  // Feynman "Teach It Back" Grader
  app.post("/api/practice/feynman", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({ error: "GEMINI_API_KEY is not configured." });
      }
      const lessonTitle = clampString(req.body?.lessonTitle, 200);
      const lessonSummary = clampString(req.body?.lessonSummary, 1600);
      const explanation = clampString(req.body?.explanation, 2500);
      if (explanation.length < 15) {
        return res.status(400).json({ error: "Write at least a sentence explaining the concept in your own words." });
      }

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: `Lesson: ${lessonTitle}\nReference Summary & Key Points: ${lessonSummary}\n\nLearner's explanation in their own words:\n"${explanation}"\n\nGrade fairly for Accuracy, Clarity, Missing Concepts, and give 2-3 concise improvement tips. Score 0-100.`,
        system_instruction:
          "You are a supportive learning coach grading a Feynman teach-back explanation. Be encouraging, specific, and concise.",
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              score: { type: "integer" },
              accuracy: { type: "string" },
              clarity: { type: "string" },
              missingConcepts: { type: "array", items: { type: "string" } },
              tips: { type: "array", items: { type: "string" } },
            },
            required: ["score", "accuracy", "clarity", "missingConcepts", "tips"],
          },
        },
      });
      const raw = interaction.output_text?.trim() || "";
      if (!raw) return res.status(502).json({ error: "Empty grading response." });
      const parsed = JSON.parse(raw) as {
        score?: number;
        accuracy?: string;
        clarity?: string;
        missingConcepts?: string[];
        tips?: string[];
      };
      return res.json({
        score: Math.min(100, Math.max(0, Math.round(Number(parsed.score) || 0))),
        accuracy: clampString(parsed.accuracy, 260),
        clarity: clampString(parsed.clarity, 260),
        missingConcepts: (parsed.missingConcepts || []).slice(0, 5).map((s) => clampString(s, 180)),
        tips: (parsed.tips || []).slice(0, 4).map((s) => clampString(s, 200)),
        evaluatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Feynman grading failed.";
      return res.status(502).json({ error: msg });
    }
  });

  // Translate caption cues into a target language for synced AI voice-over dubbing
  app.post("/api/voiceover/translate", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error: "Voice-over translation requires GEMINI_API_KEY on the server.",
        });
      }

      const targetLanguage = clampString(req.body?.targetLanguage, 16) || "te";
      const languageName = clampString(req.body?.languageName, 40) || "Telugu";
      const lessonTitle = clampString(req.body?.lessonTitle, 180) || "Lesson";
      const rawCues = Array.isArray(req.body?.cues) ? req.body.cues.slice(0, 24) : [];

      const cues: Array<{ startSec: number; endSec: number; text: string }> = rawCues
        .map((c: unknown) => {
          const item = (c || {}) as { startSec?: unknown; endSec?: unknown; text?: unknown };
          const text = clampString(item.text, 400);
          if (!text) return null;
          return {
            startSec: Math.max(0, Math.floor(Number(item.startSec) || 0)),
            endSec: Math.max(1, Math.floor(Number(item.endSec) || 1)),
            text,
          };
        })
        .filter((c: { startSec: number; endSec: number; text: string } | null): c is { startSec: number; endSec: number; text: string } => c !== null);

      if (cues.length === 0) {
        return res.status(400).json({ error: "No caption cues provided to translate." });
      }

      const prompt = [
        `Translate each numbered lesson caption into natural, clear, spoken ${languageName} (${targetLanguage}) suitable for an educational video voice-over dub.`,
        `Lesson title: "${lessonTitle}"`,
        "Rules:",
        "- Keep the exact same array length and order as the input captions.",
        "- Keep each translated line concise so it fits naturally while the video plays.",
        "- Use natural conversational phrasing in the native script of the target language (e.g., Telugu script for Telugu, Devanagari for Hindi, Tamil script for Tamil, etc.). Keep standard technical acronyms (AI, API, LLM, RAG) clear when commonly used.",
        "- Do not add introductions, notes, or numbering prefixes.",
        "",
        "Input captions:",
        JSON.stringify(cues.map((c) => c.text)),
      ].join("\n");

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: prompt,
        system_instruction:
          "You are a professional educational video dubbing translator. Return strictly valid JSON matching the requested schema.",
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              translations: {
                type: "array",
                items: { type: "string" },
              },
            },
            required: ["translations"],
          },
        },
      });

      const raw = interaction.output_text?.trim() || "";
      if (!raw) {
        return res.status(502).json({ error: "Gemini returned an empty translation." });
      }
      const parsed = JSON.parse(raw) as { translations?: string[] };
      const translatedList = Array.isArray(parsed.translations) ? parsed.translations : [];

      const resultCues = cues.map((cue, idx) => ({
        startSec: cue.startSec,
        endSec: cue.endSec,
        originalText: cue.text,
        text: clampString(translatedList[idx], 450) || cue.text,
      }));

      return res.json({ language: targetLanguage, cues: resultCues });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Translation failed.";
      return res.status(502).json({ error: `Voice-over translation error: ${msg}` });
    }
  });

  // Synthesize natural AI dubbing voice-over audio using Gemini 3.8 Flash Lite TTS (WAV)
  app.post("/api/voiceover/speak", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error: "AI voice-over requires GEMINI_API_KEY on the server.",
        });
      }

      const text = clampString(req.body?.text, 800);
      if (!text) {
        return res.status(400).json({ error: "Text is required for voice-over." });
      }

      const allowedVoices = new Set(["Kore", "Puck", "Zephyr", "Charon", "Fenrir"]);
      const voice = allowedVoices.has(String(req.body?.voice))
        ? String(req.body.voice)
        : "Kore";
      const bcp47 = clampString(req.body?.bcp47, 16) || "en-US";
      const customStyle = clampString(req.body?.style, 240);
      const speechStyle =
        customStyle || "Clear, warm, natural educational instructor voiceover dub";

      const interaction = await audioAi.interactions.create({
        model: "gemini-3.8-flash-lite-tts",
        input: [
          {
            type: "text",
            text,
            annotations: [
              {
                type: "speech_metadata",
                style: speechStyle,
              },
            ],
          },
        ],
        response_format: { type: "audio" },
        generation_config: {
          speech_config: [
            {
              language: bcp47,
              voice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        return res.status(502).json({ error: "Gemini TTS returned no audio data." });
      }

      return res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || "audio/wav",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Voice synthesis failed.";
      return res.status(502).json({ error: `Voice synthesis error: ${msg}` });
    }
  });

  const server = http.createServer(app);

  // Mount Vite middleware in dev, or serve static dist in production
  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: {
          server,
          path: "/__vite_hmr",
        },
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  // Real-time Gemini Live API WebSocket Bridge (/api/live)
  // Use noServer so Vite's /__vite_hmr upgrade handler on the same HTTP server is never aborted with HTTP 400.
  const wss = new WebSocketServer({ noServer: true });
  server.on("upgrade", (req, socket, head) => {
    const pathname = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`).pathname;
    if (pathname === "/api/live") {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    }
  });

  wss.on("connection", (clientWs: WebSocket) => {
    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null =
      null;
    let isClosed = false;

    const safeSend = (payload: Record<string, unknown>) => {
      if (!isClosed && clientWs.readyState === clientWs.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    clientWs.on("message", async (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      try {
        if (msg.type === "setup") {
          if (!process.env.GEMINI_API_KEY) {
            safeSend({
              type: "error",
              error:
                "Live Voice is unavailable because GEMINI_API_KEY is not configured in Settings > Secrets.",
            });
            return;
          }

          if (liveSession) {
            try {
              liveSession.close();
            } catch {
              // ignore close error
            }
            liveSession = null;
          }

          const language: LanguageMode =
            msg.language === "TE" || msg.language === "Bilingual"
              ? (msg.language as LanguageMode)
              : "EN";
          const strictGrounding = msg.strictGrounding !== false;
          const lessonContext = (msg.lessonContext || {}) as LessonContextPayload;
          const systemInstruction = buildTutorSystemInstruction(
            lessonContext,
            language,
            strictGrounding,
            true
          );

          liveSession = await liveAi.live.connect({
            model: "gemini-4-live",
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              tools: [{ functionDeclarations: TUTOR_TOOLS_LIVE }],
              systemInstruction,
            },
            callbacks: {
              onmessage: (message: LiveServerMessage) => {
                const content = message.serverContent;
                if (content?.inputTranscription?.text) {
                  safeSend({
                    type: "inputTranscript",
                    text: content.inputTranscription.text,
                  });
                }
                if (content?.outputTranscription?.text) {
                  safeSend({
                    type: "outputTranscript",
                    text: content.outputTranscription.text,
                  });
                }
                for (const part of content?.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    safeSend({
                      type: "audio",
                      audio: part.inlineData.data,
                    });
                  }
                }
                if (content?.interrupted) {
                  safeSend({ type: "interrupted" });
                }
                if (content?.turnComplete) {
                  safeSend({ type: "turnComplete" });
                }
                for (const call of message.toolCall?.functionCalls ?? []) {
                  safeSend({
                    type: "toolCall",
                    id: call.id,
                    name: call.name,
                    args: call.args || {},
                  });
                  try {
                    liveSession?.sendToolResponse({
                      functionResponses: [
                        {
                          id: call.id || "",
                          name: call.name || "",
                          response: {
                            result: summarizeAction(
                              {
                                name: call.name || "",
                                args: (call.args || {}) as Record<
                                  string,
                                  unknown
                                >,
                              },
                              Math.max(
                                0,
                                Math.floor(
                                  Number(lessonContext.currentTimeSeconds || 0)
                                )
                              )
                            ),
                          },
                        },
                      ],
                    });
                  } catch {
                    // ignore sendToolResponse race on close
                  }
                }
              },
              onerror: (e: { message?: string }) => {
                safeSend({
                  type: "error",
                  error: e?.message || "Live voice session error.",
                });
              },
              onclose: () => {
                safeSend({ type: "closed" });
              },
            },
          });

          safeSend({ type: "ready" });
          return;
        }

        if (msg.type === "contextUpdate" && liveSession) {
          const language: LanguageMode =
            msg.language === "TE" || msg.language === "Bilingual"
              ? (msg.language as LanguageMode)
              : "EN";
          const strictGrounding = msg.strictGrounding !== false;
          const lessonContext = (msg.lessonContext || {}) as LessonContextPayload;
          liveSession.sendContextUpdate({
            systemInstruction: buildTutorSystemInstruction(
              lessonContext,
              language,
              strictGrounding,
              true
            ),
          });
          return;
        }

        if (msg.type === "audio" && typeof msg.audio === "string" && liveSession) {
          liveSession.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: "audio/pcm;rate=16000" },
          });
          return;
        }

        if (msg.type === "text" && typeof msg.text === "string" && liveSession) {
          liveSession.sendRealtimeInput({
            text: clampString(msg.text, 1000),
          });
          return;
        }
      } catch (err) {
        const errorMsg =
          err instanceof Error ? err.message : "Live voice bridge failed.";
        safeSend({ type: "error", error: errorMsg });
      }
    });

    clientWs.on("close", () => {
      isClosed = true;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore
        }
        liveSession = null;
      }
    });
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Tube Learn listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
