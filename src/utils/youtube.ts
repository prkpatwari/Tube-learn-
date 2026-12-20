import type {
  ChapterItem,
  Course,
  Lesson,
  LicenseStatus,
  VerificationResult,
} from "../types";

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export interface ParsedYouTubeUrl {
  ok: true;
  videoId: string;
  canonicalUrl: string;
  sourceForm: "watch" | "youtu.be" | "shorts" | "embed";
}

export interface ParsedYouTubeUrlError {
  ok: false;
  error: string;
}

/**
 * Parses supported single YouTube video URLs and rejects playlists, channels,
 * malformed links, or unsafe URI schemes.
 */
export function parseYouTubeUrl(
  rawInput: string
): ParsedYouTubeUrl | ParsedYouTubeUrlError {
  const input = (rawInput || "").trim();
  if (!input) {
    return {
      ok: false,
      error: "Please paste a public YouTube video URL.",
    };
  }

  let candidate = input;
  if (!/^https?:\/\//i.test(candidate)) {
    if (
      /^(www\.|m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(
        candidate
      )
    ) {
      candidate = `https://${candidate}`;
    } else {
      return {
        ok: false,
        error:
          "Invalid URL format. Use youtube.com/watch?v=..., youtu.be/..., youtube.com/shorts/..., or youtube.com/embed/...",
      };
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      ok: false,
      error: "Malformed URL. Please copy the full link from YouTube.",
    };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return {
      ok: false,
      error: "Only standard https:// YouTube links are supported.",
    };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
  let videoId = "";
  let sourceForm: ParsedYouTubeUrl["sourceForm"] = "watch";

  if (host === "youtu.be") {
    const seg = parsed.pathname.split("/").filter(Boolean)[0] || "";
    videoId = seg;
    sourceForm = "youtu.be";
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (parts[0] === "watch") {
      videoId = parsed.searchParams.get("v") || "";
      sourceForm = "watch";
    } else if (parts[0] === "shorts" && parts[1]) {
      videoId = parts[1];
      sourceForm = "shorts";
    } else if (parts[0] === "embed" && parts[1]) {
      videoId = parts[1];
      sourceForm = "embed";
    } else if (parts[0] === "live" && parts[1]) {
      videoId = parts[1];
      sourceForm = "watch";
    } else {
      return {
        ok: false,
        error:
          "Only single YouTube video links are supported (watch, youtu.be, shorts, or embed). Channel or playlist links cannot be verified directly.",
      };
    }
  } else {
    return {
      ok: false,
      error:
        "Unsupported domain. Paste a link from youtube.com, youtu.be, or youtube-nocookie.com.",
    };
  }

  if (!VIDEO_ID_RE.test(videoId)) {
    return {
      ok: false,
      error:
        "Could not extract a valid 11-character YouTube video ID from this link.",
    };
  }

  return {
    ok: true,
    videoId,
    canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`,
    sourceForm,
  };
}

export function isSafeYouTubeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === "www.youtube.com" ||
      host === "youtube.com" ||
      host === "youtu.be" ||
      host === "www.youtube-nocookie.com"
    );
  } catch {
    return false;
  }
}

export function formatTimestamp(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function parseTimestampString(label: string): number | null {
  const clean = label.trim().replace(/[()[\]]/g, "");
  const parts = clean.split(":").map((p) => p.trim());
  if (parts.length < 2 || parts.length > 3) return null;
  if (!parts.every((p) => /^\d{1,2}$/.test(p))) return null;
  const nums = parts.map(Number);
  if (nums.length === 2) {
    const [m, s] = nums;
    if (s >= 60) return null;
    return m * 60 + s;
  }
  const [h, m, s] = nums;
  if (m >= 60 || s >= 60) return null;
  return h * 3600 + m * 60 + s;
}

/**
 * Extracts chapter timestamps from a pasted YouTube description or outline.
 * Supports lines like "00:00 Intro", "1:24 - Architecture", "[02:15] Summary".
 */
export function extractChaptersFromDescription(text: string): ChapterItem[] {
  if (!text || !text.trim()) return [];
  const lines = text.split(/\r?\n/);
  const chapters: ChapterItem[] = [];
  const seen = new Set<string>();

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Match timestamp at start of line or after bullet/dash
    const match = line.match(
      /^(?:[-*•]\s*)?\[?\(?((?:\d{1,2}:)?\d{1,2}:\d{2})\)?\]?\s*(?:[-–—:]\s*)?(.+)$/
    );
    if (!match) continue;

    const seconds = parseTimestampString(match[1]);
    const title = match[2].trim();
    if (seconds === null || !title) continue;

    const dedupeKey = `${seconds}:${title.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    chapters.push({
      id: `ch-${seconds}-${chapters.length}`,
      title: title.slice(0, 120),
      seconds,
      label: formatTimestamp(seconds),
    });
  }

  return chapters.sort((a, b) => a.seconds - b.seconds);
}

/**
 * Cleans .srt, .vtt, or .txt transcript content into readable timestamped lines
 * suitable for grounding the AI Tutor and Quick Quiz generator.
 */
export function parseTranscriptFileContent(
  rawContent: string,
  filename = "transcript.txt"
): string {
  const lower = filename.toLowerCase();
  const normalized = (rawContent || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  if (!lower.endsWith(".srt") && !lower.endsWith(".vtt")) {
    return normalized.trim();
  }

  const lines = normalized.split("\n");
  const output: string[] = [];
  let currentTimestamp = "";
  let buffer: string[] = [];

  const flush = () => {
    const text = buffer
      .join(" ")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (text) {
      output.push(currentTimestamp ? `[${currentTimestamp}] ${text}` : text);
    }
    buffer = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flush();
      continue;
    }
    if (line === "WEBVTT" || line.startsWith("Kind:") || line.startsWith("Language:")) {
      continue;
    }
    if (/^\d+$/.test(line) && buffer.length === 0) {
      continue;
    }
    const cueMatch = line.match(
      /^(\d{1,2}:)?(\d{2}):(\d{2})[.,]\d{3}\s*-->\s*/
    );
    if (cueMatch) {
      flush();
      const hours = cueMatch[1] ? Number(cueMatch[1].replace(":", "")) : 0;
      const mins = Number(cueMatch[2]);
      const secs = Number(cueMatch[3]);
      currentTimestamp = formatTimestamp(hours * 3600 + mins * 60 + secs);
      continue;
    }
    if (line.startsWith("NOTE ")) continue;
    buffer.push(line);
  }
  flush();

  return output.join("\n").trim();
}

export interface GateDecision {
  allowed: boolean;
  reasons: string[];
  badgeLabel: string;
}

/**
 * Evaluates whether a verified YouTube video can enter a course under the
 * current Strict CC-BY Only policy.
 */
export function evaluateStrictCcByGate(
  result: VerificationResult,
  strictCcByOnly: boolean
): GateDecision {
  const reasons: string[] = [];

  if (!result.embeddable) {
    reasons.push("Embedding is disabled by the creator or restricted on this video.");
  }

  if (result.privacyStatus !== "public") {
    reasons.push(
      `Video privacy status is "${result.privacyStatus}" (only public videos should be added).`
    );
  }

  if (strictCcByOnly) {
    if (result.tier !== "data_api") {
      reasons.push(
        "Strict CC-BY Only is ON, but license could not be verified without a YouTube Data API v3 key."
      );
    } else if (result.licenseStatus !== "creativeCommon") {
      reasons.push(
        "Strict CC-BY Only is ON, and this video uses the Standard YouTube License (not Creative Commons CC-BY)."
      );
    }
  }

  const allowed = strictCcByOnly
    ? reasons.length === 0
    : result.embeddable && result.privacyStatus === "public";

  const badgeLabel = getLicenseLabel(result.licenseStatus);

  return { allowed, reasons, badgeLabel };
}

export function getLicenseLabel(status: LicenseStatus): string {
  switch (status) {
    case "creativeCommon":
      return "CC-BY Verified (Reuse w/ Attribution)";
    case "youtube":
      return "Standard License (Embed Stream Only)";
    case "orientation":
      return "Local Orientation Module";
    case "unverified":
    default:
      return "License Unverified — Stream Only";
  }
}

export function getShortLicenseLabel(status: LicenseStatus): string {
  switch (status) {
    case "creativeCommon":
      return "CC-BY Verified";
    case "youtube":
      return "Standard License";
    case "orientation":
      return "Orientation";
    case "unverified":
    default:
      return "Unverified";
  }
}

export function formatAttributionCredit(lesson: Lesson): string {
  const checkedDate = lesson.checkedAt
    ? new Date(lesson.checkedAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "Date unknown";

  if (lesson.sourceType === "orientation") {
    return `${lesson.title} — OpenLearn Voice Academy (Local Orientation Module).`;
  }

  const licenseText =
    lesson.licenseStatus === "creativeCommon"
      ? "Creative Commons Attribution license (CC-BY, reuse allowed with attribution)"
      : lesson.licenseStatus === "youtube"
        ? "Standard YouTube License (embed stream only — verify permissions before redistribution)"
        : "License unverified via zero-key oEmbed check (stream only — add YouTube Data API v3 key to verify)";

  return `"${lesson.title}" by ${lesson.channelName || "YouTube Creator"} (${lesson.url}). License status: ${licenseText}. Verified on ${checkedDate}.`;
}

export function formatCourseAttributions(course: Course): string {
  const lessons = course.modules.flatMap((m) =>
    m.lessons.filter((l) => l.sourceType === "youtube")
  );
  if (lessons.length === 0) {
    return `${course.title} — No external YouTube lessons added yet.`;
  }
  const header = `Attribution Credits — ${course.title}\nCompiled in OpenLearn Voice Academy\n`;
  const lines = lessons.map(
    (lesson, i) => `${i + 1}. ${formatAttributionCredit(lesson)}`
  );
  return `${header}\n${lines.join("\n\n")}`;
}

export interface CourseStats {
  totalLessons: number;
  completedLessons: number;
  progressPercent: number;
  youtubeLessons: number;
  ccByCount: number;
  standardCount: number;
  unverifiedCount: number;
  complianceSummary: string;
}

export function computeCourseStats(course: Course): CourseStats {
  const allLessons = course.modules.flatMap((m) => m.lessons);
  const trackable = allLessons.filter((l) => l.sourceType !== "sample-slot");
  const totalLessons = trackable.length;
  const completedLessons = trackable.filter((l) => l.completed).length;
  const progressPercent =
    totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  const youtubeLessons = trackable.filter((l) => l.sourceType === "youtube");
  const ccByCount = youtubeLessons.filter(
    (l) => l.licenseStatus === "creativeCommon"
  ).length;
  const standardCount = youtubeLessons.filter(
    (l) => l.licenseStatus === "youtube"
  ).length;
  const unverifiedCount = youtubeLessons.filter(
    (l) => l.licenseStatus === "unverified"
  ).length;

  let complianceSummary = "Local Orientation";
  if (youtubeLessons.length > 0) {
    if (ccByCount === youtubeLessons.length) {
      complianceSummary = `All ${ccByCount} CC-BY Verified`;
    } else if (ccByCount > 0) {
      complianceSummary = `${ccByCount}/${youtubeLessons.length} CC-BY Verified`;
    } else if (unverifiedCount === youtubeLessons.length) {
      complianceSummary = `${unverifiedCount} Unverified (Stream Only)`;
    } else {
      complianceSummary = `${standardCount} Standard · ${unverifiedCount} Unverified`;
    }
  }

  return {
    totalLessons,
    completedLessons,
    progressPercent,
    youtubeLessons: youtubeLessons.length,
    ccByCount,
    standardCount,
    unverifiedCount,
    complianceSummary,
  };
}

export interface PlayerErrorDiagnostic {
  code: number;
  title: string;
  explanation: string;
  suggestions: string[];
}

export function getPlayerErrorDiagnostic(code: number): PlayerErrorDiagnostic {
  switch (code) {
    case 2:
      return {
        code: 2,
        title: "Invalid Video Parameter (Error 2)",
        explanation:
          "The YouTube player rejected this video identifier or request parameter.",
        suggestions: [
          "Re-verify the original YouTube URL in Add URL / Verify Access.",
          "Open the video directly on YouTube to confirm it still exists.",
        ],
      };
    case 5:
      return {
        code: 5,
        title: "HTML5 Playback Error (Error 5)",
        explanation:
          "The requested video cannot be played inside this browser's embedded HTML5 player.",
        suggestions: [
          "Try switching the YouTube host mode in Settings (youtube.com vs youtube-nocookie.com).",
          "Or watch the lesson directly on YouTube.",
        ],
      };
    case 100:
      return {
        code: 100,
        title: "Video Not Found or Private (Error 100)",
        explanation:
          "This video may have been removed, set to private, or unlisted with restricted access.",
        suggestions: [
          "Check the video directly on YouTube to verify its privacy status.",
          "Skip to the next lesson to keep studying.",
        ],
      };
    case 101:
    case 150:
      return {
        code: code,
        title: `Embedding Disabled by Creator (Error ${code})`,
        explanation:
          "The video owner does not allow this video to be played inside embedded players on external sites or apps.",
        suggestions: [
          "Use 'Watch Directly on YouTube' below while keeping your notes and AI Tutor open here.",
          "Enable Strict CC-BY Only or check embeddability in Verify Access for future videos.",
        ],
      };
    case 153:
      return {
        code: 153,
        title: "Video Player Configuration / Origin Restriction (Error 153)",
        explanation:
          "YouTube rejected the embed request due to missing referrer metadata, domain/origin restrictions, or browser privacy extensions blocking YouTube cookies/referrers.",
        suggestions: [
          "Try toggling Host Mode in Settings between www.youtube.com and www.youtube-nocookie.com.",
          "Check if a browser extension or strict referrer policy is stripping HTTP Referer headers.",
          "Use 'Watch Directly on YouTube' to continue without losing your lesson progress.",
        ],
      };
    default:
      return {
        code,
        title: `Playback Unavailable (Error ${code})`,
        explanation:
          "The official YouTube IFrame Player encountered an unexpected playback issue (this can also be caused by regional geo-blocks).",
        suggestions: [
          "Try watching directly on YouTube or skip to the next lesson.",
        ],
      };
  }
}

export function validateImportedCourseJson(raw: unknown): {
  ok: true;
  courses: Course[];
} | {
  ok: false;
  error: string;
} {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Imported file must be a JSON object or array of courses." };
  }

  const list: unknown[] = Array.isArray(raw)
    ? raw
    : "courses" in raw && Array.isArray((raw as { courses: unknown[] }).courses)
      ? (raw as { courses: unknown[] }).courses
      : [raw];

  if (list.length === 0) {
    return { ok: false, error: "No courses found inside the JSON file." };
  }

  const validated: Course[] = [];

  for (const item of list) {
    if (!item || typeof item !== "object") {
      return { ok: false, error: "Invalid course entry found in JSON." };
    }
    const c = item as Partial<Course>;
    if (typeof c.title !== "string" || !c.title.trim()) {
      return { ok: false, error: "Every imported course must have a non-empty title." };
    }
    if (!Array.isArray(c.modules)) {
      return { ok: false, error: `Course "${c.title}" is missing a modules array.` };
    }

    const safeModules = c.modules.map((m, mi) => ({
      id: typeof m.id === "string" && m.id ? m.id : `mod-imp-${Date.now()}-${mi}`,
      title: typeof m.title === "string" && m.title.trim() ? m.title.trim().slice(0, 160) : `Module ${mi + 1}`,
      lessons: Array.isArray(m.lessons)
        ? m.lessons
            .filter((l) => l && typeof l.title === "string" && l.title.trim())
            .map((l, li) => {
              const safeUrl =
                typeof l.url === "string" && isSafeYouTubeUrl(l.url) ? l.url : "";
              const parsedUrl = safeUrl ? parseYouTubeUrl(safeUrl) : null;
              return {
                id: typeof l.id === "string" && l.id ? l.id : `les-imp-${Date.now()}-${mi}-${li}`,
                title: l.title.trim().slice(0, 200),
                sourceType:
                  l.sourceType === "orientation" || l.sourceType === "sample-slot"
                    ? l.sourceType
                    : "youtube",
                videoId:
                  parsedUrl && parsedUrl.ok
                    ? parsedUrl.videoId
                    : typeof l.videoId === "string" && VIDEO_ID_RE.test(l.videoId)
                      ? l.videoId
                      : null,
                url: safeUrl,
                channelName: typeof l.channelName === "string" ? l.channelName.slice(0, 140) : "",
                thumbnailUrl:
                  typeof l.thumbnailUrl === "string" && l.thumbnailUrl.startsWith("https://")
                    ? l.thumbnailUrl
                    : typeof l.thumbnailUrl === "string" && l.thumbnailUrl.startsWith("/src/assets/")
                      ? l.thumbnailUrl
                      : "",
                durationSeconds: Number.isFinite(l.durationSeconds) ? Math.max(0, Number(l.durationSeconds)) : 0,
                licenseStatus:
                  l.licenseStatus === "creativeCommon" ||
                  l.licenseStatus === "youtube" ||
                  l.licenseStatus === "orientation"
                    ? l.licenseStatus
                    : "unverified",
                verificationTier:
                  l.verificationTier === "data_api" || l.verificationTier === "local"
                    ? l.verificationTier
                    : "oembed",
                embeddable: l.embeddable !== false,
                privacyStatus: typeof l.privacyStatus === "string" ? l.privacyStatus : "public",
                captionsAvailable: typeof l.captionsAvailable === "boolean" ? l.captionsAvailable : null,
                regionRestriction: l.regionRestriction || null,
                ageRestricted: Boolean(l.ageRestricted),
                ytRating: typeof l.ytRating === "string" ? l.ytRating : null,
                checkedAt: typeof l.checkedAt === "string" ? l.checkedAt : new Date().toISOString(),
                tierNotice: typeof l.tierNotice === "string" ? l.tierNotice : null,
                description: typeof l.description === "string" ? l.description.slice(0, 8000) : "",
                chapters: Array.isArray(l.chapters) ? l.chapters : [],
                transcript: typeof l.transcript === "string" ? l.transcript.slice(0, 120000) : "",
                notes: Array.isArray(l.notes) ? l.notes : [],
                quiz: l.quiz || null,
                completed: Boolean(l.completed),
                lastTimestampSeconds: Number.isFinite(l.lastTimestampSeconds)
                  ? Math.max(0, Number(l.lastTimestampSeconds))
                  : 0,
                orientationBody: Array.isArray(l.orientationBody) ? l.orientationBody : undefined,
              } as Lesson;
            })
        : [],
    }));

    validated.push({
      id: `course-imp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: c.title.trim().slice(0, 160),
      description: typeof c.description === "string" ? c.description.slice(0, 600) : "",
      coverImage:
        typeof c.coverImage === "string" &&
        (c.coverImage.startsWith("/src/assets/") || c.coverImage.startsWith("https://"))
          ? c.coverImage
          : undefined,
      createdAt: typeof c.createdAt === "string" ? c.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      modules: safeModules,
    });
  }

  return { ok: true, courses: validated };
}

/**
 * Generates a unique local ID without requiring crypto in older environments.
 */
export function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
