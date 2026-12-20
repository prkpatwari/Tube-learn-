import { useEffect, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import type { LanguageMode } from "../types";

interface ReadAloudButtonProps {
  text: string;
  languageMode: LanguageMode;
  label?: string;
  stopLabel?: string;
  variant?: "default" | "subtle";
  onNotify?: (message: string, tone?: "info" | "success" | "warning" | "error") => void;
}

/**
 * Hands-free browser speech synthesis ("Read aloud") control for lesson summaries,
 * study notes, and highlighted text selections.
 */
export function ReadAloudButton({
  text,
  languageMode,
  label = "Read aloud",
  stopLabel = "Stop reading",
  variant = "default",
  onNotify,
}: ReadAloudButtonProps) {
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [text]);

  const handleToggle = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      onNotify?.("Read aloud is not supported in this browser.", "warning");
      return;
    }

    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }

    const clean = text.trim();
    if (!clean) {
      onNotify?.("No lesson text available to read aloud yet.", "info");
      return;
    }

    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = languageMode === "TE" ? "te-IN" : "en-US";
    utterance.rate = 0.98;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);

    setSpeaking(true);
    synth.speak(utterance);
  };

  const baseClass =
    variant === "subtle"
      ? speaking
        ? "border-[#0369A1]/40 dark:border-sky-500/40 bg-sky-50 dark:bg-sky-950/40 text-[#0369A1] dark:text-sky-300"
        : "border-slate-200 dark:border-slate-700 bg-transparent text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
      : speaking
        ? "border-[#0369A1] dark:border-sky-400 bg-sky-50 dark:bg-sky-950/50 text-[#0369A1] dark:text-sky-300"
        : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800";

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={speaking}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${baseClass}`}
    >
      {speaking ? (
        <>
          <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
          {stopLabel}
        </>
      ) : (
        <>
          <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
          {label}
        </>
      )}
    </button>
  );
}
