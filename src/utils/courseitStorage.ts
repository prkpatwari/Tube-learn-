import type { CourseItSettings, CourseItStore } from "../types/courseit";

const STORAGE_KEY = "courseit_voice_store_v1";

export const DEFAULT_COURSEIT_SETTINGS: CourseItSettings = {
  youtubeApiKey: "",
  defaultLanguage: "en",
  ttsVoiceName: "",
  ttsRate: 1.0,
  darkMode: false,
  autoplay: true,
  dailyPacingMinutes: 60,
  showCaptions: true,
  learnerName: "Learner",
  dubEnabled: false,
  dubLanguage: "te",
  dubVoice: "auto",
  dubBilingualCaptions: true,
};

export function loadCourseItStore(seedFactory: () => CourseItStore): CourseItStore {
  if (typeof window === "undefined") return seedFactory();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedFactory();
    const parsed = JSON.parse(raw) as Partial<CourseItStore>;
    if (!parsed || !Array.isArray(parsed.courses) || parsed.courses.length === 0) {
      return seedFactory();
    }
    return {
      courses: parsed.courses,
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      activity: parsed.activity && typeof parsed.activity === "object" ? parsed.activity : {},
      streak: parsed.streak || {
        currentStreak: 0,
        longestStreak: 0,
        lastActiveDate: null,
      },
      settings: {
        ...DEFAULT_COURSEIT_SETTINGS,
        ...(parsed.settings || {}),
      },
    };
  } catch {
    return seedFactory();
  }
}

export function saveCourseItStore(store: CourseItStore): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // quota fallback ignored cleanly
  }
}

export function resetCourseItStore(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
