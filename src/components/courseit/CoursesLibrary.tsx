import { useMemo, useState } from "react";
import {
  Download,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import type { CourseItem } from "../../types/courseit";
import { computeCourseProgress } from "../../utils/courseitHelpers";

interface CoursesLibraryProps {
  courses: CourseItem[];
  onOpenCourse: (courseId: string, lessonId?: string) => void;
  onNewCourse: () => void;
  onExportCourse: (course: CourseItem) => void;
  onDeleteCourse: (courseId: string) => void;
  onImportJson: (raw: string) => void;
}

export function CoursesLibrary({
  courses,
  onOpenCourse,
  onNewCourse,
  onExportCourse,
  onDeleteCourse,
  onImportJson,
}: CoursesLibraryProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "in_progress" | "completed">("all");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return courses.filter((c) => {
      const progress = computeCourseProgress(c);
      if (filter === "completed" && progress.percent < 100) return false;
      if (filter === "in_progress" && progress.percent >= 100) return false;
      if (!q) return true;
      return (
        c.courseTitle.toLowerCase().includes(q) ||
        c.creatorName.toLowerCase().includes(q)
      );
    });
  }, [courses, query, filter]);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-5 pt-4 pb-28 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#1E2019] dark:text-[#F2F2EC]">
            My Courses
          </h1>
          <p className="text-xs text-[#626656] dark:text-[#A5AA98]">
            {courses.length} course{courses.length === 1 ? "" : "s"} saved locally on this device
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="min-h-[42px] px-3.5 rounded-full bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] text-xs font-semibold text-[#1E2019] dark:text-[#F2F2EC] inline-flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Import
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === "string") onImportJson(reader.result);
                };
                reader.readAsText(file);
                e.target.value = "";
              }}
            />
          </label>
          <button
            type="button"
            onClick={onNewCourse}
            className="min-h-[42px] px-4 rounded-full bg-[#4E5E2A] hover:bg-[#3F4C22] dark:bg-[#8FA553] text-white dark:text-[#141612] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            New Course
          </button>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-[#626656] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search courses or creators..."
            className="w-full min-h-[44px] rounded-full bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] pl-10 pr-4 text-sm text-[#1E2019] dark:text-[#F2F2EC]"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {(
            [
              { id: "all", label: "All" },
              { id: "in_progress", label: "In Progress" },
              { id: "completed", label: "Completed" },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`min-h-[38px] px-4 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                filter === f.id
                  ? "bg-[#4E5E2A] dark:bg-[#8FA553] text-white dark:text-[#141612]"
                  : "bg-[#EEF0E5] dark:bg-[#252A20] text-[#626656] dark:text-[#A5AA98]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Course Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] p-8 text-center space-y-2">
          <p className="text-sm font-bold text-[#1E2019] dark:text-[#F2F2EC]">
            No courses match your filter
          </p>
          <p className="text-xs text-[#626656] dark:text-[#A5AA98]">
            Try clearing search or create a new course from a YouTube link.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((course) => {
            const prog = computeCourseProgress(course);
            const resumeId =
              course.lastLessonId ||
              course.lessons.find((l) => !l.completed)?.id ||
              course.lessons[0]?.id;

            return (
              <article
                key={course.id}
                className="bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] rounded-3xl overflow-hidden shadow-sm"
              >
                <div className="flex flex-col sm:flex-row">
                  <button
                    type="button"
                    onClick={() => onOpenCourse(course.id, resumeId)}
                    className="sm:w-48 h-36 sm:h-auto bg-[#181A14] shrink-0 overflow-hidden text-left relative"
                  >
                    <img
                      src={course.thumbnailUrl}
                      alt={course.courseTitle}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/75 text-white text-[10px] font-semibold">
                      {prog.daysCount} day{prog.daysCount === 1 ? "" : "s"} · {prog.total} lessons
                    </span>
                  </button>

                  <div className="flex-1 p-4 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#EEF0E5] dark:bg-[#252A20] text-[#4E5E2A] dark:text-[#8FA553]">
                          {course.sourceLabel}
                        </span>
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#F7F6F0] dark:bg-[#141612] text-[#626656] dark:text-[#A5AA98]">
                          {course.level}
                        </span>
                      </div>
                      <h2 className="text-base font-bold text-[#1E2019] dark:text-[#F2F2EC] leading-snug line-clamp-2">
                        {course.courseTitle}
                      </h2>
                      <p className="text-xs text-[#626656] dark:text-[#A5AA98] mt-0.5">
                        {course.creatorName}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#626656] dark:text-[#A5AA98] tabular-nums">
                        <span>
                          {prog.completed} / {prog.total} done
                        </span>
                        <span>{prog.percent}%</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[#EEF0E5] dark:bg-[#252A20] overflow-hidden">
                        <div
                          className="h-full bg-[#4E5E2A] dark:bg-[#8FA553] rounded-full"
                          style={{ width: `${prog.percent}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenCourse(course.id, resumeId)}
                        className="min-h-[42px] px-4 rounded-full bg-[#4E5E2A] hover:bg-[#3F4C22] dark:bg-[#8FA553] text-white dark:text-[#141612] text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5" fill="currentColor" />
                        Resume
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onExportCourse(course)}
                          aria-label="Export course JSON"
                          className="w-10 h-10 rounded-full bg-[#EEF0E5] dark:bg-[#252A20] text-[#1E2019] dark:text-[#F2F2EC] flex items-center justify-center"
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
                            className="min-h-[40px] px-3 rounded-full bg-red-600 text-white text-xs font-bold"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(course.id)}
                            aria-label="Delete course"
                            className="w-10 h-10 rounded-full bg-[#EEF0E5] dark:bg-[#252A20] text-[#626656] hover:text-red-600 flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
