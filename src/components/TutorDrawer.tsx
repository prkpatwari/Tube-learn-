import { useEffect, useRef, useState } from "react";
import {
  Loader2,
  Mic,
  MicOff,
  PanelRightClose,
  Send,
  Trash2,
} from "lucide-react";
import type {
  Course,
  CourseModule,
  LanguageMode,
  Lesson,
  TutorMessage,
  TutorToolAction,
} from "../types";
import { getLicenseLabel, makeId } from "../utils/youtube";

interface TutorDrawerProps {
  course: Course;
  moduleItem: CourseModule;
  lesson: Lesson;
  currentTimeSeconds: number;
  languageMode: LanguageMode;
  strictGrounding: boolean;
  onLanguageModeChange: (mode: LanguageMode) => void;
  onExecuteToolAction: (action: TutorToolAction) => string;
  onCollapse?: () => void;
  onNotify: (message: string, tone?: "success" | "info" | "warning" | "error") => void;
}

function pcmFloat32ToBase64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64PcmToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(new ArrayBuffer(len));
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const sampleCount = Math.floor(len / 2);
  const out = new Float32Array(new ArrayBuffer(sampleCount * 4));
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < sampleCount; i++) {
    out[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return out;
}

export function TutorDrawer({
  course,
  moduleItem,
  lesson,
  currentTimeSeconds,
  languageMode,
  strictGrounding,
  onLanguageModeChange,
  onExecuteToolAction,
  onCollapse,
  onNotify,
}: TutorDrawerProps) {
  const [messages, setMessages] = useState<TutorMessage[]>([
    {
      id: "tutor-welcome",
      role: "assistant",
      text: "Ready when you are. Ask me to explain a concept from this lesson, jump to a timestamp, pause/resume playback, save a note, or quiz you one question at a time.",
      createdAt: new Date().toISOString(),
    },
  ]);
  const [inputText, setInputText] = useState("");
  const [isSending, setIsSending] = useState(false);

  // Live voice session state
  const [voiceState, setVoiceState] = useState<"idle" | "connecting" | "live">("idle");
  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  // Keep latest props in refs for audio callbacks / WS handlers
  const contextRef = useRef({
    course,
    moduleItem,
    lesson,
    currentTimeSeconds,
    languageMode,
    strictGrounding,
    onExecuteToolAction,
  });
  contextRef.current = {
    course,
    moduleItem,
    lesson,
    currentTimeSeconds,
    languageMode,
    strictGrounding,
    onExecuteToolAction,
  };

  const hasContext =
    (lesson.transcript?.trim().length || 0) +
      (lesson.chapters.map((c) => c.title).join(" ").length || 0) +
      (lesson.notes.map((n) => n.text).join(" ").length || 0) >=
    20;

  const buildLessonContextPayload = () => {
    const c = contextRef.current;
    return {
      courseTitle: c.course.title,
      moduleTitle: c.moduleItem.title,
      lessonTitle: c.lesson.title,
      channelName: c.lesson.channelName,
      licenseLabel: getLicenseLabel(c.lesson.licenseStatus),
      currentTimeSeconds: Math.floor(c.currentTimeSeconds || 0),
      durationSeconds: Math.floor(c.lesson.durationSeconds || 0),
      transcript: c.lesson.transcript || "",
      chapters: c.lesson.chapters
        .map((ch) => `${ch.label} ${ch.title}`)
        .join("\n"),
      notes: c.lesson.notes.map((n) => `[${n.label}] ${n.text}`).join("\n"),
      sourceType:
        c.lesson.sourceType === "youtube" ? "youtube" : "orientation",
    };
  };

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isSending]);

  // Send live mid-session context updates when lesson or language changes
  useEffect(() => {
    if (voiceState === "live" && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "contextUpdate",
          language: languageMode,
          strictGrounding,
          lessonContext: buildLessonContextPayload(),
        })
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id, languageMode, strictGrounding, lesson.transcript.length, lesson.notes.length]);

  const stopVoiceSession = () => {
    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    activeSourcesRef.current = [];
    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }
    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    nextStartTimeRef.current = 0;
    setVoiceState("idle");
  };

  useEffect(() => {
    return () => {
      stopVoiceSession();
    };
  }, []);

  const playPcmChunk = (base64Audio: string) => {
    const ctx = outputAudioCtxRef.current;
    if (!ctx) return;
    const float32 = base64PcmToFloat32(base64Audio);
    if (float32.length === 0) return;

    const buffer = ctx.createBuffer(1, float32.length, 24000);
    buffer.copyToChannel(float32, 0);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const startTime = Math.max(ctx.currentTime + 0.02, nextStartTimeRef.current);
    source.start(startTime);
    nextStartTimeRef.current = startTime + buffer.duration;

    activeSourcesRef.current.push(source);
    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
    };
  };

  const clearAudioQueue = () => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    activeSourcesRef.current = [];
    nextStartTimeRef.current = 0;
  };

  const startVoiceSession = async () => {
    if (voiceState !== "idle") {
      stopVoiceSession();
      return;
    }

    setVoiceState("connecting");
    try {
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = micStream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputAudioCtxRef.current = inputCtx;
      outputAudioCtxRef.current = outputCtx;

      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${protocol}//${window.location.host}/api/live`);
      wsRef.current = ws;

      let pendingUserId: string | null = null;
      let pendingAssistantId: string | null = null;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: "setup",
            language: contextRef.current.languageMode,
            strictGrounding: contextRef.current.strictGrounding,
            lessonContext: buildLessonContextPayload(),
          })
        );
      };

      ws.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(event.data) as Record<string, unknown>;
        } catch {
          return;
        }

        if (msg.type === "ready") {
          setVoiceState("live");
          onNotify("Live AI Voice Tutor connected. Speak naturally.", "success");

          const source = inputCtx.createMediaStreamSource(micStream);
          const processor = inputCtx.createScriptProcessor(4096, 1, 1);
          processorRef.current = processor;
          source.connect(processor);
          processor.connect(inputCtx.destination);
          processor.onaudioprocess = (e) => {
            if (ws.readyState !== WebSocket.OPEN) return;
            const b64 = pcmFloat32ToBase64(e.inputBuffer.getChannelData(0));
            ws.send(JSON.stringify({ type: "audio", audio: b64 }));
          };
          return;
        }

        if (msg.type === "audio" && typeof msg.audio === "string") {
          playPcmChunk(msg.audio);
          return;
        }

        if (msg.type === "interrupted") {
          clearAudioQueue();
          pendingAssistantId = null;
          return;
        }

        if (msg.type === "turnComplete") {
          pendingUserId = null;
          pendingAssistantId = null;
          return;
        }

        if (msg.type === "inputTranscript" && typeof msg.text === "string") {
          const text = msg.text;
          setMessages((prev) => {
            if (pendingUserId) {
              return prev.map((m) =>
                m.id === pendingUserId ? { ...m, text: m.text + text } : m
              );
            }
            const id = makeId("msg-u");
            pendingUserId = id;
            return [
              ...prev,
              {
                id,
                role: "user",
                text,
                createdAt: new Date().toISOString(),
              },
            ];
          });
          return;
        }

        if (msg.type === "outputTranscript" && typeof msg.text === "string") {
          const text = msg.text;
          setMessages((prev) => {
            if (pendingAssistantId) {
              return prev.map((m) =>
                m.id === pendingAssistantId ? { ...m, text: m.text + text } : m
              );
            }
            const id = makeId("msg-a");
            pendingAssistantId = id;
            return [
              ...prev,
              {
                id,
                role: "assistant",
                text,
                createdAt: new Date().toISOString(),
              },
            ];
          });
          return;
        }

        if (msg.type === "toolCall" && typeof msg.name === "string") {
          const summary = contextRef.current.onExecuteToolAction({
            name: msg.name,
            args: (msg.args || {}) as Record<string, unknown>,
          });
          setMessages((prev) => [
            ...prev,
            {
              id: makeId("msg-act"),
              role: "system",
              text: summary,
              createdAt: new Date().toISOString(),
            },
          ]);
          return;
        }

        if (msg.type === "error") {
          const errText =
            typeof msg.error === "string"
              ? msg.error
              : "Live voice connection error.";
          setMessages((prev) => [
            ...prev,
            {
              id: makeId("msg-err"),
              role: "assistant",
              text: errText,
              createdAt: new Date().toISOString(),
              isError: true,
            },
          ]);
          onNotify(errText, "error");
          stopVoiceSession();
        }
      };

      ws.onerror = () => {
        onNotify("Unable to open live voice session. You can still use text chat.", "error");
        stopVoiceSession();
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          stopVoiceSession();
        }
      };
    } catch (err) {
      const msg =
        err instanceof Error && err.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow microphone access or use text chat below."
          : "Could not start live voice session. Use text chat below anytime.";
      onNotify(msg, "warning");
      stopVoiceSession();
    }
  };

  const sendTextMessage = async (rawPrompt?: string) => {
    const prompt = (rawPrompt ?? inputText).trim();
    if (!prompt || isSending) return;

    setInputText("");
    const userMsg: TutorMessage = {
      id: makeId("msg-u"),
      role: "user",
      text: prompt,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsSending(true);

    try {
      const historyPayload = messages
        .filter((m) => m.role === "user" || m.role === "assistant")
        .slice(-8)
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await fetch("/api/tutor/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: prompt,
          history: historyPayload,
          language: languageMode,
          strictGrounding,
          lessonContext: buildLessonContextPayload(),
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: makeId("msg-err"),
            role: "assistant",
            text: data?.error || "Could not reach AI Tutor.",
            createdAt: new Date().toISOString(),
            isError: true,
          },
        ]);
        return;
      }

      const summaries: string[] = [];
      if (Array.isArray(data.actions)) {
        for (const action of data.actions as TutorToolAction[]) {
          const summary = onExecuteToolAction(action);
          if (summary) summaries.push(summary);
        }
      }

      setMessages((prev) => [
        ...prev,
        {
          id: makeId("msg-a"),
          role: "assistant",
          text: String(data.reply || ""),
          actionSummary: summaries,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: makeId("msg-err"),
          role: "assistant",
          text: "Network error while contacting the AI Tutor. Please try again.",
          createdAt: new Date().toISOString(),
          isError: true,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const quickCommands = [
    { label: "Summarize", prompt: "Summarize this lesson" },
    { label: "Quiz me", prompt: "Quiz me" },
    { label: "Jump 00:45", prompt: "Jump to 00:45" },
    { label: "Pause", prompt: "Pause" },
  ];

  return (
    <aside
      aria-label="Live AI Voice Tutor"
      className="flex flex-col h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800"
    >
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            AI Voice Tutor
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {hasContext ? "Grounded in lesson context" : "No transcript loaded"}
          </p>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() =>
              setMessages([
                {
                  id: makeId("tutor-reset"),
                  role: "assistant",
                  text: "Conversation cleared. Ready for your next question or voice command.",
                  createdAt: new Date().toISOString(),
                },
              ])
            }
            aria-label="Clear tutor conversation"
            title="Clear chat"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          {onCollapse && (
            <button
              type="button"
              onClick={onCollapse}
              aria-label="Collapse tutor drawer"
              title="Collapse drawer"
              className="hidden lg:inline-flex p-1.5 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <PanelRightClose className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Language Switcher + Voice Mic CTA */}
      <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 space-y-2.5 bg-slate-50/70 dark:bg-slate-950/40">
        <div
          className="grid grid-cols-3 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800"
          role="group"
          aria-label="Tutor language mode"
        >
          {(["EN", "TE", "Bilingual"] as LanguageMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onLanguageModeChange(mode)}
              className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                languageMode === mode
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
              }`}
            >
              {mode}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void startVoiceSession()}
          className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg transition-colors ${
            voiceState === "live"
              ? "bg-red-600 hover:bg-red-700 text-white"
              : voiceState === "connecting"
                ? "bg-slate-700 text-white"
                : "bg-[#0369A1] hover:bg-[#0284C7] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950"
          }`}
        >
          {voiceState === "connecting" ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              Connecting Live Voice...
            </>
          ) : voiceState === "live" ? (
            <>
              <MicOff className="w-4 h-4" aria-hidden="true" />
              Stop Voice Mic (Live)
            </>
          ) : (
            <>
              <Mic className="w-4 h-4" aria-hidden="true" />
              Start Live Voice Mic
            </>
          )}
        </button>
      </div>

      {/* Message Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 pane-scroll min-h-[240px]">
        {messages.map((m) => {
          if (m.role === "system") {
            return (
              <div
                key={m.id}
                className="text-center text-[11px] font-mono text-[#0369A1] dark:text-sky-400 py-1"
              >
                {m.text}
              </div>
            );
          }

          const isUser = m.role === "user";
          return (
            <div
              key={m.id}
              className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                  isUser
                    ? "bg-[#0369A1] text-white dark:bg-sky-500 dark:text-slate-950"
                    : m.isError
                      ? "bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900/50 text-red-800 dark:text-red-300"
                      : "bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-slate-100"
                }`}
              >
                {m.text}
              </div>
              {m.actionSummary && m.actionSummary.length > 0 && (
                <div className="mt-1 space-y-0.5 text-[11px] font-mono text-[#0369A1] dark:text-sky-400">
                  {m.actionSummary.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {isSending && (
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            Thinking...
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Quick Prompts */}
      <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-1.5">
        {quickCommands.map((cmd) => (
          <button
            key={cmd.label}
            type="button"
            onClick={() => void sendTextMessage(cmd.prompt)}
            disabled={isSending}
            className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {cmd.label}
          </button>
        ))}
      </div>

      {/* Text Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendTextMessage();
        }}
        className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
      >
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Ask or command (e.g. Save note: ...)"
          aria-label="Message AI Voice Tutor"
          className="flex-1 min-w-0 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600/40"
        />
        <button
          type="submit"
          disabled={isSending || !inputText.trim()}
          aria-label="Send message to AI Tutor"
          className="inline-flex items-center justify-center p-2.5 rounded-lg bg-[#0369A1] hover:bg-[#0284C7] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 disabled:opacity-45 transition-colors shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </aside>
  );
}
