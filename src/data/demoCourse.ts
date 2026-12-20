import type { Course } from "../types";

export const DEMO_COURSE_COVER =
  "/src/assets/images/course_demo_cover_1797750579332.jpg";

export const ORIENTATION_STAGE_ART =
  "/src/assets/images/orientation_stage_art_1797750580244.jpg";

export function createInitialDemoCourses(): Course[] {
  const now = new Date().toISOString();
  return [
    {
      id: "course-demo-orientation",
      title: "Getting Started — Demo Course",
      description:
        "A guided orientation course demonstrating pre-flight license checks, grounded transcripts, timestamped notes, quizzes, and the live bilingual AI Voice Tutor.",
      coverImage: DEMO_COURSE_COVER,
      createdAt: now,
      updatedAt: now,
      modules: [
        {
          id: "mod-demo-1",
          title: "Module 1 · Studio Orientation",
          lessons: [
            {
              id: "les-demo-welcome",
              title: "How OpenLearn Verification & Voice Tutoring Work",
              sourceType: "orientation",
              videoId: null,
              url: "",
              channelName: "OpenLearn Voice Academy",
              thumbnailUrl: ORIENTATION_STAGE_ART,
              durationSeconds: 180,
              licenseStatus: "orientation",
              verificationTier: "local",
              embeddable: true,
              privacyStatus: "public",
              captionsAvailable: true,
              regionRestriction: null,
              ageRestricted: false,
              ytRating: null,
              checkedAt: now,
              tierNotice: null,
              description: [
                "00:00 Welcome to OpenLearn Voice Academy",
                "00:45 Tier A vs Tier B YouTube License Verification",
                "01:30 Preventing Error 153 / 101 / 150 Playback Freezes",
                "02:15 Grounded Transcripts & Hands-Free Voice Controls",
              ].join("\n"),
              chapters: [
                {
                  id: "ch-demo-0",
                  title: "Welcome to OpenLearn Voice Academy",
                  seconds: 0,
                  label: "00:00",
                },
                {
                  id: "ch-demo-45",
                  title: "Tier A vs Tier B YouTube License Verification",
                  seconds: 45,
                  label: "00:45",
                },
                {
                  id: "ch-demo-90",
                  title: "Preventing Error 153 / 101 / 150 Playback Freezes",
                  seconds: 90,
                  label: "01:30",
                },
                {
                  id: "ch-demo-135",
                  title: "Grounded Transcripts & Hands-Free Voice Controls",
                  seconds: 135,
                  label: "02:15",
                },
              ],
              transcript: [
                "[00:00] Welcome to OpenLearn Voice Academy. This local orientation module lets you test notes, quizzes, and the live AI Voice Tutor before adding any external YouTube video.",
                "[00:45] Every YouTube link passes through our Pre-Flight Access and License Verifier before entering your course. Tier A uses an optional YouTube Data API v3 key from Settings to inspect creativeCommon vs Standard license, embeddable status, privacy, captions, region restrictions, and age ratings. Tier B uses zero-key oEmbed to confirm public metadata and explicitly labels the license as unverified stream-only.",
                "[01:30] The official YouTube IFrame Player API loads with strict-origin-when-cross-origin referrer policy and optional youtube-nocookie.com host mode. If a creator disables embedding or restricts domains (Error 101, 150, or 153), the diagnostic card offers one-click Watch Directly on YouTube and Skip to Next Lesson controls so your course never freezes.",
                "[02:15] Paste or upload a .srt, .vtt, or .txt transcript for any lesson so the AI Voice Tutor and Quick Quiz stay strictly grounded. If no context is loaded, the tutor refuses to hallucinate video details and asks you to add context or switch to general Q&A. You can study in English (EN), natural Telugu (TE), or Bilingual mode.",
              ].join("\n\n"),
              notes: [
                {
                  id: "note-demo-1",
                  seconds: 45,
                  label: "00:45",
                  text: "Remember: without a YouTube Data API v3 key, oEmbed checks stay labeled as 'License Unverified — Stream Only'.",
                  createdAt: now,
                },
              ],
              quiz: null,
              completed: false,
              lastTimestampSeconds: 0,
              orientationBody: [
                "Paste any public YouTube URL into “+ Add URL / Verify Access” to run a live pre-flight check before it joins your course.",
                "All playback uses only the official YouTube IFrame Player API — no video downloaders, extractors, or restriction bypasses.",
                "Switch the Live AI Voice Tutor between English (EN), conversational Telugu (TE), and Bilingual mode, or ask it to pause, seek, save a note, or quiz you.",
              ],
            },
            {
              id: "les-demo-sample-slot",
              title: "Your First Verified YouTube Lesson (Add URL Here)",
              sourceType: "sample-slot",
              videoId: null,
              url: "",
              channelName: "Ready for Verification",
              thumbnailUrl: "",
              durationSeconds: 0,
              licenseStatus: "unverified",
              verificationTier: "local",
              embeddable: true,
              privacyStatus: "public",
              captionsAvailable: null,
              regionRestriction: null,
              ageRestricted: false,
              ytRating: null,
              checkedAt: now,
              tierNotice:
                "No external video ID is hardcoded here so you never hit stale or Error 153 embeds.",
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
    },
  ];
}
