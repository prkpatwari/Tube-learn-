import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Captions,
  Globe,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  X,
} from "lucide-react";
import type { Course, VerificationResult } from "../types";
import {
  evaluateStrictCcByGate,
  formatTimestamp,
  parseYouTubeUrl,
} from "../utils/youtube";
import { LicenseBadge } from "./LicenseBadge";

interface VerifyUrlModalProps {
  isOpen: boolean;
  courses: Course[];
  defaultCourseId?: string;
  defaultModuleId?: string;
  replaceLessonId?: string | null;
  youtubeApiKey: string;
  strictCcByOnly: boolean;
  onToggleStrictCcBy: (val: boolean) => void;
  onClose: () => void;
  onAddVerifiedLesson: (params: {
    courseId: string;
    moduleId: string;
    replaceLessonId: string | null;
    result: VerificationResult;
    titleOverride: string;
  }) => void;
}

export function VerifyUrlModal({
  isOpen,
  courses,
  defaultCourseId,
  defaultModuleId,
  replaceLessonId = null,
  youtubeApiKey,
  strictCcByOnly,
  onToggleStrictCcBy,
  onClose,
  onAddVerifiedLesson,
}: VerifyUrlModalProps) {
  const [urlInput, setUrlInput] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState(
    defaultCourseId || courses[0]?.id || ""
  );
  const [selectedModuleId, setSelectedModuleId] = useState(defaultModuleId || "");
  const [titleOverride, setTitleOverride] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [thumbFailed, setThumbFailed] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const cId = defaultCourseId || courses[0]?.id || "";
    setSelectedCourseId(cId);
    const course = courses.find((c) => c.id === cId);
    const mId = defaultModuleId || course?.modules[0]?.id || "";
    setSelectedModuleId(mId);
    setUrlInput("");
    setTitleOverride("");
    setErrorMsg("");
    setResult(null);
    setThumbFailed(false);
  }, [isOpen, defaultCourseId, defaultModuleId, courses]);

  const activeCourse = courses.find((c) => c.id === selectedCourseId);
  useEffect(() => {
    if (!activeCourse) return;
    if (!activeCourse.modules.some((m) => m.id === selectedModuleId)) {
      setSelectedModuleId(activeCourse.modules[0]?.id || "");
    }
  }, [activeCourse, selectedModuleId]);

  if (!isOpen) return null;

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setResult(null);
    setThumbFailed(false);

    const parsed = parseYouTubeUrl(urlInput);
    if (!parsed.ok) {
      setErrorMsg(parsed.error);
      return;
    }

    setIsVerifying(true);
    try {
      const response = await fetch("/api/youtube/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId: parsed.videoId,
          youtubeApiKey: youtubeApiKey.trim() || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setErrorMsg(
          data?.error ||
            "Could not verify this video. Please check the URL and try again."
        );
        return;
      }
      setResult(data as VerificationResult);
      setTitleOverride((data as VerificationResult).title);
    } catch {
      setErrorMsg(
        "Network error while contacting the verification service. Please try again."
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const gateDecision = result
    ? evaluateStrictCcByGate(result, strictCcByOnly)
    : null;

  const handleAdd = () => {
    if (!result || !gateDecision?.allowed || !selectedCourseId || !selectedModuleId) {
      return;
    }
    onAddVerifiedLesson({
      courseId: selectedCourseId,
      moduleId: selectedModuleId,
      replaceLessonId,
      result,
      titleOverride: titleOverride.trim() || result.title,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-[2px] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="verify-modal-title"
    >
      <div className="w-full max-w-2xl my-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2
              id="verify-modal-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Add URL / Verify Access
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Pre-flight license, embeddability, privacy, and restriction check before entering your course.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close verify URL modal"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto pane-scroll">
          {/* Strict CC-BY Toggle inside modal */}
          <div className="flex items-center justify-between gap-4 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Strict CC-BY Only
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {strictCcByOnly
                  ? "ON — Blocks Standard License and unverified videos."
                  : "OFF — Allows embeddable Standard or unverified videos with stream-only reminders."}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={strictCcByOnly}
              aria-label="Toggle Strict CC-BY Only"
              onClick={() => onToggleStrictCcBy(!strictCcByOnly)}
              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                strictCcByOnly
                  ? "bg-[#0369A1] dark:bg-sky-500"
                  : "bg-slate-300 dark:bg-slate-700"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  strictCcByOnly ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* URL Verification Form */}
          <form onSubmit={handleVerify} className="space-y-3">
            <label
              htmlFor="youtube-url-input"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              Public YouTube Video URL
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="youtube-url-input"
                type="text"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  if (errorMsg) setErrorMsg("");
                }}
                placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600/40 focus:border-sky-600"
                autoFocus
              />
              <button
                type="submit"
                disabled={isVerifying}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#0369A1] hover:bg-[#0284C7] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                {isVerifying && (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                )}
                {isVerifying ? "Checking..." : "Verify Access"}
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Active check tier:{" "}
              {youtubeApiKey.trim()
                ? "Tier A (YouTube Data API v3)"
                : "Tier B (Zero-Key oEmbed Fallback — add an optional YouTube Data API v3 key in Settings to verify CC-BY)"}
            </p>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-sm text-red-700 dark:text-red-300"
              >
                <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}
          </form>

          {/* Target Course / Module Selection */}
          {courses.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="target-course-select"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Target Course
                </label>
                <select
                  id="target-course-select"
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="target-module-select"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Target Module
                </label>
                <select
                  id="target-module-select"
                  value={selectedModuleId}
                  onChange={(e) => setSelectedModuleId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {(activeCourse?.modules || []).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Verification Result Report */}
          {result && gateDecision && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-4">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="w-full sm:w-44 aspect-video rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0">
                  {result.thumbnailUrl && !thumbFailed ? (
                    <img
                      src={result.thumbnailUrl}
                      alt={result.title}
                      referrerPolicy="no-referrer"
                      onError={() => setThumbFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">
                      Video {result.videoId}
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    {result.tier === "data_api" ? "Tier A · Data API v3" : "Tier B · oEmbed"}
                    {result.durationSeconds > 0 && (
                      <> · {formatTimestamp(result.durationSeconds)}</>
                    )}
                    {" · "}ID: {result.videoId}
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    {result.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Channel: <span className="font-medium text-slate-800 dark:text-slate-200">{result.channelName}</span>
                  </p>
                  <div className="pt-1 flex flex-wrap gap-x-4 gap-y-1.5">
                    <LicenseBadge
                      status={result.licenseStatus}
                      embeddable={result.embeddable}
                    />
                    {result.embeddable ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        Embeddable
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 dark:text-red-400">
                        <ShieldOff className="w-3.5 h-3.5" aria-hidden="true" />
                        Not Embeddable
                      </span>
                    )}
                    {result.privacyStatus !== "public" && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 dark:text-red-400">
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        Privacy: {result.privacyStatus}
                      </span>
                    )}
                    {result.captionsAvailable !== null && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                        <Captions className="w-3.5 h-3.5" aria-hidden="true" />
                        {result.captionsAvailable ? "Captions Available" : "No Listed Captions"}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Warnings */}
              {result.tierNotice && (
                <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-lg px-3 py-2">
                  {result.tierNotice}
                </p>
              )}

              {result.regionRestriction && (
                <p className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-lg px-3 py-2">
                  <Globe className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>
                    Region restriction detected:{" "}
                    {result.regionRestriction.blocked?.length
                      ? `Blocked in ${result.regionRestriction.blocked.join(", ")}.`
                      : result.regionRestriction.allowed?.length
                        ? `Allowed only in ${result.regionRestriction.allowed.join(", ")}.`
                        : "Check country availability."}
                  </span>
                </p>
              )}

              {result.ageRestricted && (
                <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-lg px-3 py-2">
                  Content rating notice: Marked as age-restricted ({result.ytRating || "ytRating"}).
                </p>
              )}

              {/* Lesson Title Override */}
              <div>
                <label
                  htmlFor="lesson-title-override"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Lesson Title in Course
                </label>
                <input
                  id="lesson-title-override"
                  type="text"
                  value={titleOverride}
                  onChange={(e) => setTitleOverride(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>

              {/* Gate Decision */}
              {!gateDecision.allowed ? (
                <div
                  role="alert"
                  className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-sm text-red-800 dark:text-red-300 space-y-1"
                >
                  <p className="font-semibold">Blocked by Pre-Flight Gate</p>
                  <ul className="list-disc pl-5 text-xs space-y-0.5">
                    {gateDecision.reasons.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-800 dark:text-emerald-300">
                  Ready to add to course. License status recorded as{" "}
                  <span className="font-semibold">{gateDecision.badgeLabel}</span>.
                  {result.licenseStatus !== "creativeCommon" &&
                    " (Reminder: stream-only embed — do not assume copyright-free reuse.)"}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!gateDecision.allowed || !selectedCourseId || !selectedModuleId}
                  onClick={handleAdd}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-[#0369A1] hover:bg-[#0284C7] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                >
                  {replaceLessonId
                    ? "Replace Slot with Verified Lesson"
                    : "Add Verified Lesson"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
