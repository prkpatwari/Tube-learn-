import { useEffect, useState } from "react";
import { BookmarkPlus, Copy, Square, Volume2 } from "lucide-react";
import type { LanguageMode } from "../types";

interface SelectionReadBarProps {
  containerId: string;
  languageMode: LanguageMode;
  onSaveAsNote: (text: string) => void;
  onCopyText: (text: string, label: string) => void;
  onNotify: (message: string, tone?: "info" | "success" | "warning" | "error") => void;
}

/**
 * Lightweight selection toolbar appearing when text is highlighted inside the lesson
 * workspace so learners can Read aloud, Copy, or Save the highlight as a timestamped note.
 */
export function SelectionReadBar({
  containerId,
  languageMode,
  onSaveAsNote,
  onCopyText,
  onNotify,
}: SelectionReadBarProps) {
  const [selectedText, setSelectedText] = useState("");
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    const checkSelection = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) {
        setSelectedText("");
        return;
      }
      const text = sel.toString().trim();
      if (text.length < 3) {
        setSelectedText("");
        return;
      }
      const root = document.getElementById(containerId);
      const anchor = sel.anchorNode;
      if (root && anchor && root.contains(anchor)) {
        // Skip selections inside editable inputs/textareas
        const el =
          anchor.nodeType === Node.ELEMENT_NODE
            ? (anchor as HTMLElement)
            : anchor.parentElement;
        if (el?.closest("input, textarea, select")) {
          setSelectedText("");
          return;
        }
        setSelectedText(text.slice(0, 600));
      } else {
        setSelectedText("");
      }
    };

    document.addEventListener("selectionchange", checkSelection);
    return () => {
      document.removeEventListener("selectionchange", checkSelection);
    };
  }, [containerId]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (!selectedText && !speaking) return null;

  const handleReadAloud = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      onNotify("Read aloud is not supported in this browser.", "warning");
      return;
    }
    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(selectedText);
    utterance.lang = languageMode === "TE" ? "te-IN" : "en-US";
    utterance.rate = 0.98;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    synth.speak(utterance);
  };

  const handleCopy = () => {
    onCopyText(selectedText, "Copied selected text.");
    window.getSelection()?.removeAllRanges();
    setSelectedText("");
  };

  const handleNote = () => {
    onSaveAsNote(selectedText);
    window.getSelection()?.removeAllRanges();
    setSelectedText("");
  };

  return (
    <div
      role="toolbar"
      aria-label="Selected text actions"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center divide-x divide-slate-200 dark:divide-slate-700 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg overflow-hidden"
    >
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
      >
        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
        Copy
      </button>
      <button
        type="button"
        onClick={handleReadAloud}
        className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap ${
          speaking
            ? "bg-sky-50 dark:bg-sky-950/60 text-[#0369A1] dark:text-sky-300"
            : "text-[#0369A1] dark:text-sky-400 hover:bg-sky-50/70 dark:hover:bg-sky-950/40"
        }`}
      >
        {speaking ? (
          <>
            <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            Stop
          </>
        ) : (
          <>
            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
            Read aloud
          </>
        )}
      </button>
      <button
        type="button"
        onClick={handleNote}
        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
      >
        <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
        Save note
      </button>
    </div>
  );
}
