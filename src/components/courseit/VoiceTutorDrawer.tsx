import { useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  Send,
  Square,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type {
  CourseItem,
  CourseLesson,
  StudyLanguage,
  TutorMessage,
  TutorState,
} from "../../types/courseit";
import {
  formatMMSS,
  makeUniqueId,
  parseVoiceShortcutCommand,
} from "../../utils/courseitHelpers";

interface SpeechRecInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecConstructor = new () => SpeechRecInstance;

function getSpeechRecConstructor(): SpeechRecConstructor | undefined {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecConstructor;
    webkitSpeechRecognition?: SpeechRecConstructor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition;
}

interface VoiceTutorDrawerProps {
  open: boolean;
  activeCourse: CourseItem | null;
  activeLesson: CourseLesson | null;
  currentTimeSec: number;
  defaultLanguage: StudyLanguage;
  ttsVoiceName: string;
  ttsRate: number;
  initialPrompt?: string | null;
  onClose: () => void;
  onTakeNote: (text: string) => void;
  onSeekTo: (seconds: number) => void;
  onNextLesson: () => void;
  onMarkComplete: () => void;
  onOpenQuiz: () => void;
  onChangeTtsRate: (rate: number) => void;
  onNotify: (msg: string) => void;
}

const TUTOR_LANG_OPTIONS: Array<{
  id: StudyLanguage;
  label: string;
  apiCode: "EN" | "TE" | "HI";
  bcp47: string;
}> = [
  { id: "en", label: "English", apiCode: "EN", bcp47: "en-US" },
  { id: "te", label: "తెలుగు", apiCode: "TE", bcp47: "te-IN" },
  { id: "hi", label: "हिन्दी", apiCode: "HI", bcp47: "hi-IN" },
];

const QUICK_CHIPS = [
  "Explain simply",
  "Quiz me",
  "Tell me in Telugu",
  "Take a note: key idea here",
  "Mark complete",
];

export function VoiceTutorDrawer({
  open,
  activeCourse,
  activeLesson,
  currentTimeSec,
  defaultLanguage,
  ttsVoiceName,
  ttsRate,
  initialPrompt,
  onClose,
  onTakeNote,
  onSeekTo,
  onNextLesson,
  onMarkComplete,
  onOpenQuiz,
  onChangeTtsRate,
  onNotify,
}: VoiceTutorDrawerProps) {
  const [tutorLang, setTutorLang] = useState<StudyLanguage>(defaultLanguage);
  const [tutorState, setTutorState] = useState<TutorState>("idle");
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [inputText, setInputText] = useState("");
  const [messages, setMessages] = useState<TutorMessage[]>([
    {
      id: "welcome-tutor",
      role: "assistant",
      text: "Hi! I am your Tube Learn Voice Tutor. Tap the orb to speak, or type a question. You can also say 'Quiz me', 'Take a note: ...', 'Jump to 02:10', or 'Mark complete'.",
      createdAt: new Date().toISOString(),
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<SpeechRecInstance | null>(null);
  const consumedPromptRef = useRef<string | null>(null);

  useEffect(() => {
    setTutorLang(defaultLanguage);
  }, [defaultLanguage]);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  useEffect(() => {
    if (open && initialPrompt && consumedPromptRef.current !== initialPrompt) {
      consumedPromptRef.current = initialPrompt;
      void handleSend(initialPrompt);
    }
    if (!open) {
      consumedPromptRef.current = null;
      stopSpeech();
      recRef.current?.stop();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialPrompt]);

  useEffect(() => {
    return () => {
      try {
        window.speechSynthesis?.cancel();
        recRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const stopSpeech = () => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setTutorState((prev) => (prev === "speaking" ? "idle" : prev));
  };

  const speakReply = (text: string, lang: StudyLanguage) => {
    if (!autoSpeak || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const meta = TUTOR_LANG_OPTIONS.find((l) => l.id === lang) || TUTOR_LANG_OPTIONS[0];
    const utter = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const saved = voices.find((v) => v.name === ttsVoiceName);
    const langMatch = voices.find((v) =>
      v.lang.toLowerCase().startsWith(meta.bcp47.slice(0, 2))
    );
    if (saved && lang === defaultLanguage) utter.voice = saved;
    else if (langMatch) utter.voice = langMatch;
    utter.lang = meta.bcp47;
    utter.rate = Math.min(1.5, Math.max(0.8, ttsRate));
    utter.onstart = () => setTutorState("speaking");
    utter.onend = () => setTutorState("idle");
    utter.onerror = () => setTutorState("idle");
    window.speechSynthesis.speak(utter);
  };

  const appendMessage = (msg: TutorMessage) => {
    setMessages((prev) => [...prev, msg]);
  };

  const handleSend = async (overrideText?: string) => {
    const raw = (overrideText ?? inputText).trim();
    if (!raw) return;
    if (!overrideText) setInputText("");

    appendMessage({
      id: makeUniqueId("usr"),
      role: "user",
      text: raw,
      createdAt: new Date().toISOString(),
    });

    // Check explicit client language switch phrase
    let targetLang = tutorLang;
    if (/telugu/i.test(raw)) {
      targetLang = "te";
      setTutorLang("te");
    } else if (/hindi/i.test(raw)) {
      targetLang = "hi";
      setTutorLang("hi");
    }

    // Check direct voice shortcut commands
    const shortcut = parseVoiceShortcutCommand(raw);
    if (shortcut) {
      let confirmText = "";
      let actionLabel = "";
      if (shortcut.type === "note") {
        onTakeNote(shortcut.text);
        confirmText = `Saved note at ${formatMMSS(currentTimeSec)}: "${shortcut.text}"`;
        actionLabel = "Pinned note";
      } else if (shortcut.type === "seek") {
        onSeekTo(shortcut.seconds);
        confirmText = `Jumped to ${formatMMSS(shortcut.seconds)}.`;
        actionLabel = "Seeked player";
      } else if (shortcut.type === "next") {
        onNextLesson();
        confirmText = "Moved to the next lesson.";
        actionLabel = "Next lesson";
      } else if (shortcut.type === "complete") {
        onMarkComplete();
        confirmText = "Marked this lesson as completed. Great progress!";
        actionLabel = "Lesson completed";
      } else if (shortcut.type === "quiz") {
        onOpenQuiz();
        confirmText = "Opening your chapter quiz now.";
        actionLabel = "Opened quiz";
      }
      appendMessage({
        id: makeUniqueId("ast"),
        role: "assistant",
        text: confirmText,
        actionNote: actionLabel,
        createdAt: new Date().toISOString(),
      });
      speakReply(confirmText, targetLang);
      return;
    }

    setTutorState("thinking");
    try {
      const langMeta =
        TUTOR_LANG_OPTIONS.find((l) => l.id === targetLang) || TUTOR_LANG_OPTIONS[0];
      const studySummary = activeLesson
        ? [
            activeLesson.studyNotes[targetLang]?.summary || activeLesson.studyNotes.en.summary,
            ...(activeLesson.studyNotes[targetLang]?.takeaways || activeLesson.keyTakeaways),
          ].join("\n- ")
        : "";

      const res = await fetch("/api/tutor/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: raw,
          language: langMeta.apiCode,
          strictGrounding: false,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          lessonContext: {
            courseTitle: activeCourse?.courseTitle || "Tube Learn",
            lessonTitle: activeLesson?.title || "",
            chapterSummary: activeLesson?.summary || "",
            transcript: studySummary,
            currentTimeSeconds: Math.floor(currentTimeSec),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Tutor request failed.");

      const reply = data.reply || "I am ready whenever you want to continue studying.";
      appendMessage({
        id: makeUniqueId("ast"),
        role: "assistant",
        text: reply,
        createdAt: new Date().toISOString(),
      });
      setTutorState("idle");
      speakReply(reply, targetLang);
    } catch (err) {
      setTutorState("idle");
      const msg =
        err instanceof Error ? err.message : "Could not reach the AI Tutor right now.";
      appendMessage({
        id: makeUniqueId("ast"),
        role: "assistant",
        text: msg,
        createdAt: new Date().toISOString(),
      });
    }
  };

  const toggleMic = () => {
    if (tutorState === "listening") {
      recRef.current?.stop();
      setTutorState("idle");
      return;
    }

    const SpeechRec = getSpeechRecConstructor();
    if (!SpeechRec) {
      onNotify("Speech recognition is unavailable here. Use the text box below.");
      return;
    }

    stopSpeech();
    const meta =
      TUTOR_LANG_OPTIONS.find((l) => l.id === tutorLang) || TUTOR_LANG_OPTIONS[0];
    const rec = new SpeechRec();
    rec.lang = meta.bcp47;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event: SpeechRecognitionEvent) => {
      const heard = event.results[0]?.[0]?.transcript || "";
      if (heard.trim()) {
        void handleSend(heard.trim());
      } else {
        setTutorState("idle");
      }
    };
    rec.onerror = () => {
      setTutorState("idle");
      onNotify("Mic capture stopped. You can always type instead.");
    };
    rec.onend = () => {
      setTutorState((prev) => (prev === "listening" ? "idle" : prev));
    };
    recRef.current = rec;
    setTutorState("listening");
    rec.start();
  };

  if (!open) return null;

  const stateLabel: Record<TutorState, string> = {
    idle: "Tap orb to speak",
    listening: "Listening…",
    thinking: "Thinking…",
    speaking: "Speaking…",
  };

  const orbColor: Record<TutorState, string> = {
    idle: "from-[#4E5E2A] to-[#6E823C]",
    listening: "from-[#3F4C22] to-[#8FA553] ring-4 ring-[#8FA553]/40",
    thinking: "from-[#5A6B30] to-[#98AF5B] opacity-90",
    speaking: "from-[#4E5E2A] to-[#A6BE64] ring-4 ring-[#4E5E2A]/30",
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:justify-end bg-black/45 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tube Learn AI Tutor"
        className="w-full sm:w-[420px] sm:h-full h-[88vh] bg-[#F7F6F0] dark:bg-[#141612] border-t sm:border-l border-[#E5E4DC] dark:border-[#2E3328] rounded-t-3xl sm:rounded-none flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#E5E4DC] dark:border-[#2E3328] flex items-center justify-between gap-2 bg-white dark:bg-[#1D201A]">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[#1E2019] dark:text-[#F2F2EC]">
              Voice AI Tutor
            </h2>
            <p className="text-[11px] text-[#626656] dark:text-[#A5AA98] truncate">
              {activeLesson
                ? `${activeLesson.title} · ${formatMMSS(currentTimeSec)}`
                : activeCourse?.courseTitle || "Ask anything hands-free"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Voice Tutor"
            className="w-11 h-11 rounded-full hover:bg-[#EEF0E5] dark:hover:bg-[#252A20] flex items-center justify-center text-[#1E2019] dark:text-[#F2F2EC]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Orb & Voice Controls */}
        <div className="px-4 py-4 bg-white dark:bg-[#1D201A] border-b border-[#E5E4DC] dark:border-[#2E3328] space-y-3">
          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={toggleMic}
              aria-label={tutorState === "listening" ? "Stop listening" : "Start speaking"}
              className={`w-20 h-20 rounded-full bg-gradient-to-br ${orbColor[tutorState]} text-white shadow-lg flex items-center justify-center transition ${
                tutorState !== "idle" ? "orb-animate" : "hover:scale-105"
              }`}
            >
              {tutorState === "listening" ? (
                <MicOff className="w-8 h-8" />
              ) : (
                <Mic className="w-8 h-8" />
              )}
            </button>
            <div className="space-y-1">
              <p className="text-sm font-bold text-[#1E2019] dark:text-[#F2F2EC]">
                {stateLabel[tutorState]}
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (autoSpeak) stopSpeech();
                    setAutoSpeak((s) => !s);
                  }}
                  className="min-h-[34px] px-2.5 rounded-full bg-[#EEF0E5] dark:bg-[#252A20] text-[#3F4C22] dark:text-[#8FA553] text-[11px] font-semibold inline-flex items-center gap-1"
                >
                  {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  {autoSpeak ? "Auto read" : "Muted"}
                </button>
                {tutorState === "speaking" && (
                  <button
                    type="button"
                    onClick={stopSpeech}
                    className="min-h-[34px] px-2.5 rounded-full bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 text-[11px] font-semibold inline-flex items-center gap-1"
                  >
                    <Square className="w-3 h-3" fill="currentColor" />
                    Stop
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-full bg-[#EEF0E5] dark:bg-[#252A20] p-0.5">
              {TUTOR_LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTutorLang(opt.id)}
                  className={`min-h-[34px] px-3 rounded-full text-xs font-semibold transition ${
                    tutorLang === opt.id
                      ? "bg-[#4E5E2A] dark:bg-[#8FA553] text-white dark:text-[#141612]"
                      : "text-[#626656] dark:text-[#A5AA98]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#626656] dark:text-[#A5AA98]">
              Speed {ttsRate.toFixed(1)}x
              <input
                type="range"
                min={0.8}
                max={1.5}
                step={0.1}
                value={ttsRate}
                onChange={(e) => onChangeTtsRate(Number(e.target.value))}
                className="w-20 accent-[#4E5E2A]"
              />
            </label>
          </div>
        </div>

        {/* Transcript Bubbles */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto px-4 py-3 space-y-3"
        >
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                  m.role === "user"
                    ? "bg-[#4E5E2A] dark:bg-[#8FA553] text-white dark:text-[#141612]"
                    : "bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] text-[#1E2019] dark:text-[#F2F2EC]"
                }`}
              >
                <p>{m.text}</p>
                {m.actionNote && (
                  <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full bg-[#E8EDD9] dark:bg-[#252A20] text-[#3F4C22] dark:text-[#8FA553] text-[10px] font-bold">
                    {m.actionNote}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Quick Command Chips */}
        <div className="px-4 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-t border-[#E5E4DC] dark:border-[#2E3328] bg-[#F7F6F0] dark:bg-[#141612]">
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => void handleSend(chip)}
              className="min-h-[36px] px-3 rounded-full bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] text-xs font-medium text-[#1E2019] dark:text-[#F2F2EC] whitespace-nowrap shrink-0 hover:bg-[#E8EDD9] dark:hover:bg-[#252A20] transition"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Text Input Fallback */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          className="px-3 py-2.5 bg-white dark:bg-[#1D201A] border-t border-[#E5E4DC] dark:border-[#2E3328] flex items-center gap-2 pb-safe"
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Ask a question or give a command..."
            className="flex-1 min-h-[44px] rounded-full bg-[#F7F6F0] dark:bg-[#141612] border border-[#E5E4DC] dark:border-[#2E3328] px-4 text-sm text-[#1E2019] dark:text-[#F2F2EC] focus:outline-none focus:ring-2 focus:ring-[#4E5E2A]/35"
          />
          <button
            type="submit"
            disabled={!inputText.trim() || tutorState === "thinking"}
            aria-label="Send message"
            className="w-11 h-11 rounded-full bg-[#4E5E2A] hover:bg-[#3F4C22] dark:bg-[#8FA553] text-white dark:text-[#141612] flex items-center justify-center shrink-0 disabled:opacity-45 transition"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
