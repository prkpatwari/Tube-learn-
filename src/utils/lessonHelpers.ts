import type { CourseModule, Lesson } from "../types";
import { formatTimestamp } from "./youtube";

/**
 * Compact duration label for thumbnail badges and lesson headers (e.g. "8m", "1h 12m", or "45s").
 */
export function formatDurationShort(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds || 0));
  if (safe === 0) return "";
  if (safe < 60) return `${safe}s`;
  const totalMinutes = Math.round(safe / 60);
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

/**
 * Derive a clean 1-2 sentence summary excerpt for a lesson without hallucinating details.
 */
export function getLessonSummaryExcerpt(lesson: Lesson, maxChars = 190): string {
  if (lesson.orientationBody && lesson.orientationBody.length > 0) {
    const first = lesson.orientationBody[0].trim();
    return first.length > maxChars ? `${first.slice(0, maxChars - 1).trim()}…` : first;
  }

  const desc = (lesson.description || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(
      (line) =>
        line.length > 0 &&
        !/^\d{1,2}:\d{2}(:\d{2})?\s+/.test(line) &&
        !/^https?:\/\//i.test(line)
    )
    .join(" ");

  if (desc.length > 0) {
    return desc.length > maxChars ? `${desc.slice(0, maxChars - 1).trim()}…` : desc;
  }

  if (lesson.chapters.length > 0) {
    const titles = lesson.chapters
      .slice(0, 3)
      .map((c) => c.title)
      .join(", ");
    return `Covers ${titles}${lesson.chapters.length > 3 ? ", and more" : ""}.`;
  }

  if (lesson.sourceType === "sample-slot") {
    return "Paste a public YouTube URL to verify embeddability, check license metadata, and populate chapters.";
  }

  return "No lesson summary or transcript added yet. Paste context in Transcript / Context to unlock grounded study notes.";
}

/**
 * Initials avatar fallback for YouTube channel / creator attribution cards.
 */
export function getChannelInitials(channelName: string): string {
  const clean = (channelName || "OL").trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

/**
 * Short tab label for a module inside the bottom grouped lesson queue ("Day 1", "Module 1", etc.).
 */
export function formatModuleShortLabel(moduleTitle: string, index: number): string {
  const dayMatch = moduleTitle.match(/\b(Day\s+\d+)\b/i);
  if (dayMatch) return dayMatch[1];
  const modMatch = moduleTitle.match(/\b(Module\s+\d+)\b/i);
  if (modMatch) return modMatch[1];
  const clean = moduleTitle.trim();
  if (clean.length > 0 && clean.length <= 16) return clean;
  return `Module ${index + 1}`;
}

/**
 * Build readable study notes text for browser Read Aloud (Web Speech API).
 */
export function buildStudyNotesSpeechText(lesson: Lesson): string {
  const parts: string[] = [lesson.title];

  if (lesson.orientationBody && lesson.orientationBody.length > 0) {
    parts.push(...lesson.orientationBody);
  } else {
    const excerpt = getLessonSummaryExcerpt(lesson, 360);
    if (excerpt) parts.push(excerpt);
  }

  if (lesson.chapters.length > 0) {
    parts.push(
      `Chapters: ${lesson.chapters.map((c) => `${c.title} at ${c.label}`).join(". ")}.`
    );
  }

  if (lesson.notes.length > 0) {
    parts.push(
      `Your saved notes: ${[...lesson.notes]
        .sort((a, b) => a.seconds - b.seconds)
        .map((n) => `${n.text}`)
        .join(". ")}.`
    );
  }

  return parts.filter(Boolean).join(". ");
}

/**
 * Label for the auto-captured note timestamp chip.
 */
export function formatCapturedNoteLabel(capturedSeconds: number | null): string {
  if (capturedSeconds === null) return "at the video's time";
  return `at ${formatTimestamp(capturedSeconds)}`;
}

/**
 * Compute completion stats for a single module/day tab.
 */
export function computeModuleStats(mod: CourseModule): {
  total: number;
  completed: number;
  allDone: boolean;
} {
  const trackable = mod.lessons.filter((l) => l.sourceType !== "sample-slot");
  const total = trackable.length;
  const completed = trackable.filter((l) => l.completed).length;
  return {
    total,
    completed,
    allDone: total > 0 && completed === total,
  };
}
