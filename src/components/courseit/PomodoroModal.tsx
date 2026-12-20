import { Pause, Play, RotateCcw, Timer, X } from "lucide-react";
import { formatMMSSPadded } from "../../utils/courseitHelpers";

interface PomodoroModalProps {
  open: boolean;
  mode: "focus" | "break";
  running: boolean;
  secondsLeft: number;
  onClose: () => void;
  onToggleRun: () => void;
  onReset: () => void;
  onSwitchMode: (mode: "focus" | "break") => void;
}

export function PomodoroModal({
  open,
  mode,
  running,
  secondsLeft,
  onClose,
  onToggleRun,
  onReset,
  onSwitchMode,
}: PomodoroModalProps) {
  if (!open) return null;

  const totalSec = mode === "focus" ? 25 * 60 : 5 * 60;
  const pct = Math.min(100, Math.max(0, ((totalSec - secondsLeft) / totalSec) * 100));

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pomodoro Focus Timer"
        className="w-full sm:max-w-sm bg-[#F7F6F0] dark:bg-[#141612] border border-[#E5E4DC] dark:border-[#2E3328] rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl"
      >
        <div className="px-5 py-4 bg-white dark:bg-[#1D201A] border-b border-[#E5E4DC] dark:border-[#2E3328] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Timer className="w-5 h-5 text-[#4E5E2A] dark:text-[#8FA553]" />
            <h2 className="text-base font-bold text-[#1E2019] dark:text-[#F2F2EC]">
              Focus Timer
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close focus timer"
            className="w-10 h-10 rounded-full hover:bg-[#EEF0E5] dark:hover:bg-[#252A20] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 text-center space-y-5 pb-safe">
          <div className="inline-flex rounded-full bg-[#EEF0E5] dark:bg-[#252A20] p-1">
            {(["focus", "break"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onSwitchMode(m)}
                className={`min-h-[38px] px-4 rounded-full text-xs font-bold transition ${
                  mode === m
                    ? "bg-[#4E5E2A] dark:bg-[#8FA553] text-white dark:text-[#141612]"
                    : "text-[#626656] dark:text-[#A5AA98]"
                }`}
              >
                {m === "focus" ? "25m Focus" : "5m Break"}
              </button>
            ))}
          </div>

          <div className="relative w-44 h-44 mx-auto flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke="currentColor"
                strokeWidth="8"
                className="text-[#EEF0E5] dark:text-[#252A20]"
              />
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke="currentColor"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 52}
                strokeDashoffset={2 * Math.PI * 52 * (1 - pct / 100)}
                className="text-[#4E5E2A] dark:text-[#8FA553] transition-all duration-300"
              />
            </svg>
            <span className="absolute text-4xl font-extrabold tabular-nums text-[#1E2019] dark:text-[#F2F2EC]">
              {formatMMSSPadded(secondsLeft)}
            </span>
          </div>

          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onToggleRun}
              className="min-h-[48px] px-7 rounded-full bg-[#4E5E2A] hover:bg-[#3F4C22] dark:bg-[#8FA553] text-white dark:text-[#141612] text-sm font-bold inline-flex items-center gap-2"
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {running ? "Pause" : "Start"}
            </button>
            <button
              type="button"
              onClick={onReset}
              aria-label="Reset timer"
              className="w-12 h-12 rounded-full bg-[#EEF0E5] dark:bg-[#252A20] text-[#1E2019] dark:text-[#F2F2EC] flex items-center justify-center"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
