export type StudyLanguage = "en" | "te" | "hi";
export type CourseOutputLanguage = "en" | "te" | "hi" | "bilingual";
export type CourseLevel = "Beginner" | "Intermediate" | "Advanced";
export type DailyPacingMinutes = 30 | 60 | 90 | 120;
export type NavTab = "today" | "courses" | "community" | "notes" | "player";
export type FSRSGrade = "again" | "hard" | "good" | "easy";
export type TutorState = "idle" | "listening" | "thinking" | "speaking";

export interface StudyNotesBlock {
  summary: string;
  takeaways: string[];
  glossary: { term: string; definition: string }[];
  actionable: string;
}

export interface QuizQuestionItem {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  timestampSec: number;
}

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  nextReviewDate: string; // ISO date string YYYY-MM-DD or timestamp
  lastGrade?: FSRSGrade;
}

export interface CaptionCue {
  startSec: number;
  endSec: number;
  text: string;
}

export interface PinnedNote {
  id: string;
  courseId: string;
  lessonId: string;
  timestampSec: number;
  text: string;
  createdAt: string;
  updatedAt?: string;
}

export interface FeynmanResult {
  score: number;
  accuracy: string;
  clarity: string;
  missingConcepts: string[];
  tips: string[];
  evaluatedAt: string;
}

export interface CourseLesson {
  id: string;
  dayNumber: number;
  order: number;
  title: string;
  summary: string;
  startSec: number;
  endSec: number;
  durationLabel: string;
  thumbnailUrl?: string;
  keyTakeaways: string[];
  studyNotes: {
    en: StudyNotesBlock;
    te: StudyNotesBlock;
    hi: StudyNotesBlock;
  };
  glossary: { term: string; definition: string }[];
  captions: CaptionCue[];
  transcript?: string;
  quizQuestions: QuizQuestionItem[];
  flashcards: FlashcardItem[];
  feynmanPrompt: string;
  optionalReview?: boolean;
  weakModuleFlag?: boolean;
  completed: boolean;
  bestQuizScore?: number;
  lastQuizScore?: number;
  feynmanHistory?: FeynmanResult[];
}

export interface CourseItem {
  id: string;
  courseTitle: string;
  creatorName: string;
  subscriberLabel: string;
  videoId: string; // empty string if local/fallback demo without embed
  youtubeUrl?: string;
  thumbnailUrl: string;
  totalDurationSec: number;
  pacingMinutes: DailyPacingMinutes;
  level: CourseLevel;
  sourceLabel: "Transcript-backed" | "AI-estimated" | "Curated course" | "Playlist";
  createdAt: string;
  updatedAt: string;
  lastLessonId?: string;
  lessons: CourseLesson[];
}

export interface DailyActivity {
  date: string; // YYYY-MM-DD
  minutesStudied: number;
  lessonsCompleted: number;
  quizzesTaken: number;
  quizCorrectTotal: number;
  quizQuestionsTotal: number;
}

export interface StreakState {
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null;
}

export type DubLanguageCode = "en" | "te" | "hi" | "ta" | "kn" | "ml" | "es" | "fr";
export type DubVoiceName = "Kore" | "Puck" | "Zephyr" | "Charon" | "Fenrir";
export type DubVoiceCharacter = "auto" | DubVoiceName;

export interface TranslatedCaptionCue {
  startSec: number;
  endSec: number;
  text: string;
  originalText: string;
}

export interface CourseItSettings {
  youtubeApiKey: string;
  defaultLanguage: StudyLanguage;
  ttsVoiceName: string;
  ttsRate: number;
  darkMode: boolean;
  autoplay: boolean;
  dailyPacingMinutes: DailyPacingMinutes;
  showCaptions: boolean;
  learnerName: string;
  dubEnabled: boolean;
  dubLanguage: DubLanguageCode;
  dubVoice: DubVoiceCharacter;
  dubBilingualCaptions: boolean;
}

export interface TutorMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: string;
  actionNote?: string;
}

export interface CommunityRoadmap {
  id: string;
  title: string;
  category: string;
  level: CourseLevel;
  estimatedDays: number;
  summary: string;
  learnerCount: string;
  course: CourseItem;
}

export interface CourseItStore {
  courses: CourseItem[];
  notes: PinnedNote[];
  activity: Record<string, DailyActivity>;
  streak: StreakState;
  settings: CourseItSettings;
}
