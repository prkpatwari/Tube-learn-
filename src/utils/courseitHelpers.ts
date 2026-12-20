import type {
  CaptionCue,
  CourseItem,
  CourseLesson,
  DailyActivity,
  DailyPacingMinutes,
  DubLanguageCode,
  DubVoiceCharacter,
  DubVoiceName,
  FlashcardItem,
  FSRSGrade,
  PinnedNote,
  StreakState,
} from "../types/courseit";

export const DUB_LANGUAGES: Array<{
  code: DubLanguageCode;
  label: string;
  nativeLabel: string;
  englishName: string;
  bcp47: string;
}> = [
  { code: "te", label: "తెలుగు (Telugu)", nativeLabel: "తెలుగు", englishName: "Telugu", bcp47: "te-IN" },
  { code: "hi", label: "हिन्दी (Hindi)", nativeLabel: "हिन्दी", englishName: "Hindi", bcp47: "hi-IN" },
  { code: "ta", label: "தமிழ் (Tamil)", nativeLabel: "தமிழ்", englishName: "Tamil", bcp47: "ta-IN" },
  { code: "kn", label: "ಕನ್ನಡ (Kannada)", nativeLabel: "ಕನ್ನಡ", englishName: "Kannada", bcp47: "kn-IN" },
  { code: "ml", label: "മലയാളം (Malayalam)", nativeLabel: "മലയാളം", englishName: "Malayalam", bcp47: "ml-IN" },
  { code: "en", label: "English", nativeLabel: "English", englishName: "English", bcp47: "en-US" },
  { code: "es", label: "Español (Spanish)", nativeLabel: "Español", englishName: "Spanish", bcp47: "es-ES" },
  { code: "fr", label: "Français (French)", nativeLabel: "Français", englishName: "French", bcp47: "fr-FR" },
];

export const DUB_VOICES: Array<{ id: DubVoiceCharacter; label: string; style: string }> = [
  { id: "auto", label: "Auto · Match chapter", style: "" },
  { id: "Kore", label: "Kore · Warm Instructor", style: "Warm, reassuring educational instructor explaining concepts clearly" },
  { id: "Puck", label: "Puck · Clear Narrator", style: "Crisp, steady, articulate educational narrator" },
  { id: "Zephyr", label: "Zephyr · Bright Guide", style: "Friendly, upbeat, conversational learning guide" },
  { id: "Charon", label: "Charon · Deep Host", style: "Calm, authoritative, deep documentary host voice" },
  { id: "Fenrir", label: "Fenrir · Energetic Creator", style: "Engaging, lively, enthusiastic YouTube creator voice" },
];

export function resolveVoicePersonaForChapter(
  selected: DubVoiceCharacter,
  lessonTitle: string,
  lessonSummary: string
): { voice: DubVoiceName; style: string; characterLabel: string } {
  if (selected !== "auto") {
    const found = DUB_VOICES.find((v) => v.id === selected);
    return {
      voice: selected,
      style: found?.style || "Clear, warm, natural educational instructor voiceover dub",
      characterLabel: found?.label || selected,
    };
  }
  const text = `${lessonTitle} ${lessonSummary}`.toLowerCase();
  if (/(build|scratch|hands-on|demo|project|code|tool|api|action|step-by-step)/.test(text)) {
    return {
      voice: "Fenrir",
      style: "Engaging, upbeat hands-on YouTube instructor walking through practical steps",
      characterLabel: "Energetic Creator (Fenrir)",
    };
  }
  if (/(architecture|security|deep|rag|hallucination|system|core|definition|theory|memory|context)/.test(text)) {
    return {
      voice: "Charon",
      style: "Calm, clear, thoughtful technical explainer matching an in-depth lecture chapter",
      characterLabel: "Deep Host (Charon)",
    };
  }
  if (/(intro|welcome|overview|getting started|fundamentals|course structure)/.test(text)) {
    return {
      voice: "Zephyr",
      style: "Welcoming, bright, enthusiastic course host introducing the chapter",
      characterLabel: "Bright Guide (Zephyr)",
    };
  }
  return {
    voice: "Kore",
    style: "Warm, natural, clear educational narrator matched to the lesson pace",
    characterLabel: "Warm Instructor (Kore)",
  };
}

function parseTimestampTokenToSec(token: string): number | null {
  const parts = token.split(":").map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

/**
 * Parse a raw video transcript (with optional [MM:SS] or HH:MM:SS timestamps)
 * into chapter-aligned CaptionCue entries spanning [lessonStartSec, lessonEndSec].
 */
export function parseChapterTranscriptToCues(
  rawTranscript: string,
  lessonStartSec: number,
  lessonEndSec: number
): CaptionCue[] {
  const safeStart = Math.max(0, Math.floor(lessonStartSec));
  const safeEnd = Math.max(safeStart + 10, Math.floor(lessonEndSec));
  const duration = safeEnd - safeStart;

  const lines = (rawTranscript || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const tsRegex = /^[\[(]?(\d{1,2}:\d{2}(?::\d{2})?)[\])]?\s*[-–—:]?\s*(.+)$/;
  const parsedTimed: Array<{ ts: number; text: string }> = [];

  for (const line of lines) {
    const m = line.match(tsRegex);
    if (m) {
      const sec = parseTimestampTokenToSec(m[1]);
      const text = m[2].trim();
      if (sec !== null && text) {
        parsedTimed.push({ ts: sec, text });
      }
    }
  }

  if (parsedTimed.length >= 1) {
    parsedTimed.sort((a, b) => a.ts - b.ts);
    const maxTs = parsedTimed[parsedTimed.length - 1].ts;
    const looksRelativeToChapter =
      safeStart > 0 && maxTs <= duration + 15 && parsedTimed[0].ts < safeStart;

    const normalized = parsedTimed.map((item) => {
      const rawGlobal = looksRelativeToChapter ? safeStart + item.ts : item.ts;
      return {
        startSec: Math.min(safeEnd - 1, Math.max(safeStart, Math.floor(rawGlobal))),
        text: item.text,
      };
    });

    return normalized.map((item, idx) => {
      const nextStart =
        idx < normalized.length - 1
          ? normalized[idx + 1].startSec
          : safeEnd;
      const endSec = Math.max(item.startSec + 4, Math.min(safeEnd, nextStart));
      return {
        startSec: item.startSec,
        endSec,
        text: item.text,
      };
    });
  }

  // Plain untimed transcript: split lines or sentences evenly across the chapter
  const segments =
    lines.length > 1
      ? lines
      : lines[0]
          .split(/(?<=[.!?])\s+/)
          .map((s) => s.trim())
          .filter(Boolean);
  const capped = segments.slice(0, 24);
  const step = Math.max(4, Math.floor(duration / capped.length));

  return capped.map((text, idx) => ({
    startSec: safeStart + idx * step,
    endSec:
      idx === capped.length - 1
        ? safeEnd
        : Math.min(safeEnd, safeStart + (idx + 1) * step),
    text,
  }));
}

/**
 * Compute gentle playback speed so dubbed speech finishes within the chapter cue window.
 */
export function computeDubPlaybackRate(
  audioDurationSec: number,
  targetCueDurationSec: number,
  userBaseRate = 1
): number {
  const base = Math.min(2, Math.max(0.75, Number.isFinite(userBaseRate) ? userBaseRate : 1));
  if (
    !Number.isFinite(audioDurationSec) ||
    audioDurationSec <= 0 ||
    !Number.isFinite(targetCueDurationSec) ||
    targetCueDurationSec <= 0
  ) {
    return base;
  }
  const idealFit = audioDurationSec / targetCueDurationSec;
  // Gently adapt only when speech would run over or lag wildly behind the cue window
  const clampedFit = Math.min(1.45, Math.max(0.85, idealFit));
  return Number(Math.min(2, Math.max(0.75, clampedFit * base)).toFixed(2));
}

export function formatMMSS(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatMMSSPadded(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function formatDurationBadge(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  if (safe < 60) return `${safe}s`;
  const mins = Math.round(safe / 60);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function todayDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = (input || "").trim();
  if (!trimmed) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^(www\.|m\.)/, "");
    if (host === "youtu.be") {
      const id = url.pathname.slice(1).split("/")[0];
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === "youtube.com" || host === "youtube-nocookie.com") {
      const v = url.searchParams.get("v");
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split("/").filter(Boolean);
      if (
        (parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live") &&
        parts[1] &&
        /^[A-Za-z0-9_-]{11}$/.test(parts[1])
      ) {
        return parts[1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function extractPlaylistId(input: string): string | null {
  try {
    const url = new URL(input.trim());
    const list = url.searchParams.get("list");
    return list && /^[A-Za-z0-9_-]{10,64}$/.test(list) ? list : null;
  } catch {
    return null;
  }
}

export function isSafeExternalUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function getChannelInitials(name: string): string {
  const words = (name || "CV").trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return (name || "CV").slice(0, 2).toUpperCase();
}

/**
 * Bin lessons sequentially into Day 1, Day 2, Day 3 based on daily pacing target minutes.
 */
export function binLessonsByPacing<T extends { startSec: number; endSec: number }>(
  lessons: T[],
  pacingMinutes: DailyPacingMinutes
): Array<T & { dayNumber: number }> {
  const targetSec = pacingMinutes * 60;
  let day = 1;
  let accumulated = 0;

  return lessons.map((lesson, idx) => {
    const dur = Math.max(60, lesson.endSec - lesson.startSec);
    if (idx > 0 && accumulated + dur > targetSec && accumulated > 0) {
      day += 1;
      accumulated = 0;
    }
    accumulated += dur;
    return { ...lesson, dayNumber: day };
  });
}

/**
 * FSRS-inspired local flashcard scheduling.
 */
export function scheduleFlashcard(
  card: FlashcardItem,
  grade: FSRSGrade,
  now: Date = new Date()
): FlashcardItem {
  let interval = Math.max(0, card.intervalDays || 0);
  let ease = Math.max(1.3, card.easeFactor || 2.5);
  let reps = Math.max(0, card.repetitions || 0);

  if (grade === "again") {
    reps = 0;
    interval = 0; // Due again today
    ease = Math.max(1.3, ease - 0.2);
  } else if (grade === "hard") {
    reps = reps + 1;
    interval = interval === 0 ? 1 : Math.max(1, Math.round(interval * 1.2));
    ease = Math.max(1.3, ease - 0.15);
  } else if (grade === "good") {
    reps = reps + 1;
    if (reps === 1) interval = 1;
    else if (reps === 2) interval = 3;
    else interval = Math.max(2, Math.round(interval * ease));
  } else {
    reps = reps + 1;
    interval = reps === 1 ? 4 : Math.max(4, Math.round(interval * ease * 1.3));
    ease = Math.min(3.2, ease + 0.15);
  }

  const nextDate = new Date(now);
  nextDate.setDate(nextDate.getDate() + interval);

  return {
    ...card,
    intervalDays: interval,
    easeFactor: Number(ease.toFixed(2)),
    repetitions: reps,
    nextReviewDate: todayDateKey(nextDate),
    lastGrade: grade,
  };
}

export function isFlashcardDue(card: FlashcardItem, todayKey = todayDateKey()): boolean {
  const cardDay = (card.nextReviewDate || "").slice(0, 10);
  if (!cardDay) return true;
  return cardDay <= todayKey;
}

export function countDueFlashcards(courses: CourseItem[], todayKey = todayDateKey()): number {
  let count = 0;
  for (const c of courses) {
    for (const l of c.lessons) {
      for (const f of l.flashcards) {
        if (isFlashcardDue(f, todayKey)) count += 1;
      }
    }
  }
  return count;
}

export function computeCourseProgress(course: CourseItem): {
  completed: number;
  total: number;
  percent: number;
  daysCount: number;
} {
  const total = course.lessons.length;
  const completed = course.lessons.filter((l) => l.completed).length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  const days = new Set(course.lessons.map((l) => l.dayNumber));
  return { completed, total, percent, daysCount: Math.max(1, days.size) };
}

export function updateStreakOnActivity(
  streak: StreakState,
  todayKey = todayDateKey()
): StreakState {
  if (streak.lastActiveDate === todayKey) {
    return streak;
  }
  if (!streak.lastActiveDate) {
    return {
      currentStreak: 1,
      longestStreak: Math.max(1, streak.longestStreak),
      lastActiveDate: todayKey,
    };
  }
  const prev = new Date(`${streak.lastActiveDate}T00:00:00`);
  const cur = new Date(`${todayKey}T00:00:00`);
  const diffDays = Math.round((cur.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));

  const nextStreak = diffDays === 1 ? streak.currentStreak + 1 : 1;
  return {
    currentStreak: nextStreak,
    longestStreak: Math.max(streak.longestStreak, nextStreak),
    lastActiveDate: todayKey,
  };
}

export function getRecentQuizAccuracy(activity: Record<string, DailyActivity>): number | null {
  let correct = 0;
  let total = 0;
  for (const day of Object.values(activity)) {
    correct += day.quizCorrectTotal || 0;
    total += day.quizQuestionsTotal || 0;
  }
  if (total === 0) return null;
  return Math.round((correct / total) * 100);
}

/**
 * Parse natural voice command shortcuts executed directly inside the client player.
 */
export function parseVoiceShortcutCommand(
  rawText: string
):
  | { type: "note"; text: string }
  | { type: "seek"; seconds: number }
  | { type: "next" }
  | { type: "complete" }
  | { type: "quiz" }
  | null {
  const clean = rawText.trim();
  const noteMatch = clean.match(/^(?:take a note|save note|note)\s*[:,-]\s*(.+)$/i);
  if (noteMatch && noteMatch[1].trim()) {
    return { type: "note", text: noteMatch[1].trim() };
  }
  const seekMatch = clean.match(/(?:jump to|go to|seek to|skip to)\s+(\d{1,2}):(\d{2})/i);
  if (seekMatch) {
    return {
      type: "seek",
      seconds: Number(seekMatch[1]) * 60 + Number(seekMatch[2]),
    };
  }
  if (/^(?:next lesson|next chapter|skip lesson)\.?$/i.test(clean)) {
    return { type: "next" };
  }
  if (/^(?:mark complete|mark as complete|mark completed|mark as completed|done)\.?$/i.test(clean)) {
    return { type: "complete" };
  }
  if (/^(?:quiz me|start quiz|open quiz)\.?$/i.test(clean)) {
    return { type: "quiz" };
  }
  return null;
}

/**
 * Export all notes and study notes as clean Markdown or plain text.
 */
export function formatNotesExport(
  courses: CourseItem[],
  notes: PinnedNote[],
  format: "md" | "txt"
): string {
  const lines: string[] = [];
  if (format === "md") {
    lines.push("# Tube Learn — Notes Vault", "");
  } else {
    lines.push("Tube Learn — Notes Vault", "========================", "");
  }

  for (const course of courses) {
    const courseNotes = notes
      .filter((n) => n.courseId === course.id)
      .sort((a, b) => a.timestampSec - b.timestampSec);

    lines.push(format === "md" ? `## ${course.courseTitle}` : course.courseTitle);
    lines.push(
      format === "md"
        ? `*Creator: ${course.creatorName}*`
        : `Creator: ${course.creatorName}`,
      ""
    );

    if (courseNotes.length > 0) {
      lines.push(format === "md" ? "### My Notes" : "MY NOTES:");
      for (const n of courseNotes) {
        const lesson = course.lessons.find((l) => l.id === n.lessonId);
        const ts = formatMMSSPadded(n.timestampSec);
        const title = lesson ? ` (${lesson.title})` : "";
        lines.push(
          format === "md"
            ? `- **[${ts}]**${title}: ${n.text}`
            : `[${ts}]${title}: ${n.text}`
        );
      }
      lines.push("");
    }

    lines.push(format === "md" ? "### Study Notes" : "STUDY NOTES:");
    for (const lesson of course.lessons) {
      lines.push(
        format === "md"
          ? `#### ${lesson.order}. ${lesson.title} (${lesson.durationLabel})`
          : `${lesson.order}. ${lesson.title} (${lesson.durationLabel})`
      );
      lines.push(lesson.studyNotes.en.summary);
      for (const t of lesson.studyNotes.en.takeaways) {
        lines.push(`- ${t}`);
      }
      lines.push("");
    }
  }

  return lines.join("\n").trim() + "\n";
}

export function makeUniqueId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getActiveLessonDuration(lesson: CourseLesson): number {
  return Math.max(1, lesson.endSec - lesson.startSec);
}

/**
 * Return caption cues for AI voice-over translation & dubbing.
 * If a lesson has no timed captions yet, evenly segments its summary and key takeaways.
 */
export function buildVoiceoverSourceCues(lesson: CourseLesson): CaptionCue[] {
  if (lesson.transcript && lesson.transcript.trim().length > 0) {
    const parsed = parseChapterTranscriptToCues(
      lesson.transcript,
      lesson.startSec,
      lesson.endSec
    );
    if (parsed.length > 0) return parsed;
  }

  const valid = (lesson.captions || []).filter((c) => c.text && c.text.trim().length > 0);
  if (valid.length > 0) return valid;

  const fallbackLines = [
    lesson.studyNotes?.en?.summary || lesson.summary,
    ...(lesson.studyNotes?.en?.takeaways || lesson.keyTakeaways || []),
    lesson.studyNotes?.en?.actionable || "",
  ]
    .map((s) => s.trim())
    .filter(Boolean);

  if (fallbackLines.length === 0) {
    return [
      {
        startSec: lesson.startSec,
        endSec: lesson.endSec,
        text: lesson.title,
      },
    ];
  }

  const totalDur = getActiveLessonDuration(lesson);
  const step = Math.max(5, Math.floor(totalDur / fallbackLines.length));
  return fallbackLines.map((text, idx) => ({
    startSec: lesson.startSec + idx * step,
    endSec:
      idx === fallbackLines.length - 1
        ? lesson.endSec
        : Math.min(lesson.endSec, lesson.startSec + (idx + 1) * step),
    text,
  }));
}
