import test from "node:test";
import assert from "node:assert/strict";
import {
  parseYouTubeUrl,
  formatTimestamp,
  parseTimestampString,
  extractChaptersFromDescription,
  parseTranscriptFileContent,
  evaluateStrictCcByGate,
  formatAttributionCredit,
  computeCourseStats,
  validateImportedCourseJson,
} from "./youtube";
import type { Course, VerificationResult } from "../types";

test("parseYouTubeUrl accepts watch, youtu.be, shorts, and embed URLs", () => {
  const watch = parseYouTubeUrl("https://www.youtube.com/watch?v=aqz-KE-bpKQ&t=15s");
  assert.equal(watch.ok, true);
  if (watch.ok) {
    assert.equal(watch.videoId, "aqz-KE-bpKQ");
    assert.equal(watch.sourceForm, "watch");
  }

  const short = parseYouTubeUrl("https://youtu.be/aqz-KE-bpKQ?si=abc");
  assert.equal(short.ok, true);
  if (short.ok) {
    assert.equal(short.videoId, "aqz-KE-bpKQ");
    assert.equal(short.sourceForm, "youtu.be");
  }

  const shorts = parseYouTubeUrl("https://youtube.com/shorts/aqz-KE-bpKQ");
  assert.equal(shorts.ok, true);
  if (shorts.ok) {
    assert.equal(shorts.sourceForm, "shorts");
  }

  const embed = parseYouTubeUrl("https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ");
  assert.equal(embed.ok, true);
  if (embed.ok) {
    assert.equal(embed.sourceForm, "embed");
  }
});

test("parseYouTubeUrl rejects malformed, playlist, and unsafe URLs", () => {
  assert.equal(parseYouTubeUrl("").ok, false);
  assert.equal(parseYouTubeUrl("not-a-url").ok, false);
  assert.equal(parseYouTubeUrl("https://vimeo.com/123456789").ok, false);
  assert.equal(parseYouTubeUrl("https://www.youtube.com/playlist?list=PL12345").ok, false);
  assert.equal(parseYouTubeUrl("javascript:alert(1)").ok, false);
  assert.equal(parseYouTubeUrl("https://www.youtube.com/watch?v=short").ok, false);
});

test("timestamp parsing and formatting round-trip accurately", () => {
  assert.equal(formatTimestamp(0), "00:00");
  assert.equal(formatTimestamp(75), "01:15");
  assert.equal(formatTimestamp(3665), "1:01:05");
  assert.equal(parseTimestampString("01:15"), 75);
  assert.equal(parseTimestampString("[1:01:05]"), 3665);
  assert.equal(parseTimestampString("02:99"), null);
});

test("extractChaptersFromDescription extracts sorted unique chapters", () => {
  const desc = `
    Welcome to the course!
    02:15 - Neural Networks Overview
    00:00 Introduction
    [01:05] Setting up Python
    00:00 Introduction
    Some regular description line without a timestamp.
  `;
  const chapters = extractChaptersFromDescription(desc);
  assert.equal(chapters.length, 3);
  assert.deepEqual(
    chapters.map((c) => c.seconds),
    [0, 65, 135]
  );
  assert.equal(chapters[1].title, "Setting up Python");
});

test("parseTranscriptFileContent strips SRT and VTT cue scaffolding cleanly", () => {
  const srt = `1
00:00:01,000 --> 00:00:04,000
Hello learners, <i>welcome</i> back.

2
00:00:12,500 --> 00:00:15,000
Today we explore attention mechanisms.
`;
  const cleanedSrt = parseTranscriptFileContent(srt, "lesson.srt");
  assert.match(cleanedSrt, /\[00:01\] Hello learners, welcome back\./);
  assert.match(cleanedSrt, /\[00:12\] Today we explore attention mechanisms\./);

  const vtt = `WEBVTT
Kind: captions
Language: en

00:01:05.000 --> 00:01:08.000
First key principle.
`;
  const cleanedVtt = parseTranscriptFileContent(vtt, "lesson.vtt");
  assert.equal(cleanedVtt, "[01:05] First key principle.");
});

test("evaluateStrictCcByGate enforces CC-BY, embeddable, and public checks", () => {
  const baseVerified: VerificationResult = {
    videoId: "aqz-KE-bpKQ",
    url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
    tier: "data_api",
    title: "Sample CC Video",
    channelName: "Open Edu",
    description: "",
    thumbnailUrl: "",
    durationSeconds: 300,
    licenseStatus: "creativeCommon",
    embeddable: true,
    privacyStatus: "public",
    captionsAvailable: true,
    regionRestriction: null,
    ageRestricted: false,
    ytRating: null,
    checkedAt: "2026-12-01T00:00:00.000Z",
    tierNotice: null,
  };

  assert.equal(evaluateStrictCcByGate(baseVerified, true).allowed, true);

  const standardVideo: VerificationResult = {
    ...baseVerified,
    licenseStatus: "youtube",
  };
  assert.equal(evaluateStrictCcByGate(standardVideo, true).allowed, false);
  assert.equal(evaluateStrictCcByGate(standardVideo, false).allowed, true);

  const oembedUnverified: VerificationResult = {
    ...baseVerified,
    tier: "oembed",
    licenseStatus: "unverified",
  };
  assert.equal(evaluateStrictCcByGate(oembedUnverified, true).allowed, false);
  assert.equal(evaluateStrictCcByGate(oembedUnverified, false).allowed, true);

  const embedDisabled: VerificationResult = {
    ...baseVerified,
    embeddable: false,
  };
  assert.equal(evaluateStrictCcByGate(embedDisabled, true).allowed, false);
  assert.equal(evaluateStrictCcByGate(embedDisabled, false).allowed, false);
});

test("computeCourseStats and formatAttributionCredit reflect compliance accurately", () => {
  const course: Course = {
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
            title: "Intro Video",
            sourceType: "youtube",
            videoId: "aqz-KE-bpKQ",
            url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
            channelName: "Open Edu",
            thumbnailUrl: "",
            durationSeconds: 120,
            licenseStatus: "creativeCommon",
            verificationTier: "data_api",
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
            transcript: "",
            notes: [],
            quiz: null,
            completed: true,
            lastTimestampSeconds: 0,
          },
          {
            id: "l2",
            title: "Standard Video",
            sourceType: "youtube",
            videoId: "M7lc1UVf-VE",
            url: "https://www.youtube.com/watch?v=M7lc1UVf-VE",
            channelName: "Creators Lab",
            thumbnailUrl: "",
            durationSeconds: 200,
            licenseStatus: "youtube",
            verificationTier: "data_api",
            embeddable: true,
            privacyStatus: "public",
            captionsAvailable: false,
            regionRestriction: null,
            ageRestricted: false,
            ytRating: null,
            checkedAt: "2026-12-01T00:00:00.000Z",
            tierNotice: null,
            description: "",
            chapters: [],
            transcript: "",
            notes: [],
            quiz: null,
            completed: false,
            lastTimestampSeconds: 0,
          },
        ],
      },
    ],
  };

  const stats = computeCourseStats(course);
  assert.equal(stats.totalLessons, 2);
  assert.equal(stats.completedLessons, 1);
  assert.equal(stats.progressPercent, 50);
  assert.equal(stats.complianceSummary, "1/2 CC-BY Verified");

  const credit = formatAttributionCredit(course.modules[0].lessons[0]);
  assert.match(credit, /Intro Video/);
  assert.match(credit, /Open Edu/);
  assert.match(credit, /Creative Commons Attribution/);
});

test("validateImportedCourseJson accepts valid structures and strips unsafe URLs", () => {
  const result = validateImportedCourseJson({
    courses: [
      {
        title: "Imported Physics",
        modules: [
          {
            title: "Week 1",
            lessons: [
              {
                title: "Bad Link Lesson",
                url: "javascript:alert(1)",
                sourceType: "youtube",
              },
            ],
          },
        ],
      },
    ],
  });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.courses[0].modules[0].lessons[0].url, "");
  }

  assert.equal(validateImportedCourseJson({ nope: true }).ok, false);
});
