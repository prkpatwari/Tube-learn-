import { useEffect, useRef, useState } from "react";
import {
  BookOpenCheck,
  Check,
  ClipboardCopy,
  Edit3,
  ExternalLink,
  FileUp,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import type {
  ClassroomTab,
  Course,
  LanguageMode,
  Lesson,
  QuizAttempt,
  QuizQuestion,
} from "../types";
import {
  extractChaptersFromDescription,
  formatAttributionCredit,
  formatCourseAttributions,
  formatTimestamp,
  isSafeYouTubeUrl,
  parseTranscriptFileContent,
} from "../utils/youtube";
import { LicenseBadge } from "./LicenseBadge";

interface ClassroomTabsProps {
  course: Course;
  lesson: Lesson;
  activeTab: ClassroomTab;
  currentTimeSeconds: number;
  languageMode: LanguageMode;
  onTabChange: (tab: ClassroomTab) => void;
  onSeekTo: (seconds: number) => void;
  onUpdateLesson: (lessonId: string, updater: (prev: Lesson) => Lesson) => void;
  onAddNote: (text: string, seconds: number) => void;
  onCopyText: (text: string, label: string) => void;
  onNotify: (message: string, tone?: "success" | "info" | "warning" | "error") => void;
}

export function ClassroomTabs({
  course,
  lesson,
  activeTab,
  currentTimeSeconds,
  languageMode,
  onTabChange,
  onSeekTo,
  onUpdateLesson,
  onAddNote,
  onCopyText,
  onNotify,
}: ClassroomTabsProps) {
  const transcriptFileRef = useRef<HTMLInputElement>(null);
  const [chapterInput, setChapterInput] = useState(lesson.description || "");
  const [newNoteText, setNewNoteText] = useState("");
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState("");
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  const [quizError, setQuizError] = useState("");

  useEffect(() => {
    setChapterInput(lesson.description || "");
    setQuizError("");
  }, [lesson.id, lesson.description]);

  const hasContext =
    (lesson.transcript?.trim().length || 0) +
      (lesson.chapters.map((c) => c.title).join(" ").length || 0) +
      (lesson.notes.map((n) => n.text).join(" ").length || 0) >=
    20;

  const handleParseChapters = () => {
    const parsed = extractChaptersFromDescription(chapterInput);
    onUpdateLesson(lesson.id, (prev) => ({
      ...prev,
      description: chapterInput,
      chapters: parsed,
    }));
    onNotify(
      parsed.length > 0
        ? `Parsed ${parsed.length} chapter timestamps.`
        : "No MM:SS chapter timestamps detected in pasted text.",
      parsed.length > 0 ? "success" : "info"
    );
  };

  const handleTranscriptUpload = async (file: File) => {
    try {
      const text = await file.text();
      const cleaned = parseTranscriptFileContent(text, file.name);
      if (!cleaned) {
        onNotify("That file appeared to be empty.", "warning");
        return;
      }
      onUpdateLesson(lesson.id, (prev) => ({
        ...prev,
        transcript: cleaned.slice(0, 120_000),
      }));
      onNotify(`Loaded transcript from ${file.name}.`, "success");
    } catch {
      onNotify("Could not read that transcript file.", "error");
    }
  };

  const handleCreateNote = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newNoteText.trim();
    if (!clean) return;
    onAddNote(clean, currentTimeSeconds);
    setNewNoteText("");
  };

  const handleGenerateQuiz = async () => {
    setQuizError("");
    if (!hasContext) {
      setQuizError(
        "Transcript or notes context is missing for this lesson. Paste text in Transcript / Context first so questions stay strictly grounded."
      );
      return;
    }

    setIsGeneratingQuiz(true);
    try {
      const res = await fetch("/api/tutor/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: languageMode,
          count: 4,
          lessonContext: {
            lessonTitle: lesson.title,
            transcript: lesson.transcript,
            chapters: lesson.chapters.map((c) => `${c.label} ${c.title}`).join("\n"),
            notes: lesson.notes.map((n) => `[${n.label}] ${n.text}`).join("\n"),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setQuizError(data?.error || "Could not generate quiz.");
        return;
      }
      const questions = (data.questions || []) as QuizQuestion[];
      const attempt: QuizAttempt = {
        questions,
        answers: {},
        score: 0,
        total: questions.length,
        completedAt: null,
      };
      onUpdateLesson(lesson.id, (prev) => ({ ...prev, quiz: attempt }));
      onNotify(`Generated ${questions.length} grounded quiz questions.`, "success");
    } catch {
      setQuizError("Network error while generating quiz. Please try again.");
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  const handleAnswerQuiz = (qId: string, optionIdx: number) => {
    onUpdateLesson(lesson.id, (prev) => {
      if (!prev.quiz) return prev;
      const nextAnswers = { ...prev.quiz.answers, [qId]: optionIdx };
      let score = 0;
      for (const q of prev.quiz.questions) {
        if (nextAnswers[q.id] === q.correctIndex) score++;
      }
      const allAnswered =
        Object.keys(nextAnswers).length === prev.quiz.questions.length;
      return {
        ...prev,
        quiz: {
          ...prev.quiz,
          answers: nextAnswers,
          score,
          completedAt: allAnswered ? new Date().toISOString() : null,
        },
      };
    });
  };

  const tabs: Array<{ id: ClassroomTab; label: string }> = [
    { id: "overview", label: "Overview & Attribution" },
    { id: "transcript", label: "Transcript / Context" },
    { id: "quiz", label: "Quick Quiz" },
  ];

  const transcriptWords = lesson.transcript.trim()
    ? lesson.transcript.trim().split(/\s+/).length
    : 0;

  return (
    <section
      id="lesson-workspace-tabs"
      className="mt-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
    >
      {/* Tab Bar */}
      <div
        role="tablist"
        aria-label="Lesson workspace tabs"
        className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800 px-3 pt-2"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onTabChange(tab.id)}
              className={`px-3.5 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? "border-[#0369A1] dark:border-sky-400 text-[#0369A1] dark:text-sky-400"
                  : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="p-5 sm:p-6">
        {/* 1. Overview & Attribution */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="space-y-1.5">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {lesson.title}
                </h3>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span>{lesson.channelName || "OpenLearn"}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Checked{" "}
                    {new Date(lesson.checkedAt).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                  {lesson.url && isSafeYouTubeUrl(lesson.url) && (
                    <>
                      <span aria-hidden="true">·</span>
                      <a
                        href={lesson.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#0369A1] dark:text-sky-400 hover:underline"
                      >
                        Source on YouTube
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </>
                  )}
                </div>
                <div className="pt-1">
                  <LicenseBadge
                    status={lesson.licenseStatus}
                    embeddable={lesson.embeddable}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onCopyText(
                      formatAttributionCredit(lesson),
                      "Copied lesson attribution citation."
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <ClipboardCopy className="w-3.5 h-3.5" aria-hidden="true" />
                  Copy Lesson Credit
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onCopyText(
                      formatCourseAttributions(course),
                      "Copied full course attribution credits."
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                >
                  <ClipboardCopy className="w-3.5 h-3.5" aria-hidden="true" />
                  Copy Attribution Credits
                </button>
              </div>
            </div>

            {/* Orientation Notes */}
            {lesson.orientationBody && lesson.orientationBody.length > 0 && (
              <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed list-disc pl-5">
                {lesson.orientationBody.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            )}

            {lesson.tierNotice && (
              <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-lg px-3.5 py-2.5">
                {lesson.tierNotice}
              </p>
            )}

            {/* Chapter Timestamp List */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Chapters
              </h4>
              {lesson.chapters.length > 0 ? (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                  {lesson.chapters.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => onSeekTo(ch.seconds)}
                      className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                    >
                      <span className="font-mono text-xs font-medium text-[#0369A1] dark:text-sky-400 tabular-nums shrink-0">
                        {ch.label}
                      </span>
                      <span className="text-slate-800 dark:text-slate-200 truncate">
                        {ch.title}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No chapters parsed yet. Paste a YouTube description containing timestamps
                  like <code className="font-mono text-xs">00:00 Intro</code> below.
                </p>
              )}

              <div className="pt-2 space-y-2">
                <label
                  htmlFor="chapter-desc-input"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Paste description or chapter list to extract timestamps
                </label>
                <textarea
                  id="chapter-desc-input"
                  rows={3}
                  value={chapterInput}
                  onChange={(e) => setChapterInput(e.target.value)}
                  placeholder={"00:00 Introduction\n02:30 Core Concept\n06:15 Example Walkthrough"}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600/40"
                />
                <button
                  type="button"
                  onClick={handleParseChapters}
                  className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Parse Chapter Timestamps
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 2. Transcript / Context */}
        {activeTab === "transcript" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Lesson Transcript & Study Context
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  The AI Voice Tutor and Quick Quiz stay strictly grounded in what you paste or upload here.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => transcriptFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <FileUp className="w-3.5 h-3.5" aria-hidden="true" />
                  Upload .srt / .vtt / .txt
                </button>
                {lesson.transcript && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateLesson(lesson.id, (prev) => ({
                        ...prev,
                        transcript: "",
                      }))
                    }
                    className="px-3 py-2 text-xs font-medium rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    Clear
                  </button>
                )}
                <input
                  ref={transcriptFileRef}
                  type="file"
                  accept=".srt,.vtt,.txt,text/plain"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleTranscriptUpload(f);
                    e.target.value = "";
                  }}
                />
              </div>
            </div>

            <textarea
              aria-label="Lesson transcript content"
              rows={9}
              value={lesson.transcript}
              onChange={(e) =>
                onUpdateLesson(lesson.id, (prev) => ({
                  ...prev,
                  transcript: e.target.value,
                }))
              }
              placeholder="Paste the video transcript, caption lines, or your own lesson summary here. Without loaded context, the AI Tutor will let you know context is missing rather than inventing video content."
              className="w-full px-3.5 py-3 text-sm leading-relaxed rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600/40 resize-y"
            />

            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>
                {transcriptWords} words · {lesson.transcript.length.toLocaleString()} characters
              </span>
              <span
                className={
                  hasContext
                    ? "text-emerald-700 dark:text-emerald-400 font-medium"
                    : "text-amber-700 dark:text-amber-400 font-medium"
                }
              >
                {hasContext
                  ? "Context loaded for AI Tutor & Quiz"
                  : "Context missing — AI Tutor won't invent video details"}
              </span>
            </div>
          </div>
        )}

        {/* 3. Timestamped Notes */}
        {activeTab === "notes" && (
          <div className="space-y-5">
            <form onSubmit={handleCreateNote} className="space-y-2.5">
              <label
                htmlFor="new-note-input"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200"
              >
                Add Note at{" "}
                <span className="font-mono text-[#0369A1] dark:text-sky-400 tabular-nums">
                  {formatTimestamp(currentTimeSeconds)}
                </span>
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="new-note-input"
                  type="text"
                  value={newNoteText}
                  onChange={(e) => setNewNoteText(e.target.value)}
                  placeholder="Write a key takeaway, question, or formula..."
                  className="flex-1 px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600/40"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-[#0369A1] hover:bg-[#0284C7] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Save Note
                </button>
              </div>
            </form>

            {lesson.notes.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                No notes yet. Type above or tell the AI Voice Tutor: “Save note: key takeaway”.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                {[...lesson.notes]
                  .sort((a, b) => a.seconds - b.seconds)
                  .map((note) => (
                    <div
                      key={note.id}
                      className="p-3.5 flex items-start gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <button
                        type="button"
                        onClick={() => onSeekTo(note.seconds)}
                        aria-label={`Jump to ${note.label}`}
                        className="font-mono text-xs font-medium text-[#0369A1] dark:text-sky-400 hover:underline pt-0.5 tabular-nums shrink-0"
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

        {/* 4. Quick Quiz */}
        {activeTab === "quiz" && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Grounded Quick Quiz
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Generates 3–5 multiple-choice questions strictly from the loaded transcript, chapters, and notes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleGenerateQuiz()}
                disabled={isGeneratingQuiz}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#0369A1] hover:bg-[#0284C7] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 disabled:opacity-60 whitespace-nowrap"
              >
                {isGeneratingQuiz ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <BookOpenCheck className="w-4 h-4" aria-hidden="true" />
                )}
                {lesson.quiz ? "Regenerate Quiz" : "Generate Quiz"}
              </button>
            </div>

            {quizError && (
              <div
                role="alert"
                className="p-3.5 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-sm text-amber-800 dark:text-amber-300"
              >
                {quizError}
              </div>
            )}

            {!lesson.quiz ? (
              <div className="py-10 px-6 text-center rounded-lg border border-dashed border-slate-200 dark:border-slate-800">
                <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                  {hasContext
                    ? "Your lesson context is loaded. Click Generate Quiz to check your recall with cited explanations."
                    : "No transcript or notes are loaded yet. Paste lesson context in the Transcript / Context tab first."}
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Score Summary */}
                <div className="flex items-center justify-between px-4 py-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm tabular-nums">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    Score: {lesson.quiz.score} / {lesson.quiz.total}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {Object.keys(lesson.quiz.answers).length} of {lesson.quiz.total} answered
                  </span>
                </div>

                {lesson.quiz.questions.map((q, qIdx) => {
                  const chosen = lesson.quiz!.answers[q.id];
                  const answered = chosen !== undefined;
                  const isCorrect = chosen === q.correctIndex;

                  return (
                    <div
                      key={q.id}
                      className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-3"
                    >
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                        {qIdx + 1}. {q.question}
                      </p>
                      <div className="grid grid-cols-1 gap-2">
                        {q.options.map((opt, oIdx) => {
                          let cls =
                            "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200";
                          if (answered) {
                            if (oIdx === q.correctIndex) {
                              cls =
                                "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200";
                            } else if (oIdx === chosen) {
                              cls =
                                "border-red-500 bg-red-50 dark:bg-red-950/35 text-red-900 dark:text-red-200";
                            } else {
                              cls =
                                "border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 opacity-75";
                            }
                          }
                          return (
                            <button
                              key={oIdx}
                              type="button"
                              onClick={() => handleAnswerQuiz(q.id, oIdx)}
                              className={`w-full text-left px-3.5 py-2.5 text-sm rounded-lg border transition-colors ${cls}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>

                      {answered && (
                        <div className="pt-1 text-xs space-y-1 text-slate-600 dark:text-slate-400">
                          <p
                            className={`font-semibold ${
                              isCorrect
                                ? "text-emerald-700 dark:text-emerald-400"
                                : "text-red-700 dark:text-red-400"
                            }`}
                          >
                            {isCorrect ? "Correct." : "Not quite."} {q.explanation}
                          </p>
                          {q.sourceQuote && (
                            <p className="italic text-slate-500 dark:text-slate-400">
                              Source quote: “{q.sourceQuote}”
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
