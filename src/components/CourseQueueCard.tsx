import { useEffect, useState } from "react";
import { CheckCircle2, Link2, Play, Plus } from "lucide-react";
import { ORIENTATION_STAGE_ART } from "../data/demoCourse";
import type { Course } from "../types";
import {
  computeModuleStats,
  formatDurationShort,
  formatModuleShortLabel,
} from "../utils/lessonHelpers";

interface CourseQueueCardProps {
  course: Course;
  activeLessonId: string;
  activeModuleId: string;
  totalTrackable: number;
  completedTrackable: number;
  currentPositionIndex: number;
  onSelectLesson: (lessonId: string) => void;
  onOpenVerifyUrl: (moduleId: string, replaceLessonId?: string | null) => void;
}

/**
 * Inside-screen grouped lesson playlist card with Day/Module tabs,
 * 16:9 lesson thumbnails, duration badges, active highlight, and completion marks.
 */
export function CourseQueueCard({
  course,
  activeLessonId,
  activeModuleId,
  totalTrackable,
  completedTrackable,
  currentPositionIndex,
  onSelectLesson,
  onOpenVerifyUrl,
}: CourseQueueCardProps) {
  const [selectedModuleId, setSelectedModuleId] = useState(activeModuleId);

  useEffect(() => {
    setSelectedModuleId(activeModuleId);
  }, [activeModuleId]);

  const selectedModule =
    course.modules.find((m) => m.id === selectedModuleId) || course.modules[0];

  if (!selectedModule) return null;

  return (
    <section
      id="course-lessons-queue"
      aria-label="Course lesson queue"
      className="mt-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 pt-5 pb-3 space-y-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              {course.title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Lesson {currentPositionIndex + 1} of{" "}
              {course.modules.reduce((acc, m) => acc + m.lessons.length, 0)} ·{" "}
              {completedTrackable} of {totalTrackable} done
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenVerifyUrl(selectedModule.id, null)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add lesson
          </button>
        </div>

        {/* Module / Day Tabs */}
        <div
          role="tablist"
          aria-label="Course modules"
          className="flex items-center gap-2 overflow-x-auto pb-0.5"
        >
          {course.modules.map((mod, idx) => {
            const isSelected = mod.id === selectedModule.id;
            const modStats = computeModuleStats(mod);
            const hasActive = mod.lessons.some((l) => l.id === activeLessonId);
            return (
              <button
                key={mod.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedModuleId(mod.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  isSelected
                    ? "border-[#0369A1] dark:border-sky-400 bg-[#0369A1] dark:bg-sky-500 text-white dark:text-slate-950"
                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                <span>{formatModuleShortLabel(mod.title, idx)}</span>
                {modStats.allDone ? (
                  <CheckCircle2
                    className={`w-3.5 h-3.5 ${
                      isSelected ? "text-white dark:text-slate-950" : "text-emerald-600 dark:text-emerald-400"
                    }`}
                    aria-hidden="true"
                  />
                ) : hasActive ? (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isSelected ? "bg-white dark:bg-slate-950" : "bg-[#0369A1] dark:bg-sky-400"
                    }`}
                    aria-hidden="true"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* Lesson Rows */}
      <div className="p-2.5 sm:p-3 space-y-1">
        {selectedModule.lessons.length === 0 ? (
          <div className="py-8 px-4 text-center space-y-2">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No lessons in {selectedModule.title} yet.
            </p>
            <button
              type="button"
              onClick={() => onOpenVerifyUrl(selectedModule.id, null)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#0369A1] text-white hover:bg-[#0284C7]"
            >
              <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
              Add Verified YouTube URL
            </button>
          </div>
        ) : (
          selectedModule.lessons.map((les, idx) => {
            const isActive = les.id === activeLessonId;
            const shortDuration = formatDurationShort(les.durationSeconds);
            const thumbSrc =
              les.thumbnailUrl ||
              (les.sourceType === "orientation" ? ORIENTATION_STAGE_ART : "");

            return (
              <button
                key={les.id}
                type="button"
                onClick={() => onSelectLesson(les.id)}
                className={`w-full flex items-center gap-3 p-2 rounded-lg text-left transition-colors ${
                  isActive
                    ? "bg-sky-50/90 dark:bg-sky-950/35 ring-1 ring-[#0369A1]/25 dark:ring-sky-500/30"
                    : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                }`}
              >
                {/* Index / Active Play / Completed Marker */}
                <span className="w-6 shrink-0 flex items-center justify-center text-xs font-semibold tabular-nums">
                  {isActive ? (
                    <Play
                      className="w-3.5 h-3.5 text-[#0369A1] dark:text-sky-400 fill-current"
                      aria-hidden="true"
                    />
                  ) : les.completed ? (
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                  ) : (
                    <span className="text-slate-400 dark:text-slate-500">
                      {idx + 1}
                    </span>
                  )}
                </span>

                {/* 16:9 Thumbnail Preview with Duration Overlay */}
                <div className="relative w-24 sm:w-28 aspect-video rounded-md overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0 border border-slate-200/80 dark:border-slate-700/80">
                  {thumbSrc ? (
                    <img
                      src={thumbSrc}
                      alt={les.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 dark:text-slate-500">
                      <Link2 className="w-4 h-4" aria-hidden="true" />
                    </div>
                  )}
                  {shortDuration && (
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-slate-950/80 text-white text-[10px] font-mono font-medium leading-none tabular-nums">
                      {shortDuration}
                    </span>
                  )}
                </div>

                {/* Title & Channel Subtitle */}
                <div className="flex-1 min-w-0">
                  <p
                    className={`text-sm font-medium leading-snug line-clamp-2 ${
                      isActive
                        ? "text-[#0369A1] dark:text-sky-300 font-semibold"
                        : "text-slate-900 dark:text-slate-100"
                    }`}
                  >
                    {les.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                    {les.sourceType === "sample-slot"
                      ? "Add a YouTube link to populate"
                      : les.channelName || "OpenLearn"}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
