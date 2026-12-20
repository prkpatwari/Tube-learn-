import { useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Download,
  FolderPlus,
  Link2,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import type { BadgeStatus, Course } from "../types";
import { computeCourseStats, formatCourseAttributions } from "../utils/youtube";
import { BadgeMedallion } from "./BadgeMedallion";

interface CourseShelfProps {
  courses: Course[];
  badges: BadgeStatus[];
  strictCcByOnly: boolean;
  onOpenCourse: (courseId: string) => void;
  onOpenCreateCourse: () => void;
  onOpenVerifyUrl: (courseId?: string) => void;
  onDeleteCourse: (courseId: string) => void;
  onExportCourses: () => void;
  onExportSingleCourse: (course: Course) => void;
  onImportCoursesJson: (file: File) => void;
  onCopyText: (text: string, label: string) => void;
  onInspectBadge: (badge: BadgeStatus) => void;
}

export function CourseShelf({
  courses,
  badges,
  strictCcByOnly,
  onOpenCourse,
  onOpenCreateCourse,
  onOpenVerifyUrl,
  onDeleteCourse,
  onExportCourses,
  onExportSingleCourse,
  onImportCoursesJson,
  onCopyText,
  onInspectBadge,
}: CourseShelfProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  return (
    <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col">
      {/* Shelf Header */}
      <section className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 pb-8 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-2xl">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 [text-wrap:balance]">
            Course Shelf
          </h1>
          <p className="mt-2 text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            Build structured, chapter-based courses from public YouTube links with pre-flight
            embed and license checks, grounded transcripts, and a hands-free voice tutor.
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Policy: {strictCcByOnly ? "Strict CC-BY Only is ON" : "Standard Embeddable Allowed (Stream-Only Reminder)"}
            <span aria-hidden="true" className="mx-2">·</span>
            Official YouTube IFrame API playback only
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenCreateCourse}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#0369A1] hover:bg-[#0284C7] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 transition-colors whitespace-nowrap shrink-0"
          >
            <FolderPlus className="w-4 h-4" aria-hidden="true" />
            Create Course
          </button>
          <button
            type="button"
            onClick={() => onOpenVerifyUrl()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Link2 className="w-4 h-4" aria-hidden="true" />
            Add URL / Verify
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            Import JSON
          </button>
          <button
            type="button"
            onClick={onExportCourses}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Export JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportCoursesJson(file);
              e.target.value = "";
            }}
          />
        </div>
      </section>

      {/* Courses Grid */}
      {courses.length === 0 ? (
        <section className="mt-12 text-center py-16 px-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/60">
          <BookOpen className="w-8 h-8 mx-auto text-slate-400" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
            Your shelf is empty
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            Create a new course or import a shared course JSON file to start organizing
            verified YouTube lessons.
          </p>
          <button
            type="button"
            onClick={onOpenCreateCourse}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#0369A1] hover:bg-[#0284C7] text-white transition-colors"
          >
            <FolderPlus className="w-4 h-4" aria-hidden="true" />
            Create Your First Course
          </button>
        </section>
      ) : (
        <section
          aria-label="Your courses"
          className="mt-8 mb-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch"
        >
          {courses.map((course) => {
            const stats = computeCourseStats(course);
            const coverFailed = failedImages[course.id];
            const firstYtThumb = course.modules
              .flatMap((m) => m.lessons)
              .find((l) => l.thumbnailUrl)?.thumbnailUrl;
            const imgSrc = course.coverImage || firstYtThumb;

            return (
              <article
                key={course.id}
                className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden transition-colors hover:border-slate-300 dark:hover:border-slate-700"
              >
                {/* 16:9 Cover with resilient CSS fallback */}
                <button
                  type="button"
                  onClick={() => onOpenCourse(course.id)}
                  className="relative aspect-video w-full bg-slate-100 dark:bg-slate-800 overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-600"
                  aria-label={`Open ${course.title}`}
                >
                  {imgSrc && !coverFailed ? (
                    <img
                      src={imgSrc}
                      alt={course.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [course.id]: true }))
                      }
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-100 dark:bg-slate-800/90 text-slate-500 dark:text-slate-400">
                      <BookOpen className="w-8 h-8 mb-2 opacity-60" aria-hidden="true" />
                      <span className="text-xs font-medium text-center line-clamp-2">
                        {course.title}
                      </span>
                    </div>
                  )}
                </button>

                {/* Card Content */}
                <div className="flex flex-col flex-1 p-5">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>
                      {stats.totalLessons} {stats.totalLessons === 1 ? "lesson" : "lessons"}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {course.modules.length} {course.modules.length === 1 ? "module" : "modules"}
                    </span>
                  </div>

                  <h2 className="mt-1.5 text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">
                    {course.title}
                  </h2>

                  {course.description && (
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {course.description}
                    </p>
                  )}

                  {/* Compliance Summary */}
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                    <ShieldCheck
                      className={`w-3.5 h-3.5 shrink-0 ${
                        stats.youtubeLessons > 0 && stats.ccByCount === stats.youtubeLessons
                          ? "text-emerald-600 dark:text-emerald-400"
                          : stats.youtubeLessons > 0
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-sky-600 dark:text-sky-400"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{stats.complianceSummary}</span>
                  </div>

                  {/* Completion Progress Bar */}
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5 tabular-nums">
                      <span>Progress</span>
                      <span>
                        {stats.completedLessons}/{stats.totalLessons} ({stats.progressPercent}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#0369A1] dark:bg-sky-500 transition-all duration-200"
                        style={{ width: `${stats.progressPercent}%` }}
                      />
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenCourse(course.id)}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0369A1] dark:text-sky-400 hover:underline whitespace-nowrap"
                    >
                      Open Classroom
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>

                    <div className="flex items-center gap-1">
                      {stats.youtubeLessons > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            onCopyText(
                              formatCourseAttributions(course),
                              "Copied course attribution credits."
                            )
                          }
                          title="Copy Attribution Credits"
                          aria-label={`Copy attribution credits for ${course.title}`}
                          className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <ShieldCheck className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onExportSingleCourse(course)}
                        title="Export Course JSON"
                        aria-label={`Export ${course.title} as JSON`}
                        className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      {confirmDeleteId === course.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteCourse(course.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2 py-1 text-xs font-medium rounded-md bg-red-600 text-white hover:bg-red-700"
                        >
                          Confirm
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(course.id)}
                          title="Delete Course"
                          aria-label={`Delete ${course.title}`}
                          className="p-1.5 rounded-md text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
          {courses.length === 1 && (
            <aside className="md:col-span-1 lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 flex flex-col justify-between">
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-semibold text-[#0369A1] dark:text-sky-400">
                    Workflow Guide
                  </p>
                  <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 leading-snug [text-wrap:balance]">
                    Verify before you embed, study hands-free with grounded context
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="space-y-1.5">
                    <p className="text-xs font-mono font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      01.
                    </p>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Pre-Flight URL Check
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Every YouTube link checks embeddability, privacy, captions, and license status via Data API v3 (optional key) or zero-key oEmbed.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-xs font-mono font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      02.
                    </p>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Error 153 Safeguards
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Uses official YouTube IFrame API with strict-origin referrer policy, optional nocookie host mode, and direct-watch recovery cards.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-xs font-mono font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      03.
                    </p>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Voice Tutor & Grounding
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Paste or upload .srt/.vtt/.txt transcripts so English, Telugu, and Bilingual tutoring and quizzes stay strictly grounded.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenVerifyUrl()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#0369A1] hover:bg-[#0284C7] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 transition-colors"
                >
                  <Link2 className="w-4 h-4" aria-hidden="true" />
                  Verify Your First YouTube URL
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCourse(courses[0].id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  Explore Demo Orientation
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </aside>
          )}
        </section>
      )}

      {/* Learning Badges Section */}
      {badges.length > 0 && (
        <section
          aria-labelledby="learning-badges-heading"
          className="mb-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2
                id="learning-badges-heading"
                className="text-lg font-semibold text-slate-900 dark:text-slate-100"
              >
                Learning Badges
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Earn milestone medallions by completing lessons, verifying sources, taking notes, and scoring on grounded quizzes.
              </p>
            </div>
            <span className="text-xs font-mono font-medium text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
              {badges.filter((b) => b.earned).length} / {badges.length} earned
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {badges.map((badge) => (
              <button
                key={badge.id}
                type="button"
                onClick={() => onInspectBadge(badge)}
                aria-label={`${badge.title} badge — ${badge.earned ? "earned" : badge.progressLabel}`}
                className={`flex flex-col items-center text-center p-3 rounded-xl border transition-colors ${
                  badge.earned
                    ? "border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 hover:border-[#0369A1]/50 dark:hover:border-sky-400/50"
                    : "border-transparent bg-slate-50/40 dark:bg-slate-950/30 hover:bg-slate-100/70 dark:hover:bg-slate-800/40"
                }`}
              >
                <BadgeMedallion
                  badgeId={badge.id}
                  earned={badge.earned}
                  accentHex={badge.accentHex}
                  size="sm"
                />
                <span className="mt-2.5 text-xs font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                  {badge.title}
                </span>
                <span
                  className={`mt-1 text-[11px] tabular-nums ${
                    badge.earned
                      ? "text-emerald-700 dark:text-emerald-400 font-medium"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {badge.earned ? badge.encouragement : badge.progressLabel}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Compliance note footer */}
      <footer className="mt-auto pt-8 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <p>
          OpenLearn Voice Academy streams strictly via the official YouTube IFrame Player API.
          License status reflects what was verified via YouTube Data API v3 or oEmbed — never a blanket copyright-free guarantee.
        </p>
        <p className="whitespace-nowrap">All courses stored locally in your browser</p>
      </footer>
    </main>
  );
}
