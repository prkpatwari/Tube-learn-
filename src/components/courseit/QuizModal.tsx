import { useState } from "react";
import {
  CheckCircle2,
  Play,
  RotateCcw,
  Trophy,
  X,
  XCircle,
} from "lucide-react";
import type { CourseLesson, QuizQuestionItem } from "../../types/courseit";
import { formatMMSSPadded } from "../../utils/courseitHelpers";

interface QuizModalProps {
  open: boolean;
  lesson: CourseLesson;
  onClose: () => void;
  onRewindTo: (timestampSec: number) => void;
  onFinishQuiz: (correct: number, total: number, percent: number) => void;
}

export function QuizModal({
  open,
  lesson,
  onClose,
  onRewindTo,
  onFinishQuiz,
}: QuizModalProps) {
  const [pool, setPool] = useState<QuizQuestionItem[]>(lesson.quizQuestions);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [missedIds, setMissedIds] = useState<string[]>([]);
  const [done, setDone] = useState(false);

  if (!open) return null;

  const activePool = pool.length > 0 ? pool : lesson.quizQuestions;
  const current = activePool[Math.min(index, activePool.length - 1)];

  const resetWithPool = (nextPool: QuizQuestionItem[]) => {
    setPool(nextPool);
    setIndex(0);
    setSelected(null);
    setCorrectCount(0);
    setMissedIds([]);
    setDone(false);
  };

  const handleSelectOption = (optIndex: number) => {
    if (selected !== null || !current) return;
    setSelected(optIndex);
    if (optIndex === current.correctIndex) {
      setCorrectCount((c) => c + 1);
    } else {
      setMissedIds((prev) => (prev.includes(current.id) ? prev : [...prev, current.id]));
    }
  };

  const handleNext = () => {
    if (index + 1 >= activePool.length) {
      const percent = Math.round((correctCount / Math.max(1, activePool.length)) * 100);
      setDone(true);
      onFinishQuiz(correctCount, activePool.length, percent);
    } else {
      setIndex((i) => i + 1);
      setSelected(null);
    }
  };

  const finalPercent = Math.round((correctCount / Math.max(1, activePool.length)) * 100);
  const missedQuestions = activePool.filter((q) => missedIds.includes(q.id));

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Quiz for ${lesson.title}`}
        className="w-full sm:max-w-lg max-h-[92vh] bg-[#F7F6F0] dark:bg-[#141612] border border-[#E5E4DC] dark:border-[#2E3328] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="px-5 py-4 bg-white dark:bg-[#1D201A] border-b border-[#E5E4DC] dark:border-[#2E3328] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-[#4E5E2A] dark:text-[#8FA553]">
              {done
                ? "Quiz Summary"
                : `Question ${Math.min(index + 1, activePool.length)} of ${activePool.length}`}
            </p>
            <h2 className="text-base font-bold text-[#1E2019] dark:text-[#F2F2EC] truncate">
              {lesson.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              resetWithPool(lesson.quizQuestions);
              onClose();
            }}
            aria-label="Close quiz"
            className="w-11 h-11 rounded-full hover:bg-[#EEF0E5] dark:hover:bg-[#252A20] flex items-center justify-center text-[#1E2019] dark:text-[#F2F2EC]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 pb-safe">
          {!current ? (
            <p className="text-sm text-[#626656] dark:text-[#A5AA98]">
              No quiz questions available for this lesson yet.
            </p>
          ) : done ? (
            <div className="text-center space-y-5 py-4">
              <div className="w-16 h-16 rounded-2xl bg-[#E8EDD9] dark:bg-[#252A20] text-[#4E5E2A] dark:text-[#8FA553] flex items-center justify-center mx-auto">
                <Trophy className="w-8 h-8" />
              </div>
              <div>
                <p className="text-3xl font-extrabold text-[#1E2019] dark:text-[#F2F2EC] tabular-nums">
                  {finalPercent}%
                </p>
                <p className="text-sm text-[#626656] dark:text-[#A5AA98] mt-1">
                  You answered {correctCount} of {activePool.length} questions correctly.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
                {missedQuestions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => resetWithPool(missedQuestions)}
                    className="min-h-[46px] px-5 rounded-full bg-[#4E5E2A] hover:bg-[#3F4C22] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Retry {missedQuestions.length} missed
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => resetWithPool(lesson.quizQuestions)}
                  className="min-h-[46px] px-5 rounded-full bg-[#EEF0E5] dark:bg-[#252A20] text-[#1E2019] dark:text-[#F2F2EC] text-sm font-semibold"
                >
                  Retake all
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetWithPool(lesson.quizQuestions);
                    onClose();
                  }}
                  className="min-h-[46px] px-5 rounded-full border border-[#E5E4DC] dark:border-[#2E3328] text-[#1E2019] dark:text-[#F2F2EC] text-sm font-semibold"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="w-full h-1.5 rounded-full bg-[#EEF0E5] dark:bg-[#252A20] overflow-hidden">
                <div
                  className="h-full bg-[#4E5E2A] dark:bg-[#8FA553] transition-all"
                  style={{
                    width: `${((index + (selected !== null ? 1 : 0)) / Math.max(1, activePool.length)) * 100}%`,
                  }}
                />
              </div>

              <h3 className="text-lg font-bold text-[#1E2019] dark:text-[#F2F2EC] leading-snug">
                {current.question}
              </h3>

              <div className="space-y-2.5">
                {current.options.map((opt, oi) => {
                  const isChosen = selected === oi;
                  const isRight = oi === current.correctIndex;
                  let style =
                    "bg-white dark:bg-[#1D201A] border-[#E5E4DC] dark:border-[#2E3328] text-[#1E2019] dark:text-[#F2F2EC] hover:border-[#4E5E2A]/45";
                  if (selected !== null) {
                    if (isRight) {
                      style =
                        "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-900 dark:text-emerald-200";
                    } else if (isChosen && !isRight) {
                      style =
                        "bg-red-50 dark:bg-red-950/50 border-red-400 text-red-900 dark:text-red-200";
                    } else {
                      style =
                        "bg-white/60 dark:bg-[#1D201A]/60 border-[#E5E4DC] dark:border-[#2E3328] text-[#626656] dark:text-[#A5AA98] opacity-70";
                    }
                  }
                  return (
                    <button
                      key={oi}
                      type="button"
                      disabled={selected !== null}
                      onClick={() => handleSelectOption(oi)}
                      className={`w-full min-h-[54px] p-3.5 rounded-2xl border text-left text-sm font-medium flex items-center justify-between gap-3 transition ${style}`}
                    >
                      <span>{opt}</span>
                      {selected !== null && isRight && (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      )}
                      {selected !== null && isChosen && !isRight && (
                        <XCircle className="w-5 h-5 text-red-500 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {selected !== null && (
                <div className="rounded-2xl bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] p-4 space-y-3">
                  <p className="text-sm text-[#1E2019] dark:text-[#F2F2EC] leading-relaxed">
                    {current.explanation}
                  </p>

                  {selected !== current.correctIndex && (
                    <button
                      type="button"
                      onClick={() => {
                        onRewindTo(current.timestampSec);
                        resetWithPool(lesson.quizQuestions);
                        onClose();
                      }}
                      className="min-h-[42px] px-4 rounded-full bg-[#4E5E2A] hover:bg-[#3F4C22] dark:bg-[#8FA553] text-white dark:text-[#141612] text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" fill="currentColor" />
                      Rewind to {formatMMSSPadded(current.timestampSec)} to review
                    </button>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleNext}
                      className="min-h-[44px] px-6 rounded-full bg-[#4E5E2A] hover:bg-[#3F4C22] dark:bg-[#8FA553] text-white dark:text-[#141612] text-sm font-semibold"
                    >
                      {index + 1 >= activePool.length ? "See results" : "Next question"}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
