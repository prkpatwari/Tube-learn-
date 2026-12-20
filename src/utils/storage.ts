import type { AppSettings, Course, EarnedBadgeRecord } from "../types";

const COURSES_KEY = "openlearn_courses_v1";
const SETTINGS_KEY = "openlearn_settings_v1";
const BADGES_KEY = "openlearn_badges_v1";
const IDB_NAME = "openlearn_voice_academy_db";
const IDB_STORE = "transcripts";
const LOCALSTORAGE_SOFT_LIMIT = 450_000; // chars before offloading transcripts to IndexedDB

export const DEFAULT_SETTINGS: AppSettings = {
  youtubeApiKey: "",
  strictCcByOnly: false,
  youtubeHostMode: "www.youtube.com",
  languageMode: "EN",
  themeMode: "light",
  autoPlayNext: true,
  strictGrounding: true,
};

function openTranscriptDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("IndexedDB open failed"));
  });
}

async function idbSet(key: string, value: string): Promise<void> {
  const db = await openTranscriptDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(value, key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

async function idbGet(key: string): Promise<string | null> {
  const db = await openTranscriptDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readonly");
    const req = tx.objectStore(IDB_STORE).get(key);
    req.onsuccess = () => {
      db.close();
      resolve(typeof req.result === "string" ? req.result : null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      languageMode:
        parsed.languageMode === "TE" || parsed.languageMode === "Bilingual"
          ? parsed.languageMode
          : "EN",
      youtubeHostMode:
        parsed.youtubeHostMode === "www.youtube-nocookie.com"
          ? "www.youtube-nocookie.com"
          : "www.youtube.com",
      themeMode: parsed.themeMode === "dark" ? "dark" : "light",
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota failure on settings
  }
}

const IDB_MARKER_PREFIX = "__IDB_TRANSCRIPT__:";

export async function loadCourses(fallbackCourses: Course[]): Promise<{
  courses: Course[];
  storageEngine: "localStorage" | "IndexedDB";
}> {
  try {
    const raw = localStorage.getItem(COURSES_KEY);
    if (!raw) {
      return { courses: fallbackCourses, storageEngine: "localStorage" };
    }
    const parsed = JSON.parse(raw) as Course[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return { courses: fallbackCourses, storageEngine: "localStorage" };
    }

    let usedIdb = false;
    for (const course of parsed) {
      for (const mod of course.modules) {
        for (const lesson of mod.lessons) {
          if (
            typeof lesson.transcript === "string" &&
            lesson.transcript.startsWith(IDB_MARKER_PREFIX)
          ) {
            usedIdb = true;
            const key = lesson.transcript.slice(IDB_MARKER_PREFIX.length);
            try {
              const full = await idbGet(key);
              lesson.transcript = full || "";
            } catch {
              lesson.transcript = "";
            }
          }
        }
      }
    }

    return {
      courses: parsed,
      storageEngine: usedIdb ? "IndexedDB" : "localStorage",
    };
  } catch {
    return { courses: fallbackCourses, storageEngine: "localStorage" };
  }
}

export async function saveCourses(
  courses: Course[]
): Promise<"localStorage" | "IndexedDB"> {
  const fullJson = JSON.stringify(courses);
  if (fullJson.length < LOCALSTORAGE_SOFT_LIMIT) {
    try {
      localStorage.setItem(COURSES_KEY, fullJson);
      return "localStorage";
    } catch {
      // Fall through to IndexedDB transcript offloading
    }
  }

  // Offload transcripts into IndexedDB and keep lightweight pointers in localStorage
  const slimCourses: Course[] = JSON.parse(fullJson);
  for (const course of slimCourses) {
    for (const mod of course.modules) {
      for (const lesson of mod.lessons) {
        if (lesson.transcript && lesson.transcript.length > 500) {
          const key = `${course.id}__${lesson.id}`;
          try {
            await idbSet(key, lesson.transcript);
            lesson.transcript = `${IDB_MARKER_PREFIX}${key}`;
          } catch {
            // keep truncated fallback if IndexedDB unavailable
            lesson.transcript = lesson.transcript.slice(0, 8000);
          }
        }
      }
    }
  }

  try {
    localStorage.setItem(COURSES_KEY, JSON.stringify(slimCourses));
    return "IndexedDB";
  } catch {
    return "localStorage";
  }
}

export function loadEarnedBadges(): EarnedBadgeRecord[] {
  try {
    const raw = localStorage.getItem(BADGES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (rec): rec is EarnedBadgeRecord =>
        Boolean(
          rec &&
            typeof rec === "object" &&
            typeof rec.id === "string" &&
            typeof rec.earnedAt === "string"
        )
    );
  } catch {
    return [];
  }
}

export function saveEarnedBadges(records: EarnedBadgeRecord[]): void {
  try {
    localStorage.setItem(BADGES_KEY, JSON.stringify(records));
  } catch {
    // ignore storage quota errors on small badge list
  }
}

