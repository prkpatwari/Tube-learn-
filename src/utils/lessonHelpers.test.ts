import assert from "node:assert/strict";
import test from "node:test";
import type { CourseModule, Lesson } from "../types";
import {
  buildStudyNotesSpeechText,
  computeModuleStats,
  formatCapturedNoteLabel,
  formatDurationShort,
  formatModuleShortLabel,
  getChannelInitials,
  getLessonSummaryExcerpt,
} from "./lessonHelpers";

function makeLesson(overrides: Partial<Lesson> = {}): Lesson {
  return {
    id: "les-1",
    title: "AI Agents Fundamentals",
    sourceType: "youtube",
    videoId: "abc123def45",
    url: "https://www.youtube.com/watch?v=abc123def45",
    channelName: "OpenLearn Studio",
    thumbnailUrl: "",
    durationSeconds: 480,
    licenseStatus: "creativeCommon",
    verificationTier: "data_api",
    embeddable: true,
    privacyStatus: "public",
    captionsAvailable: true,
    regionRestriction: null,
    ageRestricted: false,
    ytRating: null,
    checkedAt: "2026-12-20T00:00:00.000Z",
    tierNotice: null,
    description: "00:00 Intro\nUnderstand how autonomous agents plan and call tools.\nhttps://example.com",
    chapters: [
      { id: "c1", title: "Intro", seconds: 0, label: "00:00" },
      { id: "c2", title: "Tool Use", seconds: 120, label: "02:00" },
    ],
    transcript: "",
    notes: [{ id: "n1", seconds: 65, label: "01:05", text: "Loop stops on success", createdAt: "2026-12-20T00:00:00.000Z" }],
    quiz: null,
    completed: false,
    lastTimestampSeconds: 0,
    ...overrides,
  };
}

test("formatDurationShort formats seconds, minutes, and hours cleanly", () => {
  assert.equal(formatDurationShort(0), "");
  assert.equal(formatDurationShort(42), "42s");
  assert.equal(formatDurationShort(480), "8m");
  assert.equal(formatDurationShort(3600), "1h");
  assert.equal(formatDurationShort(4320), "1h 12m");
});

test("getLessonSummaryExcerpt skips timestamp lines and URLs", () => {
  const excerpt = getLessonSummaryExcerpt(makeLesson());
  assert.equal(excerpt, "Understand how autonomous agents plan and call tools.");
});

test("getLessonSummaryExcerpt falls back to chapter list when description is empty", () => {
  const excerpt = getLessonSummaryExcerpt(makeLesson({ description: "" }));
  assert.equal(excerpt, "Covers Intro, Tool Use.");
});

test("getChannelInitials handles single and multi-word channel names", () => {
  assert.equal(getChannelInitials("The iScale"), "TI");
  assert.equal(getChannelInitials("Veritasium"), "VE");
});

test("formatModuleShortLabel extracts Day or Module numbers", () => {
  assert.equal(formatModuleShortLabel("Module 1 · Studio Orientation", 0), "Module 1");
  assert.equal(formatModuleShortLabel("Day 2: Tool Calling", 1), "Day 2");
  assert.equal(formatModuleShortLabel("Deep Dive", 2), "Deep Dive");
});

test("formatCapturedNoteLabel distinguishes pending vs locked timestamps", () => {
  assert.equal(formatCapturedNoteLabel(null), "at the video's time");
  assert.equal(formatCapturedNoteLabel(75), "at 01:15");
});

test("buildStudyNotesSpeechText combines title, summary, chapters, and notes", () => {
  const text = buildStudyNotesSpeechText(makeLesson());
  assert.ok(text.includes("AI Agents Fundamentals"));
  assert.ok(text.includes("autonomous agents"));
  assert.ok(text.includes("Tool Use at 02:00"));
  assert.ok(text.includes("Loop stops on success"));
});

test("computeModuleStats ignores sample-slot placeholders", () => {
  const mod: CourseModule = {
    id: "m1",
    title: "Module 1",
    lessons: [
      makeLesson({ id: "a", completed: true }),
      makeLesson({ id: "b", sourceType: "sample-slot", completed: false }),
    ],
  };
  assert.deepEqual(computeModuleStats(mod), {
    total: 1,
    completed: 1,
    allDone: true,
  });
});
