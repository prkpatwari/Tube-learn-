/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Trophy, X } from "lucide-react";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { BottomNav } from "./components/courseit/BottomNav";
import { CommunityView } from "./components/courseit/CommunityView";
import { CourseGeneratorModal } from "./components/courseit/CourseGeneratorModal";
import { CoursesLibrary } from "./components/courseit/CoursesLibrary";
import { LessonPlayerView } from "./components/courseit/LessonPlayerView";
import { NotesVault } from "./components/courseit/NotesVault";
import { PomodoroModal } from "./components/courseit/PomodoroModal";
import { QuizModal } from "./components/courseit/QuizModal";
import { SettingsModal } from "./components/courseit/SettingsModal";
import { TodayDashboard } from "./components/courseit/TodayDashboard";
import { TopHeader } from "./components/courseit/TopHeader";
import { VoiceTutorDrawer } from "./components/courseit/VoiceTutorDrawer";
import { createSeedCourseItStore } from "./data/seedCourses";
import type {
  CourseItem,
  CourseItSettings,
  CourseItStore,
  FeynmanResult,
  FSRSGrade,
  NavTab,
} from "./types/courseit";
import {
  countDueFlashcards,
  makeUniqueId,
  scheduleFlashcard,
  todayDateKey,
  updateStreakOnActivity,
} from "./utils/courseitHelpers";
import {
  loadCourseItStore,
  resetCourseItStore,
  saveCourseItStore,
} from "./utils/courseitStorage";

function playChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch {
    // ignore Web Audio failures on locked devices
  }
}

function CourseItVoiceApp() {
  const [store, setStore] = useState<CourseItStore>(() =>
    loadCourseItStore(createSeedCourseItStore)
  );
  const [activeTab, setActiveTab] = useState<NavTab>("today");
  const [activeCourseId, setActiveCourseId] = useState<string>(
    () => store.courses[0]?.id || ""
  );
  const [activeLessonId, setActiveLessonId] = useState<string>(
    () => store.courses[0]?.lastLessonId || store.courses[0]?.lessons[0]?.id || ""
  );
  const [playerInitialTab, setPlayerInitialTab] = useState<"notes" | "study" | "practice">("notes");
  const [seekRequest, setSeekRequest] = useState<{ sec: number; nonce: number } | null>(null);
  const currentTimeRef = useRef<number>(0);

  // Overlays
  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorInitialPrompt, setTutorInitialPrompt] = useState<string | null>(null);
  const [quizOpen, setQuizOpen] = useState(false);
  const [newCourseOpen, setNewCourseOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pomodoroOpen, setPomodoroOpen] = useState(false);
  const [badgeEarned, setBadgeEarned] = useState<{ title: string; subtitle: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Pomodoro state
  const [pomodoroMode, setPomodoroMode] = useState<"focus" | "break">("focus");
  const [pomodoroRunning, setPomodoroRunning] = useState(false);
  const [pomodoroSecondsLeft, setPomodoroSecondsLeft] = useState(25 * 60);

  const notify = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Persist to localStorage
  useEffect(() => {
    saveCourseItStore(store);
  }, [store]);

  // Apply Dark Mode class to <html>
  useEffect(() => {
    document.documentElement.classList.toggle("dark", store.settings.darkMode);
  }, [store.settings.darkMode]);

  // Pomodoro tick
  useEffect(() => {
    if (!pomodoroRunning) return;
    const timer = window.setInterval(() => {
      setPomodoroSecondsLeft((prev) => {
        if (prev <= 1) {
          playChime();
          setPomodoroRunning(false);
          if (pomodoroMode === "focus") {
            const today = todayDateKey();
            setStore((s) => {
              const cur = s.activity[today] || {
                date: today,
                minutesStudied: 0,
                lessonsCompleted: 0,
                quizzesTaken: 0,
                quizCorrectTotal: 0,
                quizQuestionsTotal: 0,
              };
              return {
                ...s,
                streak: updateStreakOnActivity(s.streak, today),
                activity: {
                  ...s.activity,
                  [today]: { ...cur, minutesStudied: cur.minutesStudied + 25 },
                },
              };
            });
            notify("25m focus sprint complete! Logged to your daily goal.");
            setPomodoroMode("break");
            return 5 * 60;
          } else {
            notify("Break complete! Ready to focus again.");
            setPomodoroMode("focus");
            return 25 * 60;
          }
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [pomodoroRunning, pomodoroMode]);

  const activeCourse = useMemo(
    () => store.courses.find((c) => c.id === activeCourseId) || store.courses[0] || null,
    [store.courses, activeCourseId]
  );

  const activeLesson = useMemo(() => {
    if (!activeCourse) return null;
    return (
      activeCourse.lessons.find((l) => l.id === activeLessonId) ||
      activeCourse.lessons[0] ||
      null
    );
  }, [activeCourse, activeLessonId]);

  const dueFlashcardsCount = useMemo(
    () => countDueFlashcards(store.courses),
    [store.courses]
  );

  const updateSettings = (patch: Partial<CourseItSettings>) => {
    setStore((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  };

  const openLesson = (
    courseId: string,
    lessonId?: string,
    initialTab: "notes" | "study" | "practice" = "notes",
    seekSec?: number
  ) => {
    const course = store.courses.find((c) => c.id === courseId);
    if (!course) return;
    const targetLesson =
      course.lessons.find((l) => l.id === lessonId) ||
      course.lessons.find((l) => l.id === course.lastLessonId) ||
      course.lessons[0];
    if (!targetLesson) return;

    setActiveCourseId(course.id);
    setActiveLessonId(targetLesson.id);
    setPlayerInitialTab(initialTab);
    setActiveTab("player");
    setStore((prev) => ({
      ...prev,
      courses: prev.courses.map((c) =>
        c.id === course.id ? { ...c, lastLessonId: targetLesson.id } : c
      ),
    }));
    if (typeof seekSec === "number") {
      setSeekRequest({ sec: seekSec, nonce: Date.now() });
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleToggleComplete = (lessonId: string) => {
    if (!activeCourse) return;
    const today = todayDateKey();
    let becameCompleted = false;
    let finishedCourse = false;

    setStore((prev) => {
      const nextCourses = prev.courses.map((c) => {
        if (c.id !== activeCourse.id) return c;
        const nextLessons = c.lessons.map((l) => {
          if (l.id !== lessonId) return l;
          becameCompleted = !l.completed;
          return { ...l, completed: !l.completed };
        });
        finishedCourse =
          becameCompleted && nextLessons.length > 0 && nextLessons.every((l) => l.completed);
        return { ...c, lessons: nextLessons, updatedAt: today };
      });
      const curAct = prev.activity[today] || {
        date: today,
        minutesStudied: 0,
        lessonsCompleted: 0,
        quizzesTaken: 0,
        quizCorrectTotal: 0,
        quizQuestionsTotal: 0,
      };
      return {
        ...prev,
        courses: nextCourses,
        streak: becameCompleted ? updateStreakOnActivity(prev.streak, today) : prev.streak,
        activity: becameCompleted
          ? {
              ...prev.activity,
              [today]: {
                ...curAct,
                lessonsCompleted: curAct.lessonsCompleted + 1,
                minutesStudied: curAct.minutesStudied + 10,
              },
            }
          : prev.activity,
      };
    });

    window.setTimeout(() => {
      if (finishedCourse) {
        setBadgeEarned({
          title: "Course Mastered!",
          subtitle: `You finished every lesson in ${activeCourse.courseTitle}. Well learnt!`,
        });
      } else if (becameCompleted) {
        setBadgeEarned({
          title: "Well learnt!",
          subtitle: "You completed this lesson and kept your streak alive.",
        });
      }
    }, 80);
  };

  const handleAddNote = (timestampSec: number, text: string) => {
    if (!activeCourse || !activeLesson) return;
    setStore((prev) => ({
      ...prev,
      notes: [
        {
          id: makeUniqueId("note"),
          courseId: activeCourse.id,
          lessonId: activeLesson.id,
          timestampSec: Math.max(0, Math.floor(timestampSec)),
          text,
          createdAt: new Date().toISOString(),
        },
        ...prev.notes,
      ],
    }));
    notify("Timestamped note saved.");
  };

  const handleUpdateNote = (noteId: string, text: string) => {
    setStore((prev) => ({
      ...prev,
      notes: prev.notes.map((n) =>
        n.id === noteId ? { ...n, text, updatedAt: new Date().toISOString() } : n
      ),
    }));
  };

  const handleDeleteNote = (noteId: string) => {
    setStore((prev) => ({
      ...prev,
      notes: prev.notes.filter((n) => n.id !== noteId),
    }));
  };

  const handleGradeFlashcard = (lessonId: string, cardId: string, grade: FSRSGrade) => {
    if (!activeCourse) return;
    const today = todayDateKey();
    setStore((prev) => ({
      ...prev,
      streak: updateStreakOnActivity(prev.streak, today),
      courses: prev.courses.map((c) => {
        if (c.id !== activeCourse.id) return c;
        return {
          ...c,
          lessons: c.lessons.map((l) => {
            if (l.id !== lessonId) return l;
            return {
              ...l,
              flashcards: l.flashcards.map((f) =>
                f.id === cardId ? scheduleFlashcard(f, grade) : f
              ),
            };
          }),
        };
      }),
    }));
  };

  const handleSaveFeynmanResult = (lessonId: string, result: FeynmanResult) => {
    if (!activeCourse) return;
    setStore((prev) => ({
      ...prev,
      courses: prev.courses.map((c) => {
        if (c.id !== activeCourse.id) return c;
        return {
          ...c,
          lessons: c.lessons.map((l) =>
            l.id === lessonId
              ? { ...l, feynmanHistory: [result, ...(l.feynmanHistory || [])].slice(0, 5) }
              : l
          ),
        };
      }),
    }));
  };

  const handleFinishQuiz = (correct: number, total: number, percent: number) => {
    if (!activeCourse || !activeLesson) return;
    const today = todayDateKey();
    setStore((prev) => {
      const curAct = prev.activity[today] || {
        date: today,
        minutesStudied: 0,
        lessonsCompleted: 0,
        quizzesTaken: 0,
        quizCorrectTotal: 0,
        quizQuestionsTotal: 0,
      };
      return {
        ...prev,
        streak: updateStreakOnActivity(prev.streak, today),
        activity: {
          ...prev.activity,
          [today]: {
            ...curAct,
            quizzesTaken: curAct.quizzesTaken + 1,
            quizCorrectTotal: curAct.quizCorrectTotal + correct,
            quizQuestionsTotal: curAct.quizQuestionsTotal + total,
            minutesStudied: curAct.minutesStudied + 5,
          },
        },
        courses: prev.courses.map((c) => {
          if (c.id !== activeCourse.id) return c;
          return {
            ...c,
            lessons: c.lessons.map((l) => {
              if (l.id !== activeLesson.id) return l;
              return {
                ...l,
                lastQuizScore: percent,
                bestQuizScore: Math.max(l.bestQuizScore ?? 0, percent),
              };
            }),
          };
        }),
      };
    });
  };

  const handleExportJson = (payload: unknown, filename: string) => {
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify(`Exported ${filename}`);
  };

  const handleImportJson = (raw: string) => {
    try {
      const parsed = JSON.parse(raw) as Partial<CourseItem> & Partial<CourseItStore>;
      if (Array.isArray(parsed.courses) && parsed.courses.length > 0) {
        setStore((prev) => ({
          ...prev,
          courses: [...parsed.courses!, ...prev.courses],
          notes: Array.isArray(parsed.notes) ? [...parsed.notes, ...prev.notes] : prev.notes,
        }));
        notify(`Imported ${parsed.courses.length} course(s).`);
      } else if (parsed.courseTitle && Array.isArray(parsed.lessons)) {
        const cloned: CourseItem = {
          ...(parsed as CourseItem),
          id: makeUniqueId("imp"),
        };
        setStore((prev) => ({ ...prev, courses: [cloned, ...prev.courses] }));
        notify(`Imported "${cloned.courseTitle}".`);
      } else {
        notify("Invalid Tube Learn JSON format.");
      }
    } catch {
      notify("Could not parse JSON file.");
    }
  };

  const handleCloneRoadmap = (template: CourseItem) => {
    const cloneId = makeUniqueId("course");
    const cloned: CourseItem = {
      ...template,
      id: cloneId,
      createdAt: todayDateKey(),
      updatedAt: todayDateKey(),
      lastLessonId: `${cloneId}-l1`,
      lessons: template.lessons.map((l, idx) => ({
        ...l,
        id: `${cloneId}-l${idx + 1}`,
        completed: false,
      })),
    };
    setStore((prev) => ({ ...prev, courses: [cloned, ...prev.courses] }));
    openLesson(cloned.id, cloned.lessons[0]?.id);
    notify(`Added "${cloned.courseTitle}" to My Courses.`);
  };

  return (
    <div className="min-h-screen bg-[#F7F6F0] dark:bg-[#141612] text-[#1E2019] dark:text-[#F2F2EC] transition-colors">
      <OfflineIndicator />

      <TopHeader
        learnerName={store.settings.learnerName}
        dueFlashcardsCount={dueFlashcardsCount}
        darkMode={store.settings.darkMode}
        pomodoroRunning={pomodoroRunning}
        pomodoroSecondsLeft={pomodoroSecondsLeft}
        pomodoroMode={pomodoroMode}
        onGoHome={() => setActiveTab("today")}
        onOpenTutor={() => {
          setTutorInitialPrompt(null);
          setTutorOpen(true);
        }}
        onOpenPomodoro={() => setPomodoroOpen(true)}
        onToggleDarkMode={() => updateSettings({ darkMode: !store.settings.darkMode })}
        onOpenNotifications={() => {
          if (activeCourse && activeLesson) {
            openLesson(activeCourse.id, activeLesson.id, "practice");
          } else {
            notify(`${dueFlashcardsCount} flashcards due today.`);
          }
        }}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="min-h-[calc(100vh-132px)]">
        {activeTab === "today" && (
          <TodayDashboard
            learnerName={store.settings.learnerName}
            courses={store.courses}
            streak={store.streak}
            activity={store.activity}
            dailyPacingMinutes={store.settings.dailyPacingMinutes}
            dueFlashcardsCount={dueFlashcardsCount}
            pomodoroRunning={pomodoroRunning}
            pomodoroSecondsLeft={pomodoroSecondsLeft}
            onResumeLesson={(cid, lid, tab) => openLesson(cid, lid, tab || "notes")}
            onOpenNewCourse={() => setNewCourseOpen(true)}
            onOpenPomodoro={() => setPomodoroOpen(true)}
            onOpenTutor={() => {
              setTutorInitialPrompt(null);
              setTutorOpen(true);
            }}
          />
        )}

        {activeTab === "courses" && (
          <CoursesLibrary
            courses={store.courses}
            onOpenCourse={(cid, lid) => openLesson(cid, lid, "notes")}
            onNewCourse={() => setNewCourseOpen(true)}
            onExportCourse={(course) =>
              handleExportJson(course, `${course.id}.tube-learn.json`)
            }
            onDeleteCourse={(courseId) => {
              setStore((prev) => ({
                ...prev,
                courses: prev.courses.filter((c) => c.id !== courseId),
                notes: prev.notes.filter((n) => n.courseId !== courseId),
              }));
              notify("Course deleted.");
            }}
            onImportJson={handleImportJson}
          />
        )}

        {activeTab === "community" && (
          <CommunityView
            onCloneRoadmap={handleCloneRoadmap}
            onExportAll={() => handleExportJson(store, "tube-learn-backup.json")}
            onImportJson={handleImportJson}
          />
        )}

        {activeTab === "notes" && (
          <NotesVault
            courses={store.courses}
            notes={store.notes}
            onJumpToTimestamp={(cid, lid, ts) => openLesson(cid, lid, "notes", ts)}
            onNotify={notify}
          />
        )}

        {activeTab === "player" && activeCourse && activeLesson && (
          <LessonPlayerView
            course={activeCourse}
            lesson={activeLesson}
            notes={store.notes}
            autoplay={store.settings.autoplay}
            showCaptions={store.settings.showCaptions}
            defaultLanguage={store.settings.defaultLanguage}
            ttsVoiceName={store.settings.ttsVoiceName}
            ttsRate={store.settings.ttsRate}
            dubEnabled={store.settings.dubEnabled}
            dubLanguage={store.settings.dubLanguage}
            dubVoice={store.settings.dubVoice}
            dubBilingualCaptions={store.settings.dubBilingualCaptions}
            initialStudyTab={playerInitialTab}
            seekRequest={seekRequest}
            onBack={() => setActiveTab("courses")}
            onSelectLesson={(lid) => openLesson(activeCourse.id, lid, playerInitialTab)}
            onToggleComplete={handleToggleComplete}
            onToggleAutoplay={() => updateSettings({ autoplay: !store.settings.autoplay })}
            onToggleCaptions={() =>
              updateSettings({ showCaptions: !store.settings.showCaptions })
            }
            onToggleDub={() => {
              const next = !store.settings.dubEnabled;
              updateSettings({ dubEnabled: next });
              notify(
                next
                  ? "Original audio muted — AI Voice-Over enabled."
                  : "AI Voice-Over off — original audio restored."
              );
            }}
            onChangeDubLanguage={(dubLanguage) => updateSettings({ dubLanguage })}
            onChangeDubVoice={(dubVoice) => updateSettings({ dubVoice })}
            onToggleDubBilingual={() =>
              updateSettings({ dubBilingualCaptions: !store.settings.dubBilingualCaptions })
            }
            onSaveTranscript={(lessonId, transcript) => {
              setStore((prev) => ({
                ...prev,
                courses: prev.courses.map((c) => {
                  if (c.id !== activeCourse.id) return c;
                  return {
                    ...c,
                    updatedAt: todayDateKey(),
                    lessons: c.lessons.map((l) =>
                      l.id === lessonId ? { ...l, transcript } : l
                    ),
                  };
                }),
              }));
              notify("Chapter transcript saved for synced dubbing.");
            }}
            onAddNote={handleAddNote}
            onUpdateNote={handleUpdateNote}
            onDeleteNote={handleDeleteNote}
            onOpenQuiz={() => setQuizOpen(true)}
            onAskTutor={(prompt) => {
              setTutorInitialPrompt(prompt);
              setTutorOpen(true);
            }}
            onGradeFlashcard={handleGradeFlashcard}
            onSaveFeynmanResult={handleSaveFeynmanResult}
            onTimeChange={(sec) => {
              currentTimeRef.current = sec;
            }}
            onNotify={notify}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={(tab) => setActiveTab(tab)}
        onNewCourse={() => setNewCourseOpen(true)}
      />

      <VoiceTutorDrawer
        open={tutorOpen}
        activeCourse={activeCourse}
        activeLesson={activeLesson}
        currentTimeSec={currentTimeRef.current}
        defaultLanguage={store.settings.defaultLanguage}
        ttsVoiceName={store.settings.ttsVoiceName}
        ttsRate={store.settings.ttsRate}
        initialPrompt={tutorInitialPrompt}
        onClose={() => {
          setTutorOpen(false);
          setTutorInitialPrompt(null);
        }}
        onTakeNote={(text) => handleAddNote(currentTimeRef.current, text)}
        onSeekTo={(sec) => {
          if (activeCourse && activeLesson) {
            openLesson(activeCourse.id, activeLesson.id, "notes", sec);
          }
        }}
        onNextLesson={() => {
          if (!activeCourse || !activeLesson) return;
          const idx = activeCourse.lessons.findIndex((l) => l.id === activeLesson.id);
          const next = activeCourse.lessons[idx + 1];
          if (next) openLesson(activeCourse.id, next.id);
        }}
        onMarkComplete={() => {
          if (activeLesson && !activeLesson.completed) {
            handleToggleComplete(activeLesson.id);
          }
        }}
        onOpenQuiz={() => {
          setTutorOpen(false);
          setQuizOpen(true);
        }}
        onChangeTtsRate={(rate) => updateSettings({ ttsRate: rate })}
        onNotify={notify}
      />

      {activeLesson && (
        <QuizModal
          open={quizOpen}
          lesson={activeLesson}
          onClose={() => setQuizOpen(false)}
          onRewindTo={(ts) => {
            if (activeCourse) {
              openLesson(activeCourse.id, activeLesson.id, "notes", ts);
            }
          }}
          onFinishQuiz={handleFinishQuiz}
        />
      )}

      <CourseGeneratorModal
        open={newCourseOpen}
        youtubeApiKey={store.settings.youtubeApiKey}
        onClose={() => setNewCourseOpen(false)}
        onCourseCreated={(course) => {
          setStore((prev) => ({ ...prev, courses: [course, ...prev.courses] }));
          openLesson(course.id, course.lessons[0]?.id, "study");
          notify(`Created "${course.courseTitle}"!`);
        }}
      />

      <PomodoroModal
        open={pomodoroOpen}
        mode={pomodoroMode}
        running={pomodoroRunning}
        secondsLeft={pomodoroSecondsLeft}
        onClose={() => setPomodoroOpen(false)}
        onToggleRun={() => setPomodoroRunning((r) => !r)}
        onReset={() => {
          setPomodoroRunning(false);
          setPomodoroSecondsLeft(pomodoroMode === "focus" ? 25 * 60 : 5 * 60);
        }}
        onSwitchMode={(m) => {
          setPomodoroRunning(false);
          setPomodoroMode(m);
          setPomodoroSecondsLeft(m === "focus" ? 25 * 60 : 5 * 60);
        }}
      />

      <SettingsModal
        open={settingsOpen}
        settings={store.settings}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={updateSettings}
        onExportAll={() => handleExportJson(store, "tube-learn-backup.json")}
        onImportJson={handleImportJson}
        onResetDemo={() => {
          resetCourseItStore();
          const fresh = createSeedCourseItStore();
          setStore(fresh);
          setActiveCourseId(fresh.courses[0].id);
          setActiveLessonId(fresh.courses[0].lessons[0].id);
          setActiveTab("today");
          notify("Demo courses restored.");
        }}
      />

      {/* Badge Earned Celebration Modal */}
      {badgeEarned && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Badge Earned"
            className="max-w-sm w-full bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] rounded-3xl p-6 text-center shadow-2xl space-y-4 relative"
          >
            <button
              type="button"
              onClick={() => setBadgeEarned(null)}
              aria-label="Close badge modal"
              className="absolute top-3 right-3 w-9 h-9 rounded-full hover:bg-[#EEF0E5] dark:hover:bg-[#252A20] flex items-center justify-center text-[#626656]"
            >
              <X className="w-4 h-4" />
            </button>
            <p className="text-xs font-bold uppercase tracking-wider text-[#4E5E2A] dark:text-[#8FA553]">
              Badge Earned
            </p>
            <div className="w-20 h-20 rounded-full bg-[#4E5E2A] dark:bg-[#8FA553] text-white dark:text-[#141612] flex items-center justify-center mx-auto shadow-lg ring-8 ring-[#E8EDD9] dark:ring-[#252A20]">
              <Trophy className="w-10 h-10" />
            </div>
            <div>
              <h2 className="text-2xl font-extrabold text-[#1E2019] dark:text-[#F2F2EC]">
                Congratulations!
              </h2>
              <p className="text-sm font-semibold text-[#4E5E2A] dark:text-[#8FA553] mt-1">
                {badgeEarned.title}
              </p>
              <p className="text-xs text-[#626656] dark:text-[#A5AA98] mt-1.5 leading-relaxed">
                {badgeEarned.subtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBadgeEarned(null)}
              className="min-h-[44px] px-8 rounded-full bg-[#4E5E2A] hover:bg-[#3F4C22] dark:bg-[#8FA553] text-white dark:text-[#141612] text-sm font-bold"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-[#1E2019] dark:bg-[#F2F2EC] text-white dark:text-[#141612] text-xs font-semibold shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CourseItVoiceApp />
    </ErrorBoundary>
  );
}
