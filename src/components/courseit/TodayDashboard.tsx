import {
  ArrowRight,
  Brain,
  Flame,
  Play,
  Sparkles,
  Target,
  Timer,
} from "lucide-react";
import type { CourseItem, DailyActivity, StreakState } from "../../types/courseit";
import {
  computeCourseProgress,
  formatMMSSPadded,
  getRecentQuizAccuracy,
  todayDateKey,
} from "../../utils/courseitHelpers";
import { PWAInstallButton } from "../PWAInstallButton";

interface TodayDashboardProps {
  learnerName: string;
  courses: CourseItem[];
  streak: StreakState;
  activity: Record<string, DailyActivity>;
  dailyPacingMinutes: number;
  dueFlashcardsCount: number;
  pomodoroRunning: boolean;
  pomodoroSecondsLeft: number;
  onResumeLesson: (courseId: string, lessonId: string, initialTab?: "notes" | "study" | "practice") => void;
  onOpenNewCourse: () => void;
  onOpenPomodoro: () => void;
  onOpenTutor: () => void;
}

export function TodayDashboard({
  learnerName,
  courses,
  streak,
  activity,
  dailyPacingMinutes,
  dueFlashcardsCount,
  pomodoroRunning,
  pomodoroSecondsLeft,
  onResumeLesson,
  onOpenNewCourse,
  onOpenPomodoro,
  onOpenTutor,
}: TodayDashboardProps) {
  const todayKey = todayDateKey();
  const todayStats = activity[todayKey] || {
    date: todayKey,
    minutesStudied: 0,
    lessonsCompleted: 0,
    quizzesTaken: 0,
    quizCorrectTotal: 0,
    quizQuestionsTotal: 0,
  };

  const goalPct = Math.min(
    100,
    Math.round((todayStats.minutesStudied / Math.max(1, dailyPacingMinutes)) * 100)
  );
  const quizAccuracy = getRecentQuizAccuracy(activity);

  const heroCourse = courses[0] || null;
  const heroLesson = heroCourse
    ? heroCourse.lessons.find((l) => l.id === heroCourse.lastLessonId) ||
      heroCourse.lessons.find((l) => !l.completed) ||
      heroCourse.lessons[0]
    : null;
  const heroProgress = heroCourse ? computeCourseProgress(heroCourse) : null;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-5 pt-4 pb-28 space-y-5">
      {/* Greeting & Streak */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#4E5E2A] dark:text-[#8FA553]">
            Today&apos;s Focus
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1E2019] dark:text-[#F2F2EC] mt-0.5">
            Welcome back, {learnerName || "Learner"}
          </h1>
        </div>
        <div className="px-3.5 py-2 rounded-2xl bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] flex items-center gap-2 shrink-0">
          <Flame className="w-5 h-5 text-amber-500" fill="currentColor" />
          <div className="leading-none">
            <p className="text-sm font-extrabold tabular-nums text-[#1E2019] dark:text-[#F2F2EC]">
              {streak.currentStreak}d
            </p>
            <p className="text-[10px] font-medium text-[#626656] dark:text-[#A5AA98]">streak</p>
          </div>
        </div>
      </div>

      {/* Continue Learning Hero Card */}
      {heroCourse && heroLesson && heroProgress && (
        <section className="rounded-3xl overflow-hidden bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] shadow-sm">
          <div className="relative h-44 sm:h-52 w-full bg-[#181A14]">
            <img
              src={heroLesson.thumbnailUrl || heroCourse.thumbnailUrl}
              alt={heroCourse.courseTitle}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#141612]/95 via-[#141612]/55 to-transparent" />
            <div className="absolute top-3 left-3">
              <span className="px-3 py-1 rounded-full bg-[#4E5E2A] text-white text-[11px] font-bold">
                Continue Learning
              </span>
            </div>
            <div className="absolute bottom-3 left-4 right-4 text-white">
              <p className="text-xs text-white/80 font-medium truncate">
                {heroCourse.courseTitle}
              </p>
              <h2 className="text-lg sm:text-xl font-bold leading-snug line-clamp-2 mt-0.5">
                {heroLesson.order}. {heroLesson.title}
              </h2>
            </div>
          </div>

          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-[#626656] dark:text-[#A5AA98] tabular-nums">
              <span>
                {heroProgress.completed} of {heroProgress.total} lessons completed
              </span>
              <span>{heroProgress.percent}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#EEF0E5] dark:bg-[#252A20] overflow-hidden">
              <div
                className="h-full bg-[#4E5E2A] dark:bg-[#8FA553] rounded-full transition-all"
                style={{ width: `${heroProgress.percent}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onResumeLesson(heroCourse.id, heroLesson.id, "notes")}
                className="flex-1 min-h-[46px] px-5 rounded-full bg-[#4E5E2A] hover:bg-[#3F4C22] dark:bg-[#8FA553] dark:hover:bg-[#7f9447] text-white dark:text-[#141612] text-sm font-bold inline-flex items-center justify-center gap-2 transition"
              >
                <Play className="w-4 h-4" fill="currentColor" />
                Resume Lesson
              </button>
              <button
                type="button"
                onClick={onOpenTutor}
                className="min-h-[46px] px-4 rounded-full bg-[#EEF0E5] dark:bg-[#252A20] text-[#3F4C22] dark:text-[#8FA553] text-sm font-semibold inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                Voice Tutor
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Goal Ring + Flashcards Due + Quiz Accuracy */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] rounded-3xl p-4 flex items-center gap-4">
          <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 80 80">
              <circle
                cx="40"
                cy="40"
                r="33"
                fill="none"
                stroke="currentColor"
                strokeWidth="7"
                className="text-[#EEF0E5] dark:text-[#252A20]"
              />
              <circle
                cx="40"
                cy="40"
                r="33"
                fill="none"
                stroke="currentColor"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 33}
                strokeDashoffset={2 * Math.PI * 33 * (1 - goalPct / 100)}
                className="text-[#4E5E2A] dark:text-[#8FA553] transition-all"
              />
            </svg>
            <span className="absolute text-sm font-extrabold tabular-nums text-[#1E2019] dark:text-[#F2F2EC]">
              {goalPct}%
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-[#4E5E2A] dark:text-[#8FA553]">
              Daily Goal
            </p>
            <p className="text-lg font-extrabold text-[#1E2019] dark:text-[#F2F2EC] tabular-nums">
              {todayStats.minutesStudied} / {dailyPacingMinutes} min
            </p>
            <p className="text-xs text-[#626656] dark:text-[#A5AA98]">
              {todayStats.lessonsCompleted} lesson{todayStats.lessonsCompleted === 1 ? "" : "s"} done today
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] rounded-3xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#4E5E2A] dark:text-[#8FA553]">
              <Target className="w-4 h-4" />
              Quiz Accuracy
            </span>
            <span className="text-sm font-extrabold tabular-nums text-[#1E2019] dark:text-[#F2F2EC]">
              {quizAccuracy === null ? "—" : `${quizAccuracy}%`}
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#EEF0E5] dark:bg-[#252A20] overflow-hidden">
            <div
              className="h-full bg-[#4E5E2A] dark:bg-[#8FA553] rounded-full transition-all"
              style={{ width: `${quizAccuracy ?? 0}%` }}
            />
          </div>
          <p className="text-xs text-[#626656] dark:text-[#A5AA98]">
            {quizAccuracy === null
              ? "Complete a chapter quiz to track your accuracy."
              : "Keep practicing missed timestamps to hit 90%+."}
          </p>
        </div>
      </div>

      {/* Flashcards Due Pill + Pomodoro Shortcut */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => {
            if (heroCourse && heroLesson) {
              onResumeLesson(heroCourse.id, heroLesson.id, "practice");
            }
          }}
          className="min-h-[68px] bg-[#E8EDD9] dark:bg-[#252A20] border border-[#4E5E2A]/25 dark:border-[#8FA553]/35 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-left transition hover:brightness-[0.98]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[#4E5E2A] dark:bg-[#8FA553] text-white dark:text-[#141612] flex items-center justify-center shrink-0">
              <Brain className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#1E2019] dark:text-[#F2F2EC]">
                Flashcards Due Today
              </p>
              <p className="text-xs text-[#3F4C22] dark:text-[#8FA553] font-semibold">
                {dueFlashcardsCount} card{dueFlashcardsCount === 1 ? "" : "s"} ready for review
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[#3F4C22] dark:text-[#8FA553] shrink-0" />
        </button>

        <button
          type="button"
          onClick={onOpenPomodoro}
          className="min-h-[68px] bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-left hover:border-[#4E5E2A]/40 transition"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[#EEF0E5] dark:bg-[#252A20] text-[#4E5E2A] dark:text-[#8FA553] flex items-center justify-center shrink-0">
              <Timer className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#1E2019] dark:text-[#F2F2EC]">
                Pomodoro Focus Sprint
              </p>
              <p className="text-xs text-[#626656] dark:text-[#A5AA98] tabular-nums">
                {pomodoroRunning
                  ? `Running · ${formatMMSSPadded(pomodoroSecondsLeft)}`
                  : "25m focus / 5m break"}
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[#626656] dark:text-[#A5AA98] shrink-0" />
        </button>
      </div>

      {/* Quick Create & Compact PWA Install */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] rounded-2xl p-3.5">
        <button
          type="button"
          onClick={onOpenNewCourse}
          className="min-h-[42px] px-4 rounded-full bg-[#EEF0E5] dark:bg-[#252A20] text-[#3F4C22] dark:text-[#8FA553] text-xs font-bold inline-flex items-center gap-1.5"
        >
          <Sparkles className="w-3.5 h-3.5" />
          New AI Course from YouTube
        </button>
        <PWAInstallButton compact />
      </div>
    </div>
  );
}
