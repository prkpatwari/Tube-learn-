import { useMemo, useState } from "react";
import { Download, Play, Search } from "lucide-react";
import type { CourseItem, PinnedNote } from "../../types/courseit";
import { formatMMSSPadded, formatNotesExport } from "../../utils/courseitHelpers";

interface NotesVaultProps {
  courses: CourseItem[];
  notes: PinnedNote[];
  onJumpToTimestamp: (courseId: string, lessonId: string, timestampSec: number) => void;
  onNotify: (msg: string) => void;
}

export function NotesVault({
  courses,
  notes,
  onJumpToTimestamp,
  onNotify,
}: NotesVaultProps) {
  const [query, setQuery] = useState("");
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "my_notes" | "study_notes">("all");

  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: Array<{
      id: string;
      kind: "my_notes" | "study_notes";
      courseId: string;
      courseTitle: string;
      lessonId: string;
      lessonTitle: string;
      timestampSec: number;
      text: string;
    }> = [];

    if (typeFilter === "all" || typeFilter === "my_notes") {
      for (const n of notes) {
        if (courseFilter !== "all" && n.courseId !== courseFilter) continue;
        const c = courses.find((item) => item.id === n.courseId);
        const l = c?.lessons.find((item) => item.id === n.lessonId);
        if (!c || !l) continue;
        if (
          q &&
          !n.text.toLowerCase().includes(q) &&
          !l.title.toLowerCase().includes(q) &&
          !c.courseTitle.toLowerCase().includes(q)
        ) {
          continue;
        }
        list.push({
          id: `pin-${n.id}`,
          kind: "my_notes",
          courseId: c.id,
          courseTitle: c.courseTitle,
          lessonId: l.id,
          lessonTitle: l.title,
          timestampSec: n.timestampSec,
          text: n.text,
        });
      }
    }

    if (typeFilter === "all" || typeFilter === "study_notes") {
      for (const c of courses) {
        if (courseFilter !== "all" && c.id !== courseFilter) continue;
        for (const l of c.lessons) {
          const text = `${l.studyNotes.en.summary} ${l.studyNotes.en.actionable}`;
          if (
            q &&
            !text.toLowerCase().includes(q) &&
            !l.title.toLowerCase().includes(q) &&
            !c.courseTitle.toLowerCase().includes(q)
          ) {
            continue;
          }
          list.push({
            id: `study-${c.id}-${l.id}`,
            kind: "study_notes",
            courseId: c.id,
            courseTitle: c.courseTitle,
            lessonId: l.id,
            lessonTitle: l.title,
            timestampSec: l.startSec,
            text: l.studyNotes.en.summary,
          });
        }
      }
    }

    return list;
  }, [courses, notes, query, courseFilter, typeFilter]);

  const handleDownload = (format: "md" | "txt") => {
    const content = formatNotesExport(courses, notes, format);
    const blob = new Blob([content], {
      type: format === "md" ? "text/markdown;charset=utf-8" : "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `courseit-notes.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify(`Downloaded courseit-notes.${format}`);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-5 pt-4 pb-28 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#1E2019] dark:text-[#F2F2EC]">
            Notes Vault
          </h1>
          <p className="text-xs text-[#626656] dark:text-[#A5AA98]">
            {notes.length} pinned note{notes.length === 1 ? "" : "s"} + AI study guides across{" "}
            {courses.length} course{courses.length === 1 ? "" : "s"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleDownload("md")}
            className="min-h-[42px] px-3.5 rounded-full bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            .md
          </button>
          <button
            type="button"
            onClick={() => handleDownload("txt")}
            className="min-h-[42px] px-3.5 rounded-full bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            .txt
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-[#626656] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes, concepts, or lessons..."
            className="w-full min-h-[44px] rounded-full bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] pl-10 pr-4 text-sm text-[#1E2019] dark:text-[#F2F2EC]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: "all", label: "All" },
                { id: "my_notes", label: "My notes" },
                { id: "study_notes", label: "Study notes" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTypeFilter(f.id)}
                className={`min-h-[38px] px-3.5 rounded-full text-xs font-semibold transition ${
                  typeFilter === f.id
                    ? "bg-[#4E5E2A] dark:bg-[#8FA553] text-white dark:text-[#141612]"
                    : "bg-[#EEF0E5] dark:bg-[#252A20] text-[#626656] dark:text-[#A5AA98]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            aria-label="Filter notes by course"
            className="min-h-[38px] rounded-full bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] px-3 text-xs font-semibold text-[#1E2019] dark:text-[#F2F2EC] max-w-[220px]"
          >
            <option value="all">All courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.courseTitle}
              </option>
            ))}
          </select>
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] p-8 text-center">
          <p className="text-sm font-bold text-[#1E2019] dark:text-[#F2F2EC]">
            No matching notes found
          </p>
          <p className="text-xs text-[#626656] dark:text-[#A5AA98] mt-1">
            Add timestamped notes while watching any lesson to build your vault.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] rounded-2xl p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      entry.kind === "my_notes"
                        ? "bg-[#E8EDD9] dark:bg-[#252A20] text-[#3F4C22] dark:text-[#8FA553]"
                        : "bg-[#EEF0E5] dark:bg-[#252A20] text-[#626656] dark:text-[#A5AA98]"
                    }`}
                  >
                    {entry.kind === "my_notes" ? "My Note" : "Study Note"}
                  </span>
                  <span className="text-xs text-[#626656] dark:text-[#A5AA98] truncate max-w-[180px] sm:max-w-[260px]">
                    {entry.lessonTitle}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onJumpToTimestamp(entry.courseId, entry.lessonId, entry.timestampSec)
                  }
                  className="min-h-[34px] px-3 rounded-full bg-[#4E5E2A] hover:bg-[#3F4C22] dark:bg-[#8FA553] text-white dark:text-[#141612] text-xs font-bold tabular-nums inline-flex items-center gap-1"
                >
                  <Play className="w-3 h-3" fill="currentColor" />
                  {formatMMSSPadded(entry.timestampSec)}
                </button>
              </div>
              <p className="text-sm text-[#1E2019] dark:text-[#F2F2EC] leading-relaxed">
                {entry.text}
              </p>
              <p className="text-[11px] text-[#626656] dark:text-[#A5AA98]">
                {entry.courseTitle}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
