import { useState } from "react";
import {
  CheckCircle2,
  FileText,
  Link2,
  ListVideo,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import type {
  CourseItem,
  CourseLevel,
  CourseOutputLanguage,
  DailyPacingMinutes,
} from "../../types/courseit";
import {
  extractPlaylistId,
  extractYouTubeVideoId,
} from "../../utils/courseitHelpers";

interface CourseGeneratorModalProps {
  open: boolean;
  youtubeApiKey: string;
  onClose: () => void;
  onCourseCreated: (course: CourseItem) => void;
}

interface PlacementQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  lessonIndex: number;
}

const PROGRESS_STEPS = [
  "Parsing source",
  "Chunking chapters",
  "Drafting study notes",
  "Building quizzes & cards",
  "Saving course",
];

export function CourseGeneratorModal({
  open,
  youtubeApiKey,
  onClose,
  onCourseCreated,
}: CourseGeneratorModalProps) {
  const [mode, setMode] = useState<"url" | "playlist" | "transcript">("url");
  const [urlInput, setUrlInput] = useState("");
  const [playlistInput, setPlaylistInput] = useState("");
  const [playlistManualLines, setPlaylistManualLines] = useState("");
  const [transcriptInput, setTranscriptInput] = useState("");
  const [titleHint, setTitleHint] = useState("");

  const [pacing, setPacing] = useState<DailyPacingMinutes>(60);
  const [level, setLevel] = useState<CourseLevel>("Beginner");
  const [outputLang, setOutputLang] = useState<CourseOutputLanguage>("en");
  const [runPlacement, setRunPlacement] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");

  // Optional Placement Test state
  const [pendingCourse, setPendingCourse] = useState<CourseItem | null>(null);
  const [placementQs, setPlacementQs] = useState<PlacementQuestion[]>([]);
  const [placementAnswers, setPlacementAnswers] = useState<Record<number, number>>({});

  if (!open) return null;

  const resetForm = () => {
    setIsGenerating(false);
    setStepIndex(0);
    setErrorMsg("");
    setPendingCourse(null);
    setPlacementQs([]);
    setPlacementAnswers({});
  };

  const handleGenerate = async () => {
    setErrorMsg("");
    let videoId = "";
    let playlistItems: string[] = [];

    if (mode === "url") {
      const parsedId = extractYouTubeVideoId(urlInput);
      if (!parsedId) {
        setErrorMsg("Enter a valid public YouTube video link (watch, youtu.be, shorts, or embed).");
        return;
      }
      videoId = parsedId;
    } else if (mode === "playlist") {
      const lines = playlistManualLines
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const pid = extractPlaylistId(playlistInput);
      if (pid && lines.length === 0) {
        if (!youtubeApiKey) {
          setErrorMsg(
            "To fetch playlist items directly, add a YouTube Data API v3 key in Settings — or paste video titles/URLs line-by-line below."
          );
          return;
        }
        setIsGenerating(true);
        setStepIndex(0);
        try {
          const pRes = await fetch("/api/youtube/playlist", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ playlistId: pid, youtubeApiKey }),
          });
          const pData = await pRes.json();
          if (!pRes.ok) throw new Error(pData.error || "Could not load playlist.");
          playlistItems = (pData.videos || []).map((v: { title: string }) => v.title);
        } catch (err) {
          setIsGenerating(false);
          setErrorMsg(err instanceof Error ? err.message : "Playlist lookup failed.");
          return;
        }
      } else if (lines.length > 0) {
        playlistItems = lines;
      } else {
        setErrorMsg("Paste a YouTube playlist URL or enter at least one video title/link line-by-line.");
        return;
      }
    } else if (transcriptInput.trim().length < 40) {
      setErrorMsg("Paste at least a short transcript, SRT snippet, or study notes (40+ characters).");
      return;
    }

    setIsGenerating(true);
    setStepIndex(0);
    const ticker = window.setInterval(() => {
      setStepIndex((s) => (s < PROGRESS_STEPS.length - 2 ? s + 1 : s));
    }, 1500);

    try {
      const res = await fetch("/api/course/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          videoId,
          titleHint: titleHint.trim(),
          transcript: transcriptInput.trim(),
          playlistItems,
          pacingMinutes: pacing,
          level,
          outputLanguage: outputLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Course generation failed.");

      const createdCourse = data.course as CourseItem;
      setStepIndex(PROGRESS_STEPS.length - 1);

      if (runPlacement) {
        try {
          const plRes = await fetch("/api/placement/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              courseTitle: createdCourse.courseTitle,
              lessonTitles: createdCourse.lessons.map((l) => l.title),
            }),
          });
          const plData = await plRes.json();
          if (plRes.ok && Array.isArray(plData.questions) && plData.questions.length > 0) {
            window.clearInterval(ticker);
            setPendingCourse(createdCourse);
            setPlacementQs(plData.questions);
            setIsGenerating(false);
            return;
          }
        } catch {
          // If placement generation fails, save course cleanly without blocking user
        }
      }

      window.clearInterval(ticker);
      onCourseCreated(createdCourse);
      resetForm();
      onClose();
    } catch (err) {
      window.clearInterval(ticker);
      setIsGenerating(false);
      setErrorMsg(err instanceof Error ? err.message : "Could not generate course. Please retry.");
    }
  };

  const handleFinishPlacement = () => {
    if (!pendingCourse) return;
    const updatedLessons = pendingCourse.lessons.map((lesson, idx) => {
      const matching = placementQs
        .map((q, qi) => ({ q, qi }))
        .filter(({ q }) => q.lessonIndex === idx);
      if (matching.length === 0) return lesson;
      const allRight = matching.every(
        ({ q, qi }) => placementAnswers[qi] === q.correctIndex
      );
      return {
        ...lesson,
        optionalReview: allRight,
        weakModuleFlag: !allRight,
      };
    });
    onCourseCreated({ ...pendingCourse, lessons: updatedLessons });
    resetForm();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Create new course"
        className="w-full sm:max-w-xl max-h-[92vh] bg-[#F7F6F0] dark:bg-[#141612] border border-[#E5E4DC] dark:border-[#2E3328] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="px-5 py-4 bg-white dark:bg-[#1D201A] border-b border-[#E5E4DC] dark:border-[#2E3328] flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#1E2019] dark:text-[#F2F2EC]">
              {pendingCourse ? "2-Minute Placement Check" : "Create AI Course"}
            </h2>
            <p className="text-xs text-[#626656] dark:text-[#A5AA98]">
              {pendingCourse
                ? "Quick diagnostic to highlight priority lessons."
                : "Turn a YouTube link, playlist, or transcript into structured lessons."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              resetForm();
              onClose();
            }}
            aria-label="Close course generator"
            className="w-11 h-11 rounded-full hover:bg-[#EEF0E5] dark:hover:bg-[#252A20] flex items-center justify-center text-[#1E2019] dark:text-[#F2F2EC]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 pb-safe">
          {pendingCourse ? (
            <div className="space-y-4">
              {placementQs.map((q, qi) => (
                <div
                  key={qi}
                  className="bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] rounded-2xl p-4 space-y-2.5"
                >
                  <p className="text-sm font-bold text-[#1E2019] dark:text-[#F2F2EC]">
                    {qi + 1}. {q.question}
                  </p>
                  <div className="grid gap-2">
                    {q.options.map((opt, oi) => {
                      const picked = placementAnswers[qi] === oi;
                      return (
                        <button
                          key={oi}
                          type="button"
                          onClick={() =>
                            setPlacementAnswers((prev) => ({ ...prev, [qi]: oi }))
                          }
                          className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-left text-xs sm:text-sm font-medium transition ${
                            picked
                              ? "bg-[#E8EDD9] border-[#4E5E2A] text-[#3F4C22] dark:bg-[#252A20] dark:border-[#8FA553] dark:text-[#E8EDD9]"
                              : "bg-[#F7F6F0] dark:bg-[#141612] border-[#E5E4DC] dark:border-[#2E3328] text-[#1E2019] dark:text-[#F2F2EC]"
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={handleFinishPlacement}
                className="w-full min-h-[48px] rounded-full bg-[#4E5E2A] hover:bg-[#3F4C22] text-white text-sm font-bold"
              >
                Save personalized course
              </button>
            </div>
          ) : isGenerating ? (
            <div className="py-8 space-y-5">
              <div className="flex flex-col items-center text-center gap-2">
                <Loader2 className="w-10 h-10 text-[#4E5E2A] dark:text-[#8FA553] animate-spin" />
                <p className="text-base font-bold text-[#1E2019] dark:text-[#F2F2EC]">
                  Building your course…
                </p>
              </div>
              <div className="max-w-xs mx-auto space-y-2.5">
                {PROGRESS_STEPS.map((label, idx) => (
                  <div
                    key={label}
                    className={`flex items-center gap-2.5 text-sm ${
                      idx <= stepIndex
                        ? "text-[#3F4C22] dark:text-[#8FA553] font-semibold"
                        : "text-[#626656]/60 dark:text-[#A5AA98]/50"
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${
                        idx < stepIndex
                          ? "opacity-100"
                          : idx === stepIndex
                            ? "animate-pulse"
                            : "opacity-30"
                      }`}
                    />
                    {label}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              {/* 3 Ingestion Tabs */}
              <div className="grid grid-cols-3 gap-1.5 bg-[#EEF0E5] dark:bg-[#252A20] p-1 rounded-2xl">
                {(
                  [
                    { id: "url", label: "Video URL", icon: Link2 },
                    { id: "playlist", label: "Playlist", icon: ListVideo },
                    { id: "transcript", label: "Transcript", icon: FileText },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setMode(id);
                      setErrorMsg("");
                    }}
                    className={`min-h-[44px] px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                      mode === id
                        ? "bg-white dark:bg-[#1D201A] text-[#4E5E2A] dark:text-[#8FA553] shadow-sm"
                        : "text-[#626656] dark:text-[#A5AA98]"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                ))}
              </div>

              {mode === "url" && (
                <div className="space-y-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-bold text-[#1E2019] dark:text-[#F2F2EC]">
                      Public YouTube Video URL
                    </span>
                    <input
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full min-h-[46px] rounded-2xl bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] px-3.5 text-sm text-[#1E2019] dark:text-[#F2F2EC]"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-bold text-[#1E2019] dark:text-[#F2F2EC]">
                      Optional Topic / Title Hint
                    </span>
                    <input
                      type="text"
                      value={titleHint}
                      onChange={(e) => setTitleHint(e.target.value)}
                      placeholder="e.g., Crash course on system design"
                      className="w-full min-h-[46px] rounded-2xl bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] px-3.5 text-sm text-[#1E2019] dark:text-[#F2F2EC]"
                    />
                  </label>
                </div>
              )}

              {mode === "playlist" && (
                <div className="space-y-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-bold text-[#1E2019] dark:text-[#F2F2EC]">
                      Playlist URL (optional API key in Settings)
                    </span>
                    <input
                      type="url"
                      value={playlistInput}
                      onChange={(e) => setPlaylistInput(e.target.value)}
                      placeholder="https://www.youtube.com/playlist?list=..."
                      className="w-full min-h-[46px] rounded-2xl bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] px-3.5 text-sm text-[#1E2019] dark:text-[#F2F2EC]"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-bold text-[#1E2019] dark:text-[#F2F2EC]">
                      Or paste video titles / links (one per line)
                    </span>
                    <textarea
                      rows={4}
                      value={playlistManualLines}
                      onChange={(e) => setPlaylistManualLines(e.target.value)}
                      placeholder={"1. Introduction to Vectors\n2. Matrix Multiplication\n3. Eigenvalues Explained"}
                      className="w-full rounded-2xl bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] p-3.5 text-sm text-[#1E2019] dark:text-[#F2F2EC]"
                    />
                  </label>
                </div>
              )}

              {mode === "transcript" && (
                <div className="space-y-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-bold text-[#1E2019] dark:text-[#F2F2EC]">
                      Course Title
                    </span>
                    <input
                      type="text"
                      value={titleHint}
                      onChange={(e) => setTitleHint(e.target.value)}
                      placeholder="e.g., Microeconomics Lecture Notes"
                      className="w-full min-h-[46px] rounded-2xl bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] px-3.5 text-sm text-[#1E2019] dark:text-[#F2F2EC]"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-bold text-[#1E2019] dark:text-[#F2F2EC]">
                      Paste Transcript / SRT / Study Notes
                    </span>
                    <textarea
                      rows={5}
                      value={transcriptInput}
                      onChange={(e) => setTranscriptInput(e.target.value)}
                      placeholder="Paste raw captions, SRT text, or lecture notes here..."
                      className="w-full rounded-2xl bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] p-3.5 text-sm text-[#1E2019] dark:text-[#F2F2EC]"
                    />
                  </label>
                </div>
              )}

              {/* Pacing, Level, Language */}
              <div className="space-y-3.5">
                <div>
                  <p className="text-xs font-bold text-[#1E2019] dark:text-[#F2F2EC] mb-1.5">
                    Daily Pacing
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {([30, 60, 90, 120] as DailyPacingMinutes[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPacing(m)}
                        className={`min-h-[44px] rounded-xl border text-xs font-bold transition ${
                          pacing === m
                            ? "bg-[#4E5E2A] border-[#4E5E2A] text-white dark:bg-[#8FA553] dark:text-[#141612]"
                            : "bg-white dark:bg-[#1D201A] border-[#E5E4DC] dark:border-[#2E3328] text-[#1E2019] dark:text-[#F2F2EC]"
                        }`}
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-bold text-[#1E2019] dark:text-[#F2F2EC] mb-1.5">
                    Difficulty Level
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {(["Beginner", "Intermediate", "Advanced"] as CourseLevel[]).map((lv) => (
                      <button
                        key={lv}
                        type="button"
                        onClick={() => setLevel(lv)}
                        className={`min-h-[44px] rounded-xl border text-xs font-bold transition ${
                          level === lv
                            ? "bg-[#4E5E2A] border-[#4E5E2A] text-white dark:bg-[#8FA553] dark:text-[#141612]"
                            : "bg-white dark:bg-[#1D201A] border-[#E5E4DC] dark:border-[#2E3328] text-[#1E2019] dark:text-[#F2F2EC]"
                        }`}
                      >
                        {lv}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-bold text-[#1E2019] dark:text-[#F2F2EC] mb-1.5">
                    Output Language
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {(
                      [
                        { id: "en", label: "English" },
                        { id: "te", label: "Telugu" },
                        { id: "hi", label: "Hindi" },
                        { id: "bilingual", label: "Bilingual" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setOutputLang(opt.id)}
                        className={`min-h-[44px] rounded-xl border text-xs font-bold transition ${
                          outputLang === opt.id
                            ? "bg-[#4E5E2A] border-[#4E5E2A] text-white dark:bg-[#8FA553] dark:text-[#141612]"
                            : "bg-white dark:bg-[#1D201A] border-[#E5E4DC] dark:border-[#2E3328] text-[#1E2019] dark:text-[#F2F2EC]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between gap-3 bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] rounded-2xl p-3.5 cursor-pointer">
                  <div>
                    <p className="text-sm font-semibold text-[#1E2019] dark:text-[#F2F2EC]">
                      Include 2-Minute Placement Test
                    </p>
                    <p className="text-xs text-[#626656] dark:text-[#A5AA98]">
                      Marks mastered lessons optional and weak areas priority focus.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={runPlacement}
                    onChange={(e) => setRunPlacement(e.target.checked)}
                    className="w-5 h-5 accent-[#4E5E2A] shrink-0"
                  />
                </label>
              </div>

              {errorMsg && (
                <div className="rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 px-4 py-3 text-xs font-medium text-red-700 dark:text-red-300">
                  {errorMsg}
                </div>
              )}

              <button
                type="button"
                onClick={() => void handleGenerate()}
                className="w-full min-h-[50px] rounded-full bg-[#4E5E2A] hover:bg-[#3F4C22] dark:bg-[#8FA553] dark:hover:bg-[#7f9447] text-white dark:text-[#141612] text-sm font-bold inline-flex items-center justify-center gap-2 transition shadow-sm"
              >
                <Sparkles className="w-4 h-4" />
                Generate Course
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
