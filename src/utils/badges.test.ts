import test from "node:test";
import assert from "node:assert/strict";
import { evaluateLearningBadges } from "./badges";
import type { Course } from "../types";

function makeCourse(overrides?: Partial<Course>): Course {
  return {
    id: "c1",
    title: "Test Course",
    description: "",
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    modules: [
      {
        id: "m1",
        title: "Module 1",
        lessons: [
          {
            id: "l1",
            title: "Lesson 1",
            sourceType: "orientation",
            videoId: null,
            url: "",
            channelName: "OpenLearn",
            thumbnailUrl: "",
            durationSeconds: 180,
            licenseStatus: "orientation",
            verificationTier: "local",
            embeddable: true,
            privacyStatus: "public",
            captionsAvailable: true,
            regionRestriction: null,
            ageRestricted: false,
            ytRating: null,
            checkedAt: "2026-12-01T00:00:00.000Z",
            tierNotice: null,
            description: "",
            chapters: [],
            transcript: "word ".repeat(30),
            notes: [
              { id: "n1", seconds: 10, label: "00:10", text: "One", createdAt: "2026-12-01T00:00:00.000Z" },
            ],
            quiz: null,
            completed: false,
            lastTimestampSeconds: 0,
          },
        ],
      },
    ],
    ...overrides,
  };
}

test("evaluateLearningBadges unlocks First Step and Course Finisher when single lesson completes", () => {
  const course = makeCourse();
  course.modules[0].lessons[0].completed = true;

  const firstRun = evaluateLearningBadges([course], [], "2026-12-19T12:00:00.000Z");
  const ids = firstRun.newlyEarned.map((b) => b.id);
  assert.ok(ids.includes("first-lesson"));
  assert.ok(ids.includes("course-finisher"));
  assert.equal(ids.includes("note-taker"), false);

  // Re-evaluating with stored earned records does not duplicate popups
  const secondRun = evaluateLearningBadges(
    [course],
    firstRun.updatedEarned,
    "2026-12-19T12:05:00.000Z"
  );
  assert.equal(secondRun.newlyEarned.length, 0);
  assert.equal(
    secondRun.statuses.find((b) => b.id === "first-lesson")?.earned,
    true
  );
});

test("evaluateLearningBadges unlocks note-taker, transcript-grounded, verified-curator, and quiz-scholar", () => {
  const course = makeCourse();
  const lesson = course.modules[0].lessons[0];
  lesson.sourceType = "youtube";
  lesson.transcript = "concept ".repeat(260);
  lesson.notes = [
    { id: "n1", seconds: 1, label: "00:01", text: "a", createdAt: "2026-12-01T00:00:00.000Z" },
    { id: "n2", seconds: 2, label: "00:02", text: "b", createdAt: "2026-12-01T00:00:00.000Z" },
    { id: "n3", seconds: 3, label: "00:03", text: "c", createdAt: "2026-12-01T00:00:00.000Z" },
  ];
  lesson.quiz = {
    questions: [],
    answers: {},
    score: 3,
    total: 4,
    completedAt: "2026-12-19T12:00:00.000Z",
  };

  const result = evaluateLearningBadges([course], [], "2026-12-19T12:00:00.000Z");
  const ids = result.newlyEarned.map((b) => b.id);
  assert.deepEqual(
    ids.sort(),
    ["note-taker", "quiz-scholar", "transcript-grounded", "verified-curator"].sort()
  );
});
