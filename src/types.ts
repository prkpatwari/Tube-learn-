export type LicenseStatus =
  | "creativeCommon"
  | "youtube"
  | "unverified"
  | "orientation";

export type VerificationTier = "data_api" | "oembed" | "local";

export type LanguageMode = "EN" | "TE" | "Bilingual";

export type YouTubeHostMode = "www.youtube.com" | "www.youtube-nocookie.com";

export type ThemeMode = "light" | "dark";

export interface RegionRestriction {
  allowed?: string[];
  blocked?: string[];
}

export interface VerificationResult {
  videoId: string;
  url: string;
  tier: VerificationTier;
  title: string;
  channelName: string;
  description: string;
  thumbnailUrl: string;
  durationSeconds: number;
  licenseStatus: LicenseStatus;
  embeddable: boolean;
  privacyStatus: string;
  captionsAvailable: boolean | null;
  regionRestriction: RegionRestriction | null;
  ageRestricted: boolean;
  ytRating: string | null;
  checkedAt: string;
  tierNotice: string | null;
}

export interface ChapterItem {
  id: string;
  title: string;
  seconds: number;
  label: string;
}

export interface TimestampNote {
  id: string;
  seconds: number;
  label: string;
  text: string;
  createdAt: string;
  updatedAt?: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  sourceQuote: string;
}

export interface QuizAttempt {
  questions: QuizQuestion[];
  answers: Record<string, number>;
  score: number;
  total: number;
  completedAt: string | null;
}

export interface Lesson {
  id: string;
  title: string;
  sourceType: "youtube" | "orientation" | "sample-slot";
  videoId: string | null;
  url: string;
  channelName: string;
  thumbnailUrl: string;
  durationSeconds: number;
  licenseStatus: LicenseStatus;
  verificationTier: VerificationTier;
  embeddable: boolean;
  privacyStatus: string;
  captionsAvailable: boolean | null;
  regionRestriction: RegionRestriction | null;
  ageRestricted: boolean;
  ytRating: string | null;
  checkedAt: string;
  tierNotice: string | null;
  description: string;
  chapters: ChapterItem[];
  transcript: string;
  notes: TimestampNote[];
  quiz: QuizAttempt | null;
  completed: boolean;
  lastTimestampSeconds: number;
  orientationBody?: string[];
}

export interface CourseModule {
  id: string;
  title: string;
  lessons: Lesson[];
}

export interface Course {
  id: string;
  title: string;
  description: string;
  coverImage?: string;
  createdAt: string;
  updatedAt: string;
  modules: CourseModule[];
}

export interface AppSettings {
  youtubeApiKey: string;
  strictCcByOnly: boolean;
  youtubeHostMode: YouTubeHostMode;
  languageMode: LanguageMode;
  themeMode: ThemeMode;
  autoPlayNext: boolean;
  strictGrounding: boolean;
}

export interface TutorToolAction {
  name: "controlPlayer" | "seekTo" | "navigateLesson" | "saveNote" | string;
  args: Record<string, unknown>;
}

export interface TutorMessage {
  id: string;
  role: "user" | "assistant" | "system";
  text: string;
  createdAt: string;
  actionSummary?: string[];
  isError?: boolean;
}

export type AppView = "shelf" | "classroom" | "settings";

export type ClassroomTab = "overview" | "transcript" | "notes" | "quiz";

export interface ToastItem {
  id: string;
  message: string;
  tone: "info" | "success" | "warning" | "error";
}

export type BadgeId =
  | "first-lesson"
  | "note-taker"
  | "verified-curator"
  | "transcript-grounded"
  | "quiz-scholar"
  | "course-finisher";

export interface BadgeDefinition {
  id: BadgeId;
  title: string;
  criteria: string;
  encouragement: string;
  accentHex: string;
}

export interface EarnedBadgeRecord {
  id: BadgeId;
  earnedAt: string;
}

export interface BadgeStatus extends BadgeDefinition {
  earned: boolean;
  earnedAt: string | null;
  progressLabel: string;
}

