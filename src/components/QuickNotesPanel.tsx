import { useEffect, useState } from "react";
import { Check, Clock, Edit3, Trash2 } from "lucide-react";
import type { LanguageMode, Lesson } from "../types";
import {
  buildStudyNotesSpeechText,
  formatCapturedNoteLabel,
  getLessonSummaryExcerpt,
} from "../utils/lessonHelpers";
import { formatTimestamp } from "../utils/youtube";
import { ReadAloudButton } from "./ReadAloudButton";

interface QuickNotesPanelProps {
  lesson: Lesson;
  currentTimeSeconds: number;
  languageMode: LanguageMode;
  onSeekTo: (seconds: number) => void;
  onAddNote: (text: string, seconds: number) => void;
  onUpdateLesson: (lessonId: string, updater: (prev: Lesson) => Lesson) => void;
  onOpenTranscript: () => void;
  onNotify: (message: string, tone?: "info" | "success" | "warning" | "error") => void;
}

/**
 * CourseIt-style inside-screen Notes panel featuring:
 * - "My notes" tab with auto-timestamp capture on first keystroke + Cmd/Ctrl+Enter submit
 * - "Study notes" tab with structured lesson summary, chapters, and Read Aloud playback
 */
export function QuickNotesPanel({
  lesson,
  currentTimeSeconds,
  languageMode,
  onSeekTo,
  onAddNote,
  onUpdateLesson,
  onOpenTranscript,
  onNotify,
}: QuickNotesPanelProps) {
  const [notesMode, setNotesMode] = useState<"mine" | "study">("mine");
  const [draft, setDraft] = useState("");
  const [capturedSeconds, setCapturedSeconds] = useState<number | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState("");

  useEffect(() => {
    setDraft("");
    setCapturedSeconds(null);
    setEditingNoteId(null);
    setEditingNoteText("");
  }, [lesson.id]);

  const handleDraftChange = (val: string) => {
    if (val.length > 0 && capturedSeconds === null) {
      setCapturedSeconds(Math.max(0, Math.floor(currentTimeSeconds)));
    } else if (val.length === 0) {
      setCapturedSeconds(null);
    }
    setDraft(val);
  };

  const handleUseCurrentTime = () => {
    const nowSec = Math.max(0, Math.floor(currentTimeSeconds));
    setCapturedSeconds(nowSec);
    onNotify(`Note timestamp set to ${formatTimestamp(nowSec)}.`, "info");
  };

  const submitNote = () => {
    const clean = draft.trim();
    if (!clean) return;
    const sec = capturedSeconds ?? Math.max(0, Math.floor(currentTimeSeconds));
    onAddNote(clean, sec);
    setDraft("");
    setCapturedSeconds(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      submitNote();
    }
  };

  const sortedNotes = [...lesson.notes].sort((a, b) => a.seconds - b.seconds);
  const studySpeechText = buildStudyNotesSpeechText(lesson);
  const excerpt = getLessonSummaryExcerpt(lesson, 360);

  return (
    <section
      id="lesson-notes-panel"
      aria-label="Lesson notes"
      className="mt-5 space-y-4"
    >
      {/* Switcher underline tabs matching CourseIt inside screen */}
      <div
        role="tablist"
        aria-label="Notes view"
        className="flex items-center gap-6 border-b border-slate-200 dark:border-slate-800"
      >
        <button
          type="button"
          role="tab"
          aria-selected={notesMode === "mine"}
          onClick={() => setNotesMode("mine")}
          className={`pb-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
            notesMode === "mine"
              ? "border-[#0369A1] dark:border-sky-400 text-slate-900 dark:text-slate-100"
              : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          My notes{lesson.notes.length > 0 ? ` (${lesson.notes.length})` : ""}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={notesMode === "study"}
          onClick={() => setNotesMode("study")}
          className={`pb-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
            notesMode === "study"
              ? "border-[#0369A1] dark:border-sky-400 text-slate-900 dark:text-slate-100"
              : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          Study notes
        </button>
      </div>

      {/* MY NOTES */}
      {notesMode === "mine" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            {/* Auto-captured Timestamp Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-sky-50 dark:bg-sky-950/50 border border-sky-200/70 dark:border-sky-900/60 text-xs font-mono font-medium text-[#0369A1] dark:text-sky-300 tabular-nums">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                {formatCapturedNoteLabel(capturedSeconds)}
              </span>
              <button
                type="button"
                onClick={handleUseCurrentTime}
                className="text-xs font-medium text-slate-600 dark:text-slate-400 underline underline-offset-2 hover:text-[#0369A1] dark:hover:text-sky-400 whitespace-nowrap"
              >
                Use the video&apos;s time now
              </button>
            </div>

            <textarea
              aria-label="Write a timestamped note"
              rows={3}
              value={draft}
              onChange={(e) => handleDraftChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="What clicked at this moment? The time is taken when you start typing."
              className="w-full px-3 py-2.5 text-sm leading-relaxed rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-600/35 resize-y"
            />

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                ⌘/Ctrl + Enter to add
              </span>
              <button
                type="button"
                onClick={submitNote}
                disabled={!draft.trim()}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0369A1] hover:bg-[#0284C7] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 disabled:opacity-45 transition-colors whitespace-nowrap"
              >
                Add note
              </button>
            </div>
          </div>

          {sortedNotes.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              No notes yet. Pause on anything worth keeping and write it down; it stays
              pinned to that moment.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
              {sortedNotes.map((note) => (
                <div
                  key={note.id}
                  className="p-3.5 flex items-start gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <button
                    type="button"
                    onClick={() => onSeekTo(note.seconds)}
                    aria-label={`Jump to ${note.label}`}
                    className="mt-0.5 px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/50 font-mono text-xs font-medium text-[#0369A1] dark:text-sky-300 hover:underline tabular-nums shrink-0"
                  >
                    {note.label}
                  </button>

                  <div className="flex-1 min-w-0">
                    {editingNoteId === note.id ? (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={editingNoteText}
                          onChange={(e) => setEditingNoteText(e.target.value)}
                          className="flex-1 px-2.5 py-1.5 text-sm rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                          autoFocus
                        />
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const clean = editingNoteText.trim();
                              if (!clean) return;
                              onUpdateLesson(lesson.id, (prev) => ({
                                ...prev,
                                notes: prev.notes.map((n) =>
                                  n.id === note.id
                                    ? {
                                        ...n,
                                        text: clean,
                                        updatedAt: new Date().toISOString(),
                                      }
                                    : n
                                ),
                              }));
                              setEditingNoteId(null);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded bg-[#0369A1] text-white"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingNoteId(null)}
                            className="px-2.5 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                        {note.text}
                      </p>
                    )}
                  </div>

                  {editingNoteId !== note.id && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteId(note.id);
                          setEditingNoteText(note.text);
                        }}
                        aria-label={`Edit note at ${note.label}`}
                        className="p-1.5 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateLesson(lesson.id, (prev) => ({
                            ...prev,
                            notes: prev.notes.filter((n) => n.id !== note.id),
                          }))
                        }
                        aria-label={`Delete note at ${note.label}`}
                        className="p-1.5 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* STUDY NOTES */}
      {notesMode === "study" && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Grounded Study Notes
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Listen hands-free with Read aloud or jump straight to key chapters.
              </p>
            </div>
            <ReadAloudButton
              text={studySpeechText}
              languageMode={languageMode}
              onNotify={onNotify}
            />
          </div>

          {/* Summary or Orientation Takeaways */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Key Summary
            </h4>
            {lesson.orientationBody && lesson.orientationBody.length > 0 ? (
              <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed list-disc pl-5">
                {lesson.orientationBody.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {excerpt}
              </p>
            )}
          </div>

          {/* Chapters Quick Outline */}
          {lesson.chapters.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Chapter Outline
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {lesson.chapters.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => onSeekTo(ch.seconds)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                  >
                    <span className="font-mono font-semibold text-[#0369A1] dark:text-sky-400 tabular-nums shrink-0">
                      {ch.label}
                    </span>
                    <span className="text-slate-700 dark:text-slate-300 truncate">
                      {ch.title}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Transcript Missing Helper */}
          {!lesson.transcript.trim() && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400">
                No transcript pasted yet — add one to deepen study notes and quizzes.
              </span>
              <button
                type="button"
                onClick={onOpenTranscript}
                className="font-semibold text-[#0369A1] dark:text-sky-400 hover:underline whitespace-nowrap"
              >
                Open Transcript / Context
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
