import {
  AudioLines,
  Bell,
  GraduationCap,
  Moon,
  Sun,
  Timer,
} from "lucide-react";
import { formatMMSSPadded, getChannelInitials } from "../../utils/courseitHelpers";

interface TopHeaderProps {
  learnerName: string;
  dueFlashcardsCount: number;
  darkMode: boolean;
  pomodoroRunning: boolean;
  pomodoroSecondsLeft: number;
  pomodoroMode: "focus" | "break";
  onGoHome: () => void;
  onOpenTutor: () => void;
  onOpenPomodoro: () => void;
  onToggleDarkMode: () => void;
  onOpenNotifications: () => void;
  onOpenSettings: () => void;
}

export function TopHeader({
  learnerName,
  dueFlashcardsCount,
  darkMode,
  pomodoroRunning,
  pomodoroSecondsLeft,
  pomodoroMode,
  onGoHome,
  onOpenTutor,
  onOpenPomodoro,
  onToggleDarkMode,
  onOpenNotifications,
  onOpenSettings,
}: TopHeaderProps) {
  const initials = getChannelInitials(learnerName || "CV");

  return (
    <header className="sticky top-0 z-30 bg-[#F7F6F0]/95 dark:bg-[#141612]/95 backdrop-blur-md border-b border-[#E5E4DC] dark:border-[#2E3328] pt-safe">
      <div className="max-w-5xl mx-auto px-3 sm:px-5 h-16 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onGoHome}
          aria-label="Tube Learn Home"
          className="flex items-center gap-2 min-h-[44px] shrink-0 text-left"
        >
          <span className="w-9 h-9 rounded-xl bg-[#EEF0E5] dark:bg-[#252A20] text-[#1E2019] dark:text-[#8FA553] flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" strokeWidth={2.2} />
          </span>
          <span className="text-[17px] font-bold tracking-tight text-[#1E2019] dark:text-[#F2F2EC] whitespace-nowrap">
            Tube<span className="text-[#4E5E2A] dark:text-[#8FA553] ml-0.5">Learn</span>
          </span>
        </button>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenTutor}
            aria-label="Open Voice AI Tutor"
            title="Voice AI Tutor"
            className="min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-full bg-[#4E5E2A] hover:bg-[#3F4C22] dark:bg-[#8FA553] dark:hover:bg-[#7f9447] text-white dark:text-[#141612] flex items-center justify-center gap-1.5 text-xs font-semibold transition whitespace-nowrap"
          >
            <AudioLines className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Voice Tutor</span>
          </button>

          <button
            type="button"
            onClick={onOpenPomodoro}
            aria-label="Open Pomodoro Focus Timer"
            title="Focus Timer"
            className={`min-h-[44px] px-2.5 sm:px-3 rounded-full border text-xs font-semibold flex items-center gap-1 transition whitespace-nowrap ${
              pomodoroRunning
                ? "bg-[#E8EDD9] border-[#4E5E2A]/40 text-[#3F4C22] dark:bg-[#252A20] dark:border-[#8FA553]/50 dark:text-[#8FA553]"
                : "bg-white border-[#E5E4DC] text-[#1E2019] hover:bg-[#EEF0E5] dark:bg-[#1D201A] dark:border-[#2E3328] dark:text-[#F2F2EC]"
            }`}
          >
            <Timer className="w-4 h-4 shrink-0" />
            <span className="tabular-nums hidden sm:inline">
              {pomodoroRunning
                ? `${pomodoroMode === "break" ? "Break " : ""}${formatMMSSPadded(pomodoroSecondsLeft)}`
                : "25:00"}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            title={darkMode ? "Light mode" : "Dark mode"}
            className="min-h-[44px] min-w-[44px] rounded-full text-[#1E2019] dark:text-[#F2F2EC] hover:bg-[#EEF0E5] dark:hover:bg-[#252A20] flex items-center justify-center transition"
          >
            {darkMode ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={`Spaced repetition flashcards due: ${dueFlashcardsCount}`}
            title="Flashcards due"
            className="relative min-h-[44px] min-w-[44px] rounded-full text-[#1E2019] dark:text-[#F2F2EC] hover:bg-[#EEF0E5] dark:hover:bg-[#252A20] flex items-center justify-center transition"
          >
            <Bell className="w-[19px] h-[19px]" />
            {dueFlashcardsCount > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#4E5E2A] dark:bg-[#8FA553] text-white dark:text-[#141612] text-[10px] font-bold flex items-center justify-center tabular-nums leading-none border-2 border-[#F7F6F0] dark:border-[#141612]">
                {dueFlashcardsCount > 99 ? "99+" : dueFlashcardsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open Settings and Profile"
            title="Settings & Profile"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <span className="w-9 h-9 rounded-full bg-[#E8EDD9] dark:bg-[#2E3624] border border-[#4E5E2A]/25 dark:border-[#8FA553]/40 text-[#3F4C22] dark:text-[#E8EDD9] text-xs font-bold flex items-center justify-center">
              {initials}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
