import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpenCheck,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Edit3,
  ExternalLink,
  Link2,
  ListVideo,
  Maximize2,
  PanelRightOpen,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type {
  AppSettings,
  ClassroomTab,
  Course,
  Lesson,
  TutorToolAction,
} from "../types";
import {
  buildStudyNotesSpeechText,
  formatDurationShort,
  formatModuleShortLabel,
  getChannelInitials,
  getLessonSummaryExcerpt,
} from "../utils/lessonHelpers";
import {
  computeCourseStats,
  formatTimestamp,
  isSafeYouTubeUrl,
  makeId,
} from "../utils/youtube";
import { ClassroomTabs } from "./ClassroomTabs";
import { CourseQueueCard } from "./CourseQueueCard";
import { LicenseBadge } from "./LicenseBadge";
import { QuickNotesPanel } from "./QuickNotesPanel";
import { ReadAloudButton } from "./ReadAloudButton";
import { SelectionReadBar } from "./SelectionReadBar";
import { TutorDrawer } from "./TutorDrawer";
import {
  YouTubePlayerStage,
  type PlayerStageHandle,
} from "./YouTubePlayerStage";

interface ClassroomViewProps {
  course: Course;
  activeLessonId: string;
  settings: AppSettings;
  onBackToShelf: () => void;
  onSelectLesson: (lessonId: string) => void;
  onUpdateCourse: (courseId: string, updater: (prev: Course) => Course) => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onOpenVerifyUrl: (courseId: string, moduleId?: string, replaceLessonId?: string | null) => void;
  onCopyText: (text: string, label: string) => void;
  onNotify: (message: string, tone?: "success" | "info" | "warning" | "error") => void;
}

const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 1.75, 2];

export function ClassroomView({
  course,
  activeLessonId,
  settings,
  onBackToShelf,
  onSelectLesson,
  onUpdateCourse,
  onUpdateSettings,
  onOpenVerifyUrl,
  onCopyText,
  onNotify,
}: ClassroomViewProps) {
  const playerRef = useRef<PlayerStageHandle>(null);
  const [activeTab, setActiveTab] = useState<ClassroomTab>("overview");
  const [tutorOpen, setTutorOpen] = useState(true);
  const [mobilePane, setMobilePane] = useState<"syllabus" | "video" | "tutor">("video");
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, [activeLessonId]);

  // Module / lesson inline forms
  const [newModuleTitle, setNewModuleTitle] = useState("");
  const [addingModule, setAddingModule] = useState(false);
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [editingLessonTitle, setEditingLessonTitle] = useState("");

  // Flatten syllabus for Prev / Next navigation
  const flatLessons = useMemo(() => {
    const list: Array<{ moduleId: string; moduleTitle: string; lesson: Lesson }> = [];
    for (const m of course.modules) {
      for (const l of m.lessons) {
        list.push({ moduleId: m.id, moduleTitle: m.title, lesson: l });
      }
    }
    return list;
  }, [course.modules]);

  const currentIdx = Math.max(
    0,
    flatLessons.findIndex((entry) => entry.lesson.id === activeLessonId)
  );
  const currentEntry = flatLessons[currentIdx];
  const stats = useMemo(() => computeCourseStats(course), [course]);

  if (!currentEntry) {
    return (
      <main className="max-w-4xl mx-auto px-6 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          {course.title} has no lessons yet
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Verify your first public YouTube URL to build Module 1.
        </p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={onBackToShelf}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700"
          >
            Back to Shelf
          </button>
          <button
            type="button"
            onClick={() => onOpenVerifyUrl(course.id, course.modules[0]?.id)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#0369A1] text-white"
          >
            <Link2 className="w-4 h-4" />
            Add URL / Verify Access
          </button>
        </div>
      </main>
    );
  }

  const activeLesson = currentEntry.lesson;
  const activeModule =
    course.modules.find((m) => m.id === currentEntry.moduleId) || course.modules[0];
  const activeModuleIdx = Math.max(
    0,
    course.modules.findIndex((m) => m.id === activeModule.id)
  );

  const hasPrev = currentIdx > 0;
  const hasNext = currentIdx < flatLessons.length - 1;
  const lessonShortDuration = formatDurationShort(activeLesson.durationSeconds);
  const lessonExcerpt = getLessonSummaryExcerpt(activeLesson);
  const safeWatchUrl = isSafeYouTubeUrl(activeLesson.url)
    ? activeLesson.url
    : activeLesson.videoId
      ? `https://www.youtube.com/watch?v=${activeLesson.videoId}`
      : "";
  const quizSubtitle = activeLesson.quiz
    ? `${activeLesson.quiz.total} questions · ${activeLesson.quiz.score}/${activeLesson.quiz.total}`
    : "Generate from context";
  const lessonsSubtitle =
    course.modules.length > 1
      ? `${formatModuleShortLabel(activeModule.title, activeModuleIdx)} and ${course.modules.length - 1} more`
      : `${stats.totalLessons} lesson${stats.totalLessons === 1 ? "" : "s"} in ${formatModuleShortLabel(activeModule.title, activeModuleIdx)}`;

  const updateLesson = (lessonId: string, updater: (prev: Lesson) => Lesson) => {
    onUpdateCourse(course.id, (prevCourse) => ({
      ...prevCourse,
      updatedAt: new Date().toISOString(),
      modules: prevCourse.modules.map((m) => ({
        ...m,
        lessons: m.lessons.map((l) => (l.id === lessonId ? updater(l) : l)),
      })),
    }));
  };

  const handleTimeUpdate = (sec: number, dur: number) => {
    setCurrentTime(sec);
    if (dur > 0) setDuration(dur);
    // Persist resume position roughly every 5 seconds
    if (Math.floor(sec) > 0 && Math.floor(sec) % 5 === 0) {
      updateLesson(activeLesson.id, (prev) => ({
        ...prev,
        lastTimestampSeconds: Math.floor(sec),
      }));
    }
  };

  const handleAddNote = (text: string, sec: number) => {
    const safeSec = Math.max(0, Math.floor(sec));
    const note = {
      id: makeId("note"),
      seconds: safeSec,
      label: formatTimestamp(safeSec),
      text: text.trim(),
      createdAt: new Date().toISOString(),
    };
    updateLesson(activeLesson.id, (prev) => ({
      ...prev,
      notes: [...prev.notes, note],
    }));
    onNotify(`Saved note at ${note.label}.`, "success");
  };

  const handleMoveLesson = (
    moduleId: string,
    lessonId: string,
    direction: -1 | 1
  ) => {
    onUpdateCourse(course.id, (prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      modules: prev.modules.map((m) => {
        if (m.id !== moduleId) return m;
        const idx = m.lessons.findIndex((l) => l.id === lessonId);
        const target = idx + direction;
        if (idx < 0 || target < 0 || target >= m.lessons.length) return m;
        const copy = [...m.lessons];
        const [item] = copy.splice(idx, 1);
        copy.splice(target, 0, item);
        return { ...m, lessons: copy };
      }),
    }));
  };

  const handleDeleteLesson = (moduleId: string, lessonId: string) => {
    onUpdateCourse(course.id, (prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      modules: prev.modules.map((m) =>
        m.id === moduleId
          ? { ...m, lessons: m.lessons.filter((l) => l.id !== lessonId) }
          : m
      ),
    }));
    if (lessonId === activeLesson.id) {
      const nextFallback = flatLessons.find((e) => e.lesson.id !== lessonId);
      if (nextFallback) onSelectLesson(nextFallback.lesson.id);
    }
    onNotify("Lesson removed from module.", "info");
  };

  const handleAddModule = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newModuleTitle.trim();
    if (!clean) return;
    onUpdateCourse(course.id, (prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      modules: [
        ...prev.modules,
        { id: makeId("mod"), title: clean, lessons: [] },
      ],
    }));
    setNewModuleTitle("");
    setAddingModule(false);
    onNotify(`Added module "${clean}".`, "success");
  };

  const handleGoPrev = () => {
    if (!hasPrev) return;
    onSelectLesson(flatLessons[currentIdx - 1].lesson.id);
  };

  const handleGoNext = () => {
    if (!hasNext) return;
    onSelectLesson(flatLessons[currentIdx + 1].lesson.id);
  };

  const handleExecuteToolAction = (action: TutorToolAction): string => {
    switch (action.name) {
      case "controlPlayer": {
        const verb = String(action.args.action || "");
        if (verb === "pause") {
          playerRef.current?.pause();
          return "Paused playback";
        }
        if (verb === "play" || verb === "resume") {
          playerRef.current?.play();
          return "Resumed playback";
        }
        if (verb === "skipForward") {
          playerRef.current?.skipBy(10);
          return "Skipped forward +10s";
        }
        if (verb === "skipBackward") {
          playerRef.current?.skipBy(-10);
          return "Skipped back -10s";
        }
        return "Player command ignored";
      }
      case "seekTo": {
        const sec = Math.max(0, Math.floor(Number(action.args.seconds || 0)));
        playerRef.current?.seekTo(sec);
        return `Jumped to ${formatTimestamp(sec)}`;
      }
      case "navigateLesson": {
        const dir = String(action.args.direction || "");
        if (dir === "next" && hasNext) {
          handleGoNext();
          return "Moved to next lesson";
        }
        if (dir === "previous" && hasPrev) {
          handleGoPrev();
          return "Moved to previous lesson";
        }
        return dir === "next"
          ? "Already at the final lesson"
          : "Already at the first lesson";
      }
      case "saveNote": {
        const text = String(action.args.text || "").trim();
        if (!text) return "Skipped empty note";
        const ts =
          typeof action.args.timestampSeconds === "number"
            ? Math.max(0, Math.floor(action.args.timestampSeconds))
            : Math.floor(playerRef.current?.getCurrentTime() || currentTime);
        handleAddNote(text, ts);
        return `Saved note at ${formatTimestamp(ts)}`;
      }
      default:
        return "Executed action";
    }
  };

  const displayDuration = duration > 0 ? duration : activeLesson.durationSeconds;

  return (
    <div className="flex flex-col h-[calc(100vh-97px)] sm:h-[calc(100vh-57px)]">
      {/* Mobile Pane Switcher */}
      <div className="lg:hidden flex items-center justify-around border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 py-1.5 shrink-0">
        {(
          [
            { id: "syllabus", label: "Lessons" },
            { id: "video", label: "Player & Notes" },
            { id: "tutor", label: "AI Voice Tutor" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMobilePane(tab.id)}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              mobilePane === tab.id
                ? "bg-slate-100 dark:bg-slate-800 text-[#0369A1] dark:text-sky-400"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 3-Pane Desktop Classroom Grid */}
      <div className="flex-1 flex overflow-hidden">
        {/* LEFT SIDEBAR: Course Modules & Lessons */}
        <aside
          aria-label="Course syllabus"
          className={`${
            mobilePane === "syllabus" ? "flex" : "hidden"
          } lg:flex flex-col w-full lg:w-80 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden`}
        >
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-2">
            <button
              type="button"
              onClick={onBackToShelf}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Course Shelf
            </button>
            <h1 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">
              {course.title}
            </h1>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>
                {stats.completedLessons}/{stats.totalLessons} completed
              </span>
              <span>{stats.progressPercent}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#0369A1] dark:bg-sky-500 transition-all duration-200"
                style={{ width: `${stats.progressPercent}%` }}
              />
            </div>

            {/* Auto-Play Next Toggle */}
            <div className="pt-2 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Auto-Play Next Lesson
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.autoPlayNext}
                aria-label="Toggle Auto-Play Next Lesson"
                onClick={() =>
                  onUpdateSettings({ autoPlayNext: !settings.autoPlayNext })
                }
                className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                  settings.autoPlayNext
                    ? "bg-[#0369A1] dark:bg-sky-500"
                    : "bg-slate-300 dark:bg-slate-700"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    settings.autoPlayNext ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto pane-scroll p-3 space-y-5">
            {course.modules.map((mod) => (
              <div key={mod.id} className="space-y-1.5">
                <div className="flex items-center justify-between px-1.5">
                  <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">
                    {mod.title}
                  </h2>
                  <button
                    type="button"
                    onClick={() => onOpenVerifyUrl(course.id, mod.id, null)}
                    aria-label={`Add verified URL to ${mod.title}`}
                    title="Add verified YouTube lesson"
                    className="p-1 rounded text-slate-400 hover:text-[#0369A1] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-1">
                  {mod.lessons.map((les, idx) => {
                    const isActive = les.id === activeLesson.id;
                    return (
                      <div
                        key={les.id}
                        className={`group rounded-lg border p-2.5 transition-colors ${
                          isActive
                            ? "border-[#0369A1]/40 dark:border-sky-500/40 bg-sky-50/70 dark:bg-sky-950/30"
                            : "border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              updateLesson(les.id, (prev) => ({
                                ...prev,
                                completed: !prev.completed,
                              }))
                            }
                            aria-label={
                              les.completed
                                ? `Mark "${les.title}" incomplete`
                                : `Mark "${les.title}" complete`
                            }
                            className="mt-0.5 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 shrink-0"
                          >
                            {les.completed ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Circle className="w-4 h-4" />
                            )}
                          </button>

                          <div className="flex-1 min-w-0">
                            {editingLessonId === les.id ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  value={editingLessonTitle}
                                  onChange={(e) => setEditingLessonTitle(e.target.value)}
                                  className="flex-1 min-w-0 px-2 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                                  autoFocus
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const clean = editingLessonTitle.trim();
                                    if (clean) {
                                      updateLesson(les.id, (prev) => ({
                                        ...prev,
                                        title: clean,
                                      }));
                                    }
                                    setEditingLessonId(null);
                                  }}
                                  className="p-1 text-emerald-600"
                                  aria-label="Save lesson title"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectLesson(les.id);
                                  setMobilePane("video");
                                }}
                                className="w-full text-left"
                              >
                                <p
                                  className={`text-sm font-medium leading-snug line-clamp-2 ${
                                    isActive
                                      ? "text-[#0369A1] dark:text-sky-300"
                                      : "text-slate-800 dark:text-slate-200"
                                  }`}
                                >
                                  {idx + 1}. {les.title}
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                  {les.durationSeconds > 0 && (
                                    <span className="font-mono tabular-nums">
                                      {formatTimestamp(les.durationSeconds)}
                                    </span>
                                  )}
                                  <LicenseBadge
                                    status={les.licenseStatus}
                                    embeddable={les.embeddable}
                                    compact
                                  />
                                </div>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Reorder / Edit / Delete controls */}
                        <div className="mt-2 pt-1.5 border-t border-slate-100/80 dark:border-slate-800/80 flex items-center justify-end gap-1 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveLesson(mod.id, les.id, -1)}
                            aria-label={`Move "${les.title}" up`}
                            className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 disabled:opacity-30"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === mod.lessons.length - 1}
                            onClick={() => handleMoveLesson(mod.id, les.id, 1)}
                            aria-label={`Move "${les.title}" down`}
                            className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 disabled:opacity-30"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLessonId(les.id);
                              setEditingLessonTitle(les.title);
                            }}
                            aria-label={`Edit title for "${les.title}"`}
                            className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteLesson(mod.id, les.id)}
                            aria-label={`Delete "${les.title}"`}
                            className="p-1 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {mod.lessons.length === 0 && (
                    <p className="px-2 py-2 text-xs text-slate-400 italic">
                      Empty module — click + to verify a YouTube URL.
                    </p>
                  )}
                </div>
              </div>
            ))}

            {/* Add Module Form */}
            {addingModule ? (
              <form onSubmit={handleAddModule} className="space-y-2 p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                <input
                  type="text"
                  value={newModuleTitle}
                  onChange={(e) => setNewModuleTitle(e.target.value)}
                  placeholder="Module title..."
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  autoFocus
                />
                <div className="flex gap-1.5 justify-end">
                  <button
                    type="button"
                    onClick={() => setAddingModule(false)}
                    className="px-2.5 py-1 text-xs rounded text-slate-600 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-2.5 py-1 text-xs font-medium rounded bg-[#0369A1] text-white"
                  >
                    Add
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAddingModule(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add Module
              </button>
            )}
          </div>
        </aside>

        {/* CENTER PANE: Header + Player + Controls + Summary + Notes + Tabs + Queue */}
        <main
          id="lesson-center-pane"
          className={`${
            mobilePane === "video" ? "block" : "hidden"
          } lg:block flex-1 overflow-y-auto pane-scroll p-4 sm:p-6 min-w-0`}
        >
          <div className="max-w-3xl mx-auto pb-10">
            {/* Compact CourseIt-style Inside Lesson Header Bar */}
            <div className="mb-3 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onBackToShelf}
                className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-[#0369A1] dark:hover:text-sky-400 min-w-0"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{course.title}</span>
              </button>

              <div className="flex items-center gap-1.5 shrink-0">
                {!tutorOpen && (
                  <button
                    type="button"
                    onClick={() => setTutorOpen(true)}
                    className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <PanelRightOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    AI Tutor
                  </button>
                )}
                <button
                  type="button"
                  disabled={!hasPrev}
                  onClick={handleGoPrev}
                  aria-label="Previous lesson"
                  className="w-8 h-8 inline-flex items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-35 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={!hasNext}
                  onClick={handleGoNext}
                  aria-label="Next lesson"
                  className="w-8 h-8 inline-flex items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-35 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <YouTubePlayerStage
              ref={playerRef}
              lesson={activeLesson}
              hostMode={settings.youtubeHostMode}
              playbackRate={playbackRate}
              hasNextLesson={hasNext}
              onTimeUpdate={handleTimeUpdate}
              onPlayStateChange={setIsPlaying}
              onEnded={() => {
                updateLesson(activeLesson.id, (prev) => ({
                  ...prev,
                  completed: true,
                }));
                if (settings.autoPlayNext && hasNext) {
                  handleGoNext();
                  onNotify("Auto-playing next lesson.", "info");
                }
              }}
              onSkipNext={handleGoNext}
              onOpenVerifyForSlot={() =>
                onOpenVerifyUrl(
                  course.id,
                  activeModule.id,
                  activeLesson.sourceType === "sample-slot" ? activeLesson.id : null
                )
              }
            />

            {/* Playback Control Toolbar */}
            <div className="mt-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    if (isPlaying) {
                      playerRef.current?.pause();
                    } else {
                      playerRef.current?.play();
                    }
                  }}
                  disabled={activeLesson.sourceType === "sample-slot"}
                  className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0369A1] hover:bg-[#0284C7] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="hidden xs:inline sm:inline">Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Play</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => playerRef.current?.skipBy(-10)}
                  disabled={activeLesson.sourceType === "sample-slot"}
                  aria-label="Skip back 10 seconds"
                  className="px-2 py-1.5 text-[11px] sm:text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 tabular-nums shrink-0"
                >
                  -10s
                </button>
                <button
                  type="button"
                  onClick={() => playerRef.current?.skipBy(10)}
                  disabled={activeLesson.sourceType === "sample-slot"}
                  aria-label="Skip forward 10 seconds"
                  className="px-2 py-1.5 text-[11px] sm:text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 tabular-nums shrink-0"
                >
                  +10s
                </button>
                <span className="ml-0.5 text-[11px] sm:text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                  {formatTimestamp(currentTime)}
                  {displayDuration > 0 && (
                    <span className="hidden sm:inline"> / {formatTimestamp(displayDuration)}</span>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {activeLesson.lastTimestampSeconds > 2 &&
                  Math.abs(currentTime - activeLesson.lastTimestampSeconds) > 5 && (
                    <button
                      type="button"
                      onClick={() =>
                        playerRef.current?.seekTo(activeLesson.lastTimestampSeconds)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      Resume {formatTimestamp(activeLesson.lastTimestampSeconds)}
                    </button>
                  )}

                <label className="sr-only" htmlFor="playback-speed-select">
                  Playback speed
                </label>
                <select
                  id="playback-speed-select"
                  value={playbackRate}
                  onChange={(e) => {
                    const rate = Number(e.target.value);
                    setPlaybackRate(rate);
                    playerRef.current?.setPlaybackRate(rate);
                  }}
                  className="px-2 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200"
                >
                  {PLAYBACK_RATES.map((rate) => (
                    <option key={rate} value={rate}>
                      {rate}x
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => playerRef.current?.toggleFullscreen()}
                  disabled={activeLesson.sourceType === "sample-slot"}
                  aria-label="Toggle fullscreen"
                  title="Fullscreen"
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-35"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Prominent Mark as Completed + Autoplay Row (CourseIt inside screen) */}
            <div className="mt-3.5 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() =>
                  updateLesson(activeLesson.id, (prev) => ({
                    ...prev,
                    completed: !prev.completed,
                  }))
                }
                className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  activeLesson.completed
                    ? "bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950"
                    : "bg-[#0369A1] hover:bg-[#0284C7] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950"
                }`}
              >
                {activeLesson.completed ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Completed
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    Mark as completed
                  </>
                )}
              </button>

              <div className="flex items-center gap-2.5 shrink-0">
                <span className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300">
                  Autoplay
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.autoPlayNext}
                  aria-label="Toggle autoplay next lesson"
                  onClick={() =>
                    onUpdateSettings({ autoPlayNext: !settings.autoPlayNext })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                    settings.autoPlayNext
                      ? "bg-[#0369A1] dark:bg-sky-500"
                      : "bg-slate-300 dark:bg-slate-700"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                      settings.autoPlayNext ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Lesson Title + Duration + Summary */}
            <div className="mt-5 space-y-2">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-snug">
                {activeLesson.title}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {lessonShortDuration && (
                  <>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                      {lessonShortDuration}
                    </span>
                    <span className="mx-1.5 text-slate-400" aria-hidden="true">
                      ·
                    </span>
                  </>
                )}
                {lessonExcerpt}
              </p>
            </div>

            {/* Channel Attribution Card + Read Aloud + YouTube Link */}
            <div className="mt-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2.5 sm:gap-3">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div
                  aria-hidden="true"
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-sky-100 dark:bg-sky-950/60 border border-sky-200/80 dark:border-sky-800/70 flex items-center justify-center text-xs font-bold text-[#0369A1] dark:text-sky-300 shrink-0"
                >
                  {getChannelInitials(activeLesson.channelName)}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {activeLesson.channelName || "OpenLearn Voice Academy"}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2">
                    <LicenseBadge
                      status={activeLesson.licenseStatus}
                      embeddable={activeLesson.embeddable}
                      compact
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <ReadAloudButton
                  text={buildStudyNotesSpeechText(activeLesson)}
                  languageMode={settings.languageMode}
                  variant="subtle"
                  onNotify={onNotify}
                />
                {safeWatchUrl && (
                  <a
                    href={safeWatchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Open on YouTube"
                    className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <span className="hidden sm:inline">YouTube</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>

            {/* Side-by-side Quick Jump Cards: Quiz & Lessons */}
            <div className="mt-3.5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("quiz");
                  document
                    .getElementById("lesson-workspace-tabs")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-sky-50/50 dark:bg-sky-950/20 hover:bg-sky-50 dark:hover:bg-sky-950/40 text-left transition-colors"
              >
                <BookOpenCheck
                  className="w-4 h-4 text-[#0369A1] dark:text-sky-400"
                  aria-hidden="true"
                />
                <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Quiz
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                  {quizSubtitle}
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  document
                    .getElementById("course-lessons-queue")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-sky-50/50 dark:bg-sky-950/20 hover:bg-sky-50 dark:hover:bg-sky-950/40 text-left transition-colors"
              >
                <ListVideo
                  className="w-4 h-4 text-[#0369A1] dark:text-sky-400"
                  aria-hidden="true"
                />
                <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Lessons
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                  {lessonsSubtitle}
                </p>
              </button>
            </div>

            {/* Always-Accessible My notes | Study notes Panel */}
            <QuickNotesPanel
              lesson={activeLesson}
              currentTimeSeconds={currentTime}
              languageMode={settings.languageMode}
              onSeekTo={(sec) => playerRef.current?.seekTo(sec)}
              onAddNote={handleAddNote}
              onUpdateLesson={updateLesson}
              onOpenTranscript={() => {
                setActiveTab("transcript");
                document
                  .getElementById("lesson-workspace-tabs")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              onNotify={onNotify}
            />

            {/* Overview & Attribution / Transcript / Quiz Tabs */}
            <ClassroomTabs
              course={course}
              lesson={activeLesson}
              activeTab={activeTab}
              currentTimeSeconds={currentTime}
              languageMode={settings.languageMode}
              onTabChange={setActiveTab}
              onSeekTo={(sec) => playerRef.current?.seekTo(sec)}
              onUpdateLesson={updateLesson}
              onAddNote={handleAddNote}
              onCopyText={onCopyText}
              onNotify={onNotify}
            />

            {/* Grouped Lesson Queue Card with Module/Day Tabs & Thumbnails */}
            <CourseQueueCard
              course={course}
              activeLessonId={activeLesson.id}
              activeModuleId={activeModule.id}
              totalTrackable={stats.totalLessons}
              completedTrackable={stats.completedLessons}
              currentPositionIndex={currentIdx}
              onSelectLesson={(lessonId) => {
                onSelectLesson(lessonId);
                document
                  .getElementById("lesson-center-pane")
                  ?.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onOpenVerifyUrl={(moduleId, replaceLessonId) =>
                onOpenVerifyUrl(course.id, moduleId, replaceLessonId || null)
              }
            />
          </div>

          <SelectionReadBar
            containerId="lesson-center-pane"
            languageMode={settings.languageMode}
            onSaveAsNote={(text) =>
              handleAddNote(
                text,
                Math.floor(playerRef.current?.getCurrentTime() || currentTime)
              )
            }
            onCopyText={onCopyText}
            onNotify={onNotify}
          />
        </main>

        {/* RIGHT COLLAPSIBLE DRAWER: Live AI Voice Tutor */}
        <div
          className={`${
            mobilePane === "tutor" ? "flex" : "hidden"
          } ${
            tutorOpen ? "lg:flex" : "lg:hidden"
          } w-full lg:w-[360px] xl:w-[380px] shrink-0 flex-col overflow-hidden`}
        >
          <TutorDrawer
            course={course}
            moduleItem={activeModule}
            lesson={activeLesson}
            currentTimeSeconds={currentTime}
            languageMode={settings.languageMode}
            strictGrounding={settings.strictGrounding}
            onLanguageModeChange={(mode) =>
              onUpdateSettings({ languageMode: mode })
            }
            onExecuteToolAction={handleExecuteToolAction}
            onCollapse={() => setTutorOpen(false)}
            onNotify={onNotify}
          />
        </div>
      </div>
    </div>
  );
}
