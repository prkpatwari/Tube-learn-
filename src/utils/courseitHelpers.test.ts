import assert from "node:assert/strict";
import test from "node:test";
import type { CourseItem, FlashcardItem } from "../types/courseit";
import {
  binLessonsByPacing,
  buildVoiceoverSourceCues,
  computeCourseProgress,
  computeDubPlaybackRate,
  extractPlaylistId,
  extractYouTubeVideoId,
  formatDurationBadge,
  formatMMSS,
  formatNotesExport,
  isFlashcardDue,
  parseChapterTranscriptToCues,
  parseVoiceShortcutCommand,
  resolveVoicePersonaForChapter,
  scheduleFlashcard,
  updateStreakOnActivity,
} from "./courseitHelpers";

test("extractYouTubeVideoId handles watch, youtu.be, shorts, and mobile URLs", () => {
  assert.equal(extractYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(extractYouTubeVideoId("https://m.youtube.com/watch?v=dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(extractYouTubeVideoId("https://youtu.be/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(extractYouTubeVideoId("https://youtube.com/shorts/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(extractYouTubeVideoId("https://example.com/nope"), null);
  assert.equal(extractPlaylistId("https://www.youtube.com/playlist?list=PL1234567890abcdef"), "PL1234567890abcdef");
});

test("formatMMSS and formatDurationBadge format timestamps accurately", () => {
  assert.equal(formatMMSS(0), "0:00");
  assert.equal(formatMMSS(485), "8:05");
  assert.equal(formatMMSS(3725), "1:02:05");
  assert.equal(formatDurationBadge(480), "8m");
  assert.equal(formatDurationBadge(1020), "17m");
});

test("binLessonsByPacing groups sequential lessons into Day 1, Day 2, Day 3", () => {
  const lessons = [
    { startSec: 0, endSec: 900 },   // 15m
    { startSec: 900, endSec: 1800 }, // 15m -> total 30m (Day 1)
    { startSec: 1800, endSec: 2700 }, // 15m -> Day 2
  ];
  const binned = binLessonsByPacing(lessons, 30);
  assert.deepEqual(
    binned.map((l) => l.dayNumber),
    [1, 1, 2]
  );
});

test("scheduleFlashcard computes FSRS-style nextReviewDate and intervals", () => {
  const baseDate = new Date("2026-12-20T09:00:00");
  const card: FlashcardItem = {
    id: "f1",
    front: "What is RAG?",
    back: "Retrieval-Augmented Generation",
    intervalDays: 0,
    easeFactor: 2.5,
    repetitions: 0,
    nextReviewDate: "2026-12-20",
  };
  assert.equal(isFlashcardDue(card, "2026-12-20"), true);

  const afterGood = scheduleFlashcard(card, "good", baseDate);
  assert.equal(afterGood.intervalDays, 1);
  assert.equal(afterGood.nextReviewDate, "2026-12-21");
  assert.equal(isFlashcardDue(afterGood, "2026-12-20"), false);

  const afterEasy = scheduleFlashcard(card, "easy", baseDate);
  assert.equal(afterEasy.intervalDays, 4);
  assert.equal(afterEasy.nextReviewDate, "2026-12-24");

  const afterAgain = scheduleFlashcard(afterGood, "again", baseDate);
  assert.equal(afterAgain.intervalDays, 0);
  assert.equal(afterAgain.nextReviewDate, "2026-12-20");
});

test("updateStreakOnActivity increments consecutive days and resets after gap", () => {
  const day1 = updateStreakOnActivity(
    { currentStreak: 0, longestStreak: 0, lastActiveDate: null },
    "2026-12-19"
  );
  assert.equal(day1.currentStreak, 1);

  const sameDay = updateStreakOnActivity(day1, "2026-12-19");
  assert.equal(sameDay.currentStreak, 1);

  const nextDay = updateStreakOnActivity(day1, "2026-12-20");
  assert.equal(nextDay.currentStreak, 2);
  assert.equal(nextDay.longestStreak, 2);

  const afterGap = updateStreakOnActivity(nextDay, "2026-12-25");
  assert.equal(afterGap.currentStreak, 1);
  assert.equal(afterGap.longestStreak, 2);
});

test("parseVoiceShortcutCommand detects note, seek, next, complete, and quiz commands", () => {
  assert.deepEqual(parseVoiceShortcutCommand("Take a note: Check tool calling"), {
    type: "note",
    text: "Check tool calling",
  });
  assert.deepEqual(parseVoiceShortcutCommand("Jump to 02:35"), {
    type: "seek",
    seconds: 155,
  });
  assert.deepEqual(parseVoiceShortcutCommand("Next lesson"), { type: "next" });
  assert.deepEqual(parseVoiceShortcutCommand("Mark complete"), { type: "complete" });
  assert.deepEqual(parseVoiceShortcutCommand("Quiz me"), { type: "quiz" });
  assert.equal(parseVoiceShortcutCommand("Why do agents hallucinate?"), null);
});

test("computeCourseProgress and formatNotesExport return clean outputs", () => {
  const course: CourseItem = {
    id: "c1",
    courseTitle: "Demo Agents",
    creatorName: "The iScale",
    subscriberLabel: "403K subscribers",
    videoId: "",
    thumbnailUrl: "",
    totalDurationSec: 480,
    pacingMinutes: 60,
    level: "Beginner",
    sourceLabel: "Curated course",
    createdAt: "2026-12-20",
    updatedAt: "2026-12-20",
    lessons: [
      {
        id: "l1",
        dayNumber: 1,
        order: 1,
        title: "Intro",
        summary: "Summary",
        startSec: 0,
        endSec: 480,
        durationLabel: "8m",
        keyTakeaways: ["Point A"],
        studyNotes: {
          en: {
            summary: "Core summary.",
            takeaways: ["Takeaway one"],
            glossary: [],
            actionable: "Try it.",
          },
          te: { summary: "", takeaways: [], glossary: [], actionable: "" },
          hi: { summary: "", takeaways: [], glossary: [], actionable: "" },
        },
        glossary: [],
        captions: [],
        quizQuestions: [],
        flashcards: [],
        feynmanPrompt: "Explain intro",
        completed: true,
      },
    ],
  };

  assert.deepEqual(computeCourseProgress(course), {
    completed: 1,
    total: 1,
    percent: 100,
    daysCount: 1,
  });

  const md = formatNotesExport(
    [course],
    [
      {
        id: "n1",
        courseId: "c1",
        lessonId: "l1",
        timestampSec: 65,
        text: "Agent loops matter",
        createdAt: "2026-12-20",
      },
    ],
    "md"
  );
  assert.ok(md.includes("# Tube Learn"));
  assert.ok(md.includes("**[01:05]**"));
  assert.ok(md.includes("Takeaway one"));
});

test("buildVoiceoverSourceCues preserves captions or builds timed fallback cues", () => {
  const baseLesson: CourseItem["lessons"][number] = {
    id: "l-vo",
    dayNumber: 1,
    order: 1,
    title: "Voice-Over Demo",
    summary: "Short summary.",
    startSec: 100,
    endSec: 400,
    durationLabel: "5m",
    keyTakeaways: ["First point", "Second point"],
    studyNotes: {
      en: { summary: "Core intro.", takeaways: ["Point 1", "Point 2"], glossary: [], actionable: "Practice." },
      te: { summary: "", takeaways: [], glossary: [], actionable: "" },
      hi: { summary: "", takeaways: [], glossary: [], actionable: "" },
    },
    glossary: [],
    captions: [{ startSec: 100, endSec: 200, text: "Existing cue" }],
    quizQuestions: [],
    flashcards: [],
    feynmanPrompt: "",
    completed: false,
  };

  assert.deepEqual(buildVoiceoverSourceCues(baseLesson), [
    { startSec: 100, endSec: 200, text: "Existing cue" },
  ]);

  const generated = buildVoiceoverSourceCues({ ...baseLesson, captions: [] });
  assert.equal(generated.length, 4);
  assert.equal(generated[0].startSec, 100);
  assert.equal(generated[generated.length - 1].endSec, 400);

  const fromTranscript = buildVoiceoverSourceCues({
    ...baseLesson,
    transcript: "[00:00] First line\n[00:30] Second line",
  });
  assert.equal(fromTranscript.length, 2);
  assert.equal(fromTranscript[0].startSec, 100);
  assert.equal(fromTranscript[1].startSec, 130);
  assert.equal(fromTranscript[1].endSec, 400);
});

test("parseChapterTranscriptToCues handles plain text and global/relative timestamps", () => {
  const plain = parseChapterTranscriptToCues("One. Two. Three.", 60, 120);
  assert.equal(plain.length, 3);
  assert.equal(plain[0].startSec, 60);
  assert.equal(plain[2].endSec, 120);

  const global = parseChapterTranscriptToCues("02:00 Intro line\n02:45 Next line", 120, 240);
  assert.equal(global.length, 2);
  assert.equal(global[0].startSec, 120);
  assert.equal(global[0].endSec, 165);
  assert.equal(global[1].startSec, 165);
});

test("resolveVoicePersonaForChapter and computeDubPlaybackRate match chapter tone and pacing", () => {
  const handsOn = resolveVoicePersonaForChapter("auto", "Build an AI Agent from Scratch", "Step-by-step tool demo");
  assert.equal(handsOn.voice, "Fenrir");
  const deepDive = resolveVoicePersonaForChapter("auto", "RAG Architecture & Memory Systems", "Core technical theory");
  assert.equal(deepDive.voice, "Charon");
  const explicit = resolveVoicePersonaForChapter("Puck", "Build anything", "demo");
  assert.equal(explicit.voice, "Puck");

  assert.equal(computeDubPlaybackRate(12, 10, 1), 1.2);
  assert.equal(computeDubPlaybackRate(30, 10, 1), 1.45);
  assert.equal(computeDubPlaybackRate(5, 10, 1), 0.85);
});
