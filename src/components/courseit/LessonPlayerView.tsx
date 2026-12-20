import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Brain,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  HelpCircle,
  Languages,
  Layers,
  ListChecks,
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  NotebookPen,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  RotateCw,
  Sparkles,
  Square,
  Subtitles,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import type {
  CourseItem,
  CourseLesson,
  DubLanguageCode,
  DubVoiceCharacter,
  FeynmanResult,
  FSRSGrade,
  PinnedNote,
  StudyLanguage,
  TranslatedCaptionCue,
} from "../../types/courseit";
import {
  buildVoiceoverSourceCues,
  computeCourseProgress,
  computeDubPlaybackRate,
  DUB_LANGUAGES,
  DUB_VOICES,
  formatMMSS,
  formatMMSSPadded,
  getActiveLessonDuration,
  getChannelInitials,
  isFlashcardDue,
  isSafeExternalUrl,
  resolveVoicePersonaForChapter,
} from "../../utils/courseitHelpers";

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  getCurrentTime: () => number;
  setPlaybackRate: (rate: number) => void;
  mute?: () => void;
  unMute?: () => void;
  isMuted?: () => boolean;
  setVolume?: (volume: number) => void;
  getIframe?: () => HTMLIFrameElement;
  destroy: () => void;
}

interface YTGlobal {
  Player: new (
    element: HTMLElement | string,
    config: {
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
        onError?: (event: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState?: {
    PLAYING: number;
    PAUSED: number;
    ENDED: number;
  };
}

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

function getYTGlobal(): YTGlobal | undefined {
  return (window as unknown as { YT?: YTGlobal }).YT;
}

function getSpeechRecConstructor(): SpeechRecConstructor | undefined {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecConstructor;
    webkitSpeechRecognition?: SpeechRecConstructor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition;
}

interface LessonPlayerViewProps {
  course: CourseItem;
  lesson: CourseLesson;
  notes: PinnedNote[];
  autoplay: boolean;
  showCaptions: boolean;
  defaultLanguage: StudyLanguage;
  ttsVoiceName: string;
  ttsRate: number;
  dubEnabled: boolean;
  dubLanguage: DubLanguageCode;
  dubVoice: DubVoiceCharacter;
  dubBilingualCaptions: boolean;
  initialStudyTab?: "notes" | "study" | "practice";
  seekRequest?: { sec: number; nonce: number } | null;
  onBack: () => void;
  onSelectLesson: (lessonId: string, autoStart?: boolean) => void;
  onToggleComplete: (lessonId: string) => void;
  onToggleAutoplay: () => void;
  onToggleCaptions: () => void;
  onToggleDub: () => void;
  onChangeDubLanguage: (lang: DubLanguageCode) => void;
  onChangeDubVoice: (voice: DubVoiceCharacter) => void;
  onToggleDubBilingual: () => void;
  onSaveTranscript: (lessonId: string, transcript: string) => void;
  onAddNote: (timestampSec: number, text: string) => void;
  onUpdateNote: (noteId: string, text: string) => void;
  onDeleteNote: (noteId: string) => void;
  onOpenQuiz: () => void;
  onAskTutor: (prompt: string) => void;
  onGradeFlashcard: (lessonId: string, cardId: string, grade: FSRSGrade) => void;
  onSaveFeynmanResult: (lessonId: string, result: FeynmanResult) => void;
  onTimeChange?: (globalSec: number) => void;
  onNotify: (msg: string) => void;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];

const LANG_META: Record<StudyLanguage, { label: string; bcp47: string }> = {
  en: { label: "English", bcp47: "en-US" },
  te: { label: "తెలుగు", bcp47: "te-IN" },
  hi: { label: "हिन्दी", bcp47: "hi-IN" },
};

function loadYouTubeIframeApi(): Promise<void> {
  if (getYTGlobal()?.Player) return Promise.resolve();
  return new Promise((resolve) => {
    const existing = document.getElementById("yt-iframe-api-script");
    if (!existing) {
      const script = document.createElement("script");
      script.id = "yt-iframe-api-script";
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      document.head.appendChild(script);
    }
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const poll = window.setInterval(() => {
      if (getYTGlobal()?.Player) {
        window.clearInterval(poll);
        resolve();
      }
    }, 200);
    window.setTimeout(() => {
      window.clearInterval(poll);
      resolve();
    }, 8000);
  });
}

export function LessonPlayerView({
  course,
  lesson,
  notes,
  autoplay,
  showCaptions,
  defaultLanguage,
  ttsVoiceName,
  ttsRate,
  dubEnabled,
  dubLanguage,
  dubVoice,
  dubBilingualCaptions,
  initialStudyTab = "notes",
  seekRequest,
  onBack,
  onSelectLesson,
  onToggleComplete,
  onToggleAutoplay,
  onToggleCaptions,
  onToggleDub,
  onChangeDubLanguage,
  onChangeDubVoice,
  onToggleDubBilingual,
  onSaveTranscript,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onOpenQuiz,
  onAskTutor,
  onGradeFlashcard,
  onSaveFeynmanResult,
  onTimeChange,
  onNotify,
}: LessonPlayerViewProps) {
  const playerWrapperRef = useRef<HTMLDivElement>(null);
  const ytContainerRef = useRef<HTMLDivElement>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const syllabusRef = useRef<HTMLElement>(null);
  const notesTextareaRef = useRef<HTMLTextAreaElement>(null);

  const [isFallbackMode, setIsFallbackMode] = useState<boolean>(!course.videoId);
  const [fallbackReason, setFallbackReason] = useState<string>(
    course.videoId ? "" : "Interactive Chapter Visual Player"
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentGlobalSec, setCurrentGlobalSec] = useState<number>(lesson.startSec);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const [studyTab, setStudyTab] = useState<"notes" | "study" | "practice">(initialStudyTab);
  const [studyLang, setStudyLang] = useState<StudyLanguage>(defaultLanguage);
  const [selectedDay, setSelectedDay] = useState<number>(lesson.dayNumber);

  // My notes composer
  const [noteDraft, setNoteDraft] = useState("");
  const [lockedTimestamp, setLockedTimestamp] = useState<number | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState("");
  const [isDictatingNote, setIsDictatingNote] = useState(false);

  // Read aloud state
  const [speechStatus, setSpeechStatus] = useState<"idle" | "speaking" | "paused">("idle");

  // Practice tab state
  const [flashcardIndex, setFlashcardIndex] = useState(0);
  const [flashcardFlipped, setFlashcardFlipped] = useState(false);
  const [feynmanText, setFeynmanText] = useState("");
  const [feynmanBusy, setFeynmanBusy] = useState(false);
  const [feynmanError, setFeynmanError] = useState("");
  const [isDictatingFeynman, setIsDictatingFeynman] = useState(false);

  const recognitionRef = useRef<SpeechRecInstance | null>(null);

  // Original mute + AI Translated Voice-Over state
  const [manualOriginalMute, setManualOriginalMute] = useState(false);
  const [translatedCues, setTranslatedCues] = useState<TranslatedCaptionCue[] | null>(null);
  const [dubTranslating, setDubTranslating] = useState(false);
  const [dubSpeaking, setDubSpeaking] = useState(false);
  const [dubSynthesizing, setDubSynthesizing] = useState(false);
  const [dubError, setDubError] = useState("");
  const [dubFallbackNotice, setDubFallbackNotice] = useState("");

  // Synced chapter transcript drawer + editor
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [editingTranscript, setEditingTranscript] = useState(false);
  const [transcriptDraft, setTranscriptDraft] = useState(lesson.transcript || "");

  const dubAudioRef = useRef<HTMLAudioElement | null>(null);
  const translationCacheRef = useRef<Map<string, TranslatedCaptionCue[]>>(new Map());
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const lastPlayedCueKeyRef = useRef<string | null>(null);
  const dubReqIdRef = useRef(0);

  const effectiveOriginalMuted = dubEnabled || manualOriginalMute;
  const activeDubLangMeta = useMemo(
    () => DUB_LANGUAGES.find((l) => l.code === dubLanguage) || DUB_LANGUAGES[0],
    [dubLanguage]
  );

  const resolvedVoicePersona = useMemo(
    () => resolveVoicePersonaForChapter(dubVoice, lesson.title, lesson.summary),
    [dubVoice, lesson.title, lesson.summary]
  );

  const sourceCues = useMemo(() => buildVoiceoverSourceCues(lesson), [lesson]);

  useEffect(() => {
    setStudyTab(initialStudyTab);
  }, [initialStudyTab]);

  useEffect(() => {
    setStudyLang(defaultLanguage);
  }, [defaultLanguage]);

  const lessonDuration = getActiveLessonDuration(lesson);
  const elapsedSec = Math.min(
    lessonDuration,
    Math.max(0, currentGlobalSec - lesson.startSec)
  );
  const progressPct = Math.min(100, (elapsedSec / lessonDuration) * 100);

  const lessonIndex = course.lessons.findIndex((l) => l.id === lesson.id);
  const prevLesson = lessonIndex > 0 ? course.lessons[lessonIndex - 1] : null;
  const nextLesson =
    lessonIndex >= 0 && lessonIndex < course.lessons.length - 1
      ? course.lessons[lessonIndex + 1]
      : null;

  const lessonNotes = useMemo(
    () =>
      notes
        .filter((n) => n.courseId === course.id && n.lessonId === lesson.id)
        .sort((a, b) => a.timestampSec - b.timestampSec),
    [notes, course.id, lesson.id]
  );

  const courseProgress = useMemo(() => computeCourseProgress(course), [course]);

  const dayNumbers = useMemo(() => {
    const unique = Array.from(new Set(course.lessons.map((l) => l.dayNumber))).sort(
      (a, b) => a - b
    );
    return unique.length > 0 ? unique : [1];
  }, [course.lessons]);

  const dayLessons = useMemo(
    () => course.lessons.filter((l) => l.dayNumber === selectedDay),
    [course.lessons, selectedDay]
  );

  const activeCueIndex = useMemo(() => {
    const list = dubEnabled && translatedCues && translatedCues.length > 0
      ? translatedCues
      : sourceCues;
    return list.findIndex(
      (c) => currentGlobalSec >= c.startSec && currentGlobalSec < c.endSec
    );
  }, [dubEnabled, translatedCues, sourceCues, currentGlobalSec]);

  const activeCaption = useMemo(() => {
    if (!showCaptions) return null;
    if (dubEnabled && translatedCues && translatedCues.length > 0) {
      const idx = activeCueIndex >= 0 ? activeCueIndex : -1;
      return idx >= 0 ? translatedCues[idx] : null;
    }
    const base = lesson.captions.find(
      (c) => currentGlobalSec >= c.startSec && currentGlobalSec < c.endSec
    );
    return base ? { ...base, originalText: base.text } : null;
  }, [lesson.captions, translatedCues, dubEnabled, activeCueIndex, currentGlobalSec, showCaptions]);

  const activeStudyBlock = lesson.studyNotes[studyLang] || lesson.studyNotes.en;

  const dueCountForLesson = useMemo(
    () => lesson.flashcards.filter((f) => isFlashcardDue(f)).length,
    [lesson.flashcards]
  );

  const currentFlashcard =
    lesson.flashcards.length > 0
      ? lesson.flashcards[Math.min(flashcardIndex, lesson.flashcards.length - 1)]
      : null;

  // Reset per-lesson UI state when lesson switches
  useEffect(() => {
    setSelectedDay(lesson.dayNumber);
    setCurrentGlobalSec(lesson.startSec);
    setLockedTimestamp(null);
    setFlashcardIndex(0);
    setFlashcardFlipped(false);
    setFeynmanError("");
    stopSpeech();
    stopDubAudio();
    lastPlayedCueKeyRef.current = null;
    setDubError("");
    setDubFallbackNotice("");
    setTranscriptDraft(lesson.transcript || "");
    setEditingTranscript(false);
    const cachedTrans = translationCacheRef.current.get(`${lesson.id}:${dubLanguage}:${sourceCues.length}:${(lesson.transcript || "").slice(0, 24)}`) || null;
    setTranslatedCues(cachedTrans);
    if (ytPlayerRef.current && !isFallbackMode) {
      try {
        ytPlayerRef.current.seekTo(lesson.startSec, true);
      } catch {
        // ignore if player not ready
      }
    }
    onTimeChange?.(lesson.startSec);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id, course.id]);

  // Handle external seek requests (e.g., from Quiz rewind pill or Notes Vault or Voice Tutor)
  useEffect(() => {
    if (!seekRequest) return;
    const clamped = Math.min(lesson.endSec, Math.max(lesson.startSec, seekRequest.sec));
    setCurrentGlobalSec(clamped);
    onTimeChange?.(clamped);
    if (ytPlayerRef.current && !isFallbackMode) {
      try {
        ytPlayerRef.current.seekTo(clamped, true);
        ytPlayerRef.current.playVideo();
        setIsPlaying(true);
      } catch {
        // ignore
      }
    }
    playerWrapperRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seekRequest?.nonce]);

  // Initialize official YouTube IFrame API when course.videoId exists
  useEffect(() => {
    if (!course.videoId) {
      setIsFallbackMode(true);
      setFallbackReason("Interactive Chapter Visual Player");
      return;
    }

    let cancelled = false;
    setIsFallbackMode(false);
    setFallbackReason("");

    loadYouTubeIframeApi().then(() => {
      const YT = getYTGlobal();
      if (cancelled || !ytContainerRef.current || !YT?.Player) return;
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }

      const player = new YT.Player(ytContainerRef.current, {
        videoId: course.videoId,
        playerVars: {
          playsinline: 1,
          enablejsapi: 1,
          origin: window.location.origin,
          rel: 0,
          modestbranding: 1,
          controls: 0,
          start: lesson.startSec,
        },
        events: {
          onReady: (e) => {
            if (cancelled) return;
            ytPlayerRef.current = e.target;
            try {
              const iframe = e.target.getIframe?.();
              if (iframe) {
                iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
                iframe.setAttribute("title", course.courseTitle);
              }
              e.target.setPlaybackRate(playbackRate);
              if (dubEnabled || manualOriginalMute) {
                e.target.mute?.();
                e.target.setVolume?.(0);
              }
            } catch {
              // ignore
            }
          },
          onStateChange: (e) => {
            if (cancelled) return;
            const YTState = getYTGlobal()?.PlayerState;
            if (e.data === (YTState?.PLAYING ?? 1)) {
              setIsPlaying(true);
            } else if (e.data === (YTState?.PAUSED ?? 2) || e.data === (YTState?.ENDED ?? 0)) {
              setIsPlaying(false);
            }
          },
          onError: (e) => {
            if (cancelled) return;
            const code = e.data;
            if (code === 153 || code === 101 || code === 150 || code === 2 || code === 5) {
              setIsFallbackMode(true);
              setFallbackReason(`YouTube embed unavailable (Error ${code}) — switched to Chapter Visual Player`);
              setIsPlaying(false);
            }
          },
        },
      });
      ytPlayerRef.current = player;
    });

    return () => {
      cancelled = true;
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course.videoId]);

  // Playback time ticker (both fallback timer and YouTube polling)
  useEffect(() => {
    if (!isPlaying) return;
    const interval = window.setInterval(() => {
      if (isFallbackMode || !ytPlayerRef.current) {
        setCurrentGlobalSec((prev) => {
          const next = prev + 0.5 * playbackRate;
          if (next >= lesson.endSec) {
            if (autoplay && nextLesson) {
              window.setTimeout(() => onSelectLesson(nextLesson.id, true), 50);
            } else {
              setIsPlaying(false);
            }
            onTimeChange?.(lesson.endSec);
            return lesson.endSec;
          }
          onTimeChange?.(next);
          return next;
        });
      } else {
        try {
          const t = ytPlayerRef.current.getCurrentTime();
          if (Number.isFinite(t)) {
            setCurrentGlobalSec(t);
            onTimeChange?.(t);
            if (t >= lesson.endSec) {
              if (autoplay && nextLesson) {
                onSelectLesson(nextLesson.id, true);
              } else {
                ytPlayerRef.current.pauseVideo();
                setIsPlaying(false);
              }
            }
          }
        } catch {
          // ignore transient poll error
        }
      }
    }, 500);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, isFallbackMode, playbackRate, lesson.endSec, autoplay, nextLesson?.id]);

  // Track fullscreen changes
  useEffect(() => {
    const handler = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  // Keep YouTube original audio mute strictly synchronized with dubbing override or manual mute
  useEffect(() => {
    const player = ytPlayerRef.current;
    if (!player || isFallbackMode) return;
    try {
      if (effectiveOriginalMuted) {
        player.mute?.();
        player.setVolume?.(0);
      } else {
        player.unMute?.();
        player.setVolume?.(100);
      }
    } catch {
      // ignore if player not ready
    }
  }, [effectiveOriginalMuted, isFallbackMode]);

  const stopDubAudio = () => {
    dubReqIdRef.current += 1;
    if (dubAudioRef.current) {
      try {
        dubAudioRef.current.pause();
        dubAudioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setDubSpeaking(false);
    setDubSynthesizing(false);
  };

  const base64ToBlobUrl = (base64: string, mimeType: string): string => {
    const bin = window.atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    return URL.createObjectURL(new Blob([bytes], { type: mimeType || "audio/wav" }));
  };

  const speakDubFallbackBrowser = (text: string, bcp47: string) => {
    if (!("speechSynthesis" in window)) {
      setDubSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const match = voices.find((v) =>
      v.lang.toLowerCase().startsWith(bcp47.slice(0, 2).toLowerCase())
    );
    if (match) utter.voice = match;
    utter.lang = bcp47;
    utter.rate = Math.min(1.5, Math.max(0.8, playbackRate));
    utter.onstart = () => setDubSpeaking(true);
    utter.onend = () => setDubSpeaking(false);
    utter.onerror = () => setDubSpeaking(false);
    window.speechSynthesis.speak(utter);
  };

  const ensureLessonTranslated = async (
    targetLang: DubLanguageCode,
    forceRefresh = false
  ): Promise<TranslatedCaptionCue[] | null> => {
    const cacheKey = `${lesson.id}:${targetLang}:${sourceCues.length}:${(lesson.transcript || "").slice(0, 24)}`;
    if (!forceRefresh) {
      const existing = translationCacheRef.current.get(cacheKey);
      if (existing) {
        setTranslatedCues(existing);
        setDubError("");
        return existing;
      }
    }

    const langMeta = DUB_LANGUAGES.find((l) => l.code === targetLang) || DUB_LANGUAGES[0];
    setDubTranslating(true);
    setDubError("");
    try {
      const res = await fetch("/api/voiceover/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetLanguage: langMeta.code,
          languageName: langMeta.englishName,
          lessonTitle: lesson.title,
          cues: sourceCues,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Translation failed.");
      const cues = Array.isArray(data.cues) ? (data.cues as TranslatedCaptionCue[]) : [];
      translationCacheRef.current.set(cacheKey, cues);
      setTranslatedCues(cues);
      return cues;
    } catch (err) {
      setDubError(err instanceof Error ? err.message : "Could not translate captions.");
      return null;
    } finally {
      setDubTranslating(false);
    }
  };

  const playDubCue = async (cueIndex: number, cueText: string, cueDurationSec?: number) => {
    const text = cueText.trim();
    if (!text) return;
    const reqId = ++dubReqIdRef.current;
    const cacheKey = `${lesson.id}:${dubLanguage}:${resolvedVoicePersona.voice}:${cueIndex}:${text.slice(0, 32)}`;

    if (dubAudioRef.current) {
      try {
        dubAudioRef.current.pause();
      } catch {
        // ignore
      }
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    const playUrl = (url: string) => {
      if (reqId !== dubReqIdRef.current) return;
      if (!dubAudioRef.current) {
        dubAudioRef.current = new Audio();
      }
      const audio = dubAudioRef.current;
      audio.src = url;
      audio.playbackRate = Math.min(2, Math.max(0.75, playbackRate));
      audio.onloadedmetadata = () => {
        if (cueDurationSec && Number.isFinite(audio.duration) && audio.duration > 0) {
          audio.playbackRate = computeDubPlaybackRate(
            audio.duration,
            cueDurationSec,
            playbackRate
          );
        }
      };
      audio.onplay = () => setDubSpeaking(true);
      audio.onended = () => setDubSpeaking(false);
      audio.onerror = () => setDubSpeaking(false);
      audio.play().catch(() => {
        setDubSpeaking(false);
        setDubFallbackNotice("Tap Preview or Play again if audio was blocked by browser autoplay.");
      });
    };

    const cachedUrl = audioCacheRef.current.get(cacheKey);
    if (cachedUrl) {
      setDubFallbackNotice("");
      playUrl(cachedUrl);
      return;
    }

    setDubSynthesizing(true);
    try {
      const res = await fetch("/api/voiceover/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          bcp47: activeDubLangMeta.bcp47,
          voice: resolvedVoicePersona.voice,
          style: resolvedVoicePersona.style,
        }),
      });
      const data = await res.json();
      if (reqId !== dubReqIdRef.current) return;
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || "AI voice synthesis unavailable.");
      }
      const blobUrl = base64ToBlobUrl(data.audioBase64, data.mimeType || "audio/wav");
      audioCacheRef.current.set(cacheKey, blobUrl);
      setDubFallbackNotice("");
      playUrl(blobUrl);
    } catch {
      if (reqId !== dubReqIdRef.current) return;
      setDubFallbackNotice("Using device voice backup for this line.");
      speakDubFallbackBrowser(text, activeDubLangMeta.bcp47);
    } finally {
      if (reqId === dubReqIdRef.current) setDubSynthesizing(false);
    }
  };

  // Automatically fetch translated cues whenever AI Voice-Over is enabled or language/lesson/transcript changes
  useEffect(() => {
    if (!dubEnabled) {
      stopDubAudio();
      lastPlayedCueKeyRef.current = null;
      return;
    }
    lastPlayedCueKeyRef.current = null;
    void ensureLessonTranslated(dubLanguage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dubEnabled, dubLanguage, lesson.id, lesson.transcript]);

  // Sync AI voice-over speech with playback position and play/pause state
  useEffect(() => {
    if (!dubEnabled || !isPlaying) {
      if (!isPlaying && dubSpeaking) stopDubAudio();
      return;
    }
    if (!translatedCues || translatedCues.length === 0) return;
    if (activeCueIndex < 0) return;
    const cue = translatedCues[activeCueIndex];
    if (!cue) return;
    const playKey = `${lesson.id}:${dubLanguage}:${resolvedVoicePersona.voice}:${activeCueIndex}`;
    if (lastPlayedCueKeyRef.current === playKey) return;
    lastPlayedCueKeyRef.current = playKey;
    const cueDur = Math.max(4, cue.endSec - cue.startSec);
    void playDubCue(activeCueIndex, cue.text, cueDur);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dubEnabled, isPlaying, activeCueIndex, translatedCues, dubLanguage, resolvedVoicePersona.voice, lesson.id]);

  // Keep active audio element rate synchronized with video speed
  useEffect(() => {
    if (dubAudioRef.current) {
      dubAudioRef.current.playbackRate = Math.min(2, Math.max(0.75, playbackRate));
    }
  }, [playbackRate]);

  // Cleanup speech + dictation + blob URLs on unmount
  useEffect(() => {
    const cache = audioCacheRef.current;
    return () => {
      try {
        window.speechSynthesis?.cancel();
        recognitionRef.current?.stop();
        dubAudioRef.current?.pause();
        cache.forEach((url) => URL.revokeObjectURL(url));
        cache.clear();
      } catch {
        // ignore
      }
    };
  }, []);

  const togglePlay = () => {
    if (!isFallbackMode && ytPlayerRef.current) {
      try {
        if (isPlaying) {
          ytPlayerRef.current.pauseVideo();
          setIsPlaying(false);
        } else {
          if (currentGlobalSec >= lesson.endSec - 1) {
            ytPlayerRef.current.seekTo(lesson.startSec, true);
            setCurrentGlobalSec(lesson.startSec);
          }
          ytPlayerRef.current.playVideo();
          setIsPlaying(true);
        }
        return;
      } catch {
        setIsFallbackMode(true);
      }
    }
    if (!isPlaying && currentGlobalSec >= lesson.endSec - 1) {
      setCurrentGlobalSec(lesson.startSec);
    }
    setIsPlaying((p) => !p);
  };

  const seekToGlobal = (targetSec: number) => {
    const clamped = Math.min(lesson.endSec, Math.max(lesson.startSec, Math.floor(targetSec)));
    setCurrentGlobalSec(clamped);
    lastPlayedCueKeyRef.current = null;
    if (dubEnabled) stopDubAudio();
    onTimeChange?.(clamped);
    if (!isFallbackMode && ytPlayerRef.current) {
      try {
        ytPlayerRef.current.seekTo(clamped, true);
      } catch {
        // ignore
      }
    }
  };

  const handleCycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(playbackRate);
    const nextRate = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    setPlaybackRate(nextRate);
    if (!isFallbackMode && ytPlayerRef.current) {
      try {
        ytPlayerRef.current.setPlaybackRate(nextRate);
      } catch {
        // ignore
      }
    }
  };

  const handleToggleFullscreen = () => {
    const el = playerWrapperRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {});
    }
  };

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    seekToGlobal(lesson.startSec + ratio * lessonDuration);
  };

  const speakText = (text: string, lang: StudyLanguage = studyLang) => {
    if (!("speechSynthesis" in window)) {
      onNotify("Speech synthesis is not available in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const picked = voices.find((v) => v.name === ttsVoiceName);
    const langMatch = voices.find((v) =>
      v.lang.toLowerCase().startsWith(LANG_META[lang].bcp47.slice(0, 2))
    );
    if (picked && lang === defaultLanguage) utter.voice = picked;
    else if (langMatch) utter.voice = langMatch;
    utter.lang = LANG_META[lang].bcp47;
    utter.rate = Math.min(1.5, Math.max(0.8, ttsRate));
    utter.onstart = () => setSpeechStatus("speaking");
    utter.onend = () => setSpeechStatus("idle");
    utter.onerror = () => setSpeechStatus("idle");
    window.speechSynthesis.speak(utter);
  };

  const togglePauseSpeech = () => {
    if (!("speechSynthesis" in window)) return;
    if (speechStatus === "speaking") {
      window.speechSynthesis.pause();
      setSpeechStatus("paused");
    } else if (speechStatus === "paused") {
      window.speechSynthesis.resume();
      setSpeechStatus("speaking");
    }
  };

  const stopSpeech = () => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeechStatus("idle");
  };

  const handleReadStudyNotes = () => {
    const text = [
      lesson.title,
      activeStudyBlock.summary,
      ...activeStudyBlock.takeaways,
      activeStudyBlock.actionable,
    ].join(". ");
    speakText(text, studyLang);
  };

  const handleNoteInput = (value: string) => {
    if (lockedTimestamp === null && value.trim().length > 0) {
      setLockedTimestamp(Math.floor(currentGlobalSec));
    } else if (value.length === 0) {
      setLockedTimestamp(null);
    }
    setNoteDraft(value);
  };

  const handleSubmitNote = () => {
    const trimmed = noteDraft.trim();
    if (!trimmed) return;
    const ts = lockedTimestamp !== null ? lockedTimestamp : Math.floor(currentGlobalSec);
    onAddNote(ts, trimmed);
    setNoteDraft("");
    setLockedTimestamp(null);
  };

  const startDictation = (target: "note" | "feynman") => {
    const SpeechRec = getSpeechRecConstructor();
    if (!SpeechRec) {
      onNotify("Voice dictation is not supported in this browser.");
      return;
    }

    if ((target === "note" && isDictatingNote) || (target === "feynman" && isDictatingFeynman)) {
      recognitionRef.current?.stop();
      setIsDictatingNote(false);
      setIsDictatingFeynman(false);
      return;
    }

    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }

    const rec = new SpeechRec();
    rec.lang = LANG_META[studyLang].bcp47;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event: SpeechRecognitionEvent) => {
      const transcript = event.results[0]?.[0]?.transcript || "";
      if (target === "note") {
        handleNoteInput(`${noteDraft ? `${noteDraft} ` : ""}${transcript}`.trim());
      } else {
        setFeynmanText((prev) => `${prev ? `${prev} ` : ""}${transcript}`.trim());
      }
    };
    rec.onend = () => {
      setIsDictatingNote(false);
      setIsDictatingFeynman(false);
    };
    rec.onerror = () => {
      setIsDictatingNote(false);
      setIsDictatingFeynman(false);
      onNotify("Could not capture audio. Please try typing or check mic permissions.");
    };
    recognitionRef.current = rec;
    if (target === "note") {
      if (lockedTimestamp === null) setLockedTimestamp(Math.floor(currentGlobalSec));
      setIsDictatingNote(true);
    } else {
      setIsDictatingFeynman(true);
    }
    rec.start();
  };

  const handleGradeFeynman = async () => {
    if (feynmanText.trim().length < 15) {
      setFeynmanError("Write or dictate at least one full sentence explaining the concept.");
      return;
    }
    setFeynmanBusy(true);
    setFeynmanError("");
    try {
      const res = await fetch("/api/practice/feynman", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonTitle: lesson.title,
          lessonSummary: `${lesson.summary}\n${lesson.keyTakeaways.join("\n")}`,
          explanation: feynmanText.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Grading failed.");
      onSaveFeynmanResult(lesson.id, data as FeynmanResult);
      onNotify(`Feynman score: ${data.score}/100`);
    } catch (err) {
      setFeynmanError(err instanceof Error ? err.message : "Could not grade explanation.");
    } finally {
      setFeynmanBusy(false);
    }
  };

  const safeExternalWatchUrl = useMemo(() => {
    if (course.videoId) {
      return `https://www.youtube.com/watch?v=${course.videoId}&t=${Math.floor(currentGlobalSec)}s`;
    }
    if (isSafeExternalUrl(course.youtubeUrl)) return course.youtubeUrl;
    return "";
  }, [course.videoId, course.youtubeUrl, currentGlobalSec]);

  const latestFeynman = lesson.feynmanHistory?.[0] || null;
  const displayLockedTime =
    lockedTimestamp !== null ? lockedTimestamp : Math.floor(currentGlobalSec);

  return (
    <div className="max-w-3xl mx-auto px-3.5 sm:px-5 pt-3 pb-28 space-y-4">
      {/* Lesson Navigation Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] flex items-center gap-2 min-w-0 text-left text-[#1E2019] dark:text-[#F2F2EC] hover:text-[#4E5E2A] dark:hover:text-[#8FA553] transition"
        >
          <ArrowLeft className="w-5 h-5 shrink-0" />
          <span className="text-[15px] font-medium truncate">
            {course.courseTitle}
          </span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={!prevLesson}
            onClick={() => prevLesson && onSelectLesson(prevLesson.id)}
            aria-label="Previous lesson"
            className="w-11 h-11 rounded-full border border-[#E5E4DC] dark:border-[#2E3328] bg-white dark:bg-[#1D201A] flex items-center justify-center text-[#1E2019] dark:text-[#F2F2EC] disabled:opacity-35 hover:bg-[#EEF0E5] dark:hover:bg-[#252A20] transition"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            disabled={!nextLesson}
            onClick={() => nextLesson && onSelectLesson(nextLesson.id)}
            aria-label="Next lesson"
            className="w-11 h-11 rounded-full border border-[#E5E4DC] dark:border-[#2E3328] bg-white dark:bg-[#1D201A] flex items-center justify-center text-[#1E2019] dark:text-[#F2F2EC] disabled:opacity-35 hover:bg-[#EEF0E5] dark:hover:bg-[#252A20] transition"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Dual-Mode 16:9 Player + Custom Olive Controls Bar */}
      <div
        ref={playerWrapperRef}
        className="rounded-3xl overflow-hidden bg-[#181A14] border border-[#E5E4DC] dark:border-[#2E3328] shadow-sm"
      >
        <div
          className={`relative w-full bg-[#181A14] ${
            isFallbackMode ? "min-h-[250px] sm:aspect-video flex flex-col" : "aspect-video"
          }`}
        >
          {/* Primary YouTube IFrame container */}
          <div
            ref={ytContainerRef}
            className={`absolute inset-0 w-full h-full ${isFallbackMode ? "hidden" : "block"}`}
          />

          {/* Reliable Chapter Visual Player Fallback */}
          {isFallbackMode && (
            <div className="relative flex-1 w-full flex flex-col justify-between gap-3 p-4 sm:p-6 overflow-hidden">
              <img
                src={lesson.thumbnailUrl || course.thumbnailUrl}
                alt={lesson.title}
                className="absolute inset-0 w-full h-full object-cover opacity-40"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#141612]/95 via-[#141612]/65 to-[#141612]/40" />

              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-sm text-[#E8EDD9] border border-white/15">
                  <Sparkles className="w-3.5 h-3.5" />
                  {fallbackReason || "Chapter Visual Player"}
                </span>
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-black/45 text-white tabular-nums">
                  Lesson {lesson.order} of {course.lessons.length}
                </span>
              </div>

              <div className="relative z-10 flex flex-col items-center text-center my-auto px-2">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? "Pause lesson" : "Play lesson"}
                  className="w-16 h-16 rounded-full bg-[#4E5E2A] hover:bg-[#3F4C22] text-white shadow-xl flex items-center justify-center mb-3 transition active:scale-95 border-2 border-white/25"
                >
                  {isPlaying ? (
                    <Pause className="w-7 h-7" fill="currentColor" />
                  ) : (
                    <Play className="w-7 h-7 ml-1" fill="currentColor" />
                  )}
                </button>
                <h2 className="text-base sm:text-xl font-bold text-white line-clamp-2 max-w-lg">
                  {lesson.title}
                </h2>
                <p className="text-xs sm:text-sm text-white/80 line-clamp-2 max-w-md mt-1">
                  {lesson.summary}
                </p>
              </div>

              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleReadStudyNotes}
                  className="min-h-[38px] px-3 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white text-xs font-semibold inline-flex items-center gap-1.5 border border-white/20 transition"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Read notes aloud
                </button>
                {safeExternalWatchUrl && (
                  <a
                    href={safeExternalWatchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[38px] px-3 rounded-full bg-black/55 hover:bg-black/75 text-white text-xs font-semibold inline-flex items-center gap-1.5 border border-white/20 transition"
                  >
                    Open at {formatMMSS(currentGlobalSec)} on YouTube
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Rolling CC Captions Overlay (YouTube iframe mode only) */}
          {!isFallbackMode && showCaptions && activeCaption && (
            <div className="absolute bottom-3 inset-x-3 z-20 flex justify-center pointer-events-none">
              <div className="bg-black/82 text-white text-xs sm:text-sm px-3.5 py-1.5 rounded-xl max-w-[92%] text-center leading-snug backdrop-blur-sm space-y-0.5">
                <p>{activeCaption.text}</p>
                {dubEnabled &&
                  dubBilingualCaptions &&
                  activeCaption.originalText &&
                  activeCaption.originalText !== activeCaption.text && (
                    <p className="text-[11px] text-white/70">{activeCaption.originalText}</p>
                  )}
              </div>
            </div>
          )}
        </div>

        {/* Clean CC Captions Strip (Chapter Visual Player fallback mode) */}
        {isFallbackMode && showCaptions && activeCaption && (
          <div className="bg-[#121410] border-t border-white/10 px-4 py-2 text-center space-y-0.5">
            <p className="text-xs sm:text-[13px] text-white/95 leading-snug">
              {activeCaption.text}
            </p>
            {dubEnabled &&
              dubBilingualCaptions &&
              activeCaption.originalText &&
              activeCaption.originalText !== activeCaption.text && (
                <p className="text-[11px] text-white/60 leading-snug">
                  {activeCaption.originalText}
                </p>
              )}
          </div>
        )}

        {/* Custom Olive Controls Bar */}
        <div className="bg-[#1B1D17] px-2.5 sm:px-4 pt-2.5 pb-2 space-y-1.5">
          {/* Interactive Scrubber */}
          <div
            role="slider"
            tabIndex={0}
            aria-label="Lesson progress"
            aria-valuemin={0}
            aria-valuemax={lessonDuration}
            aria-valuenow={Math.round(elapsedSec)}
            onClick={handleScrub}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") seekToGlobal(currentGlobalSec + 10);
              if (e.key === "ArrowLeft") seekToGlobal(currentGlobalSec - 10);
            }}
            className="relative h-5 flex items-center cursor-pointer group"
          >
            <div className="w-full h-1.5 rounded-full bg-white/20 overflow-hidden">
              <div
                className="h-full bg-[#A8BF65] rounded-full transition-all duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span
              className="absolute w-3.5 h-3.5 rounded-full bg-[#B4CE6B] shadow-md -translate-x-1/2 pointer-events-none"
              style={{ left: `${progressPct}%` }}
            />
          </div>

          {/* Controls Row */}
          <div className="flex items-center justify-between gap-2 text-white">
            <div className="flex items-center gap-0.5 sm:gap-1 min-w-0 shrink-0">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? "Pause" : "Play"}
                className="min-h-[44px] min-w-[34px] sm:min-w-[40px] flex items-center justify-center rounded-lg hover:bg-white/10 transition"
              >
                {isPlaying ? <Pause className="w-[18px] h-[18px] sm:w-5 sm:h-5" /> : <Play className="w-[18px] h-[18px] sm:w-5 sm:h-5" />}
              </button>
              <button
                type="button"
                onClick={() => seekToGlobal(currentGlobalSec - 10)}
                aria-label="Rewind 10 seconds"
                className="min-h-[44px] min-w-[32px] sm:min-w-[38px] flex items-center justify-center rounded-lg hover:bg-white/10 transition"
              >
                <RotateCcw className="w-[16px] h-[16px] sm:w-[18px] sm:h-[18px]" />
              </button>
              <button
                type="button"
                onClick={() => seekToGlobal(currentGlobalSec + 10)}
                aria-label="Forward 10 seconds"
                className="min-h-[44px] min-w-[32px] sm:min-w-[38px] flex items-center justify-center rounded-lg hover:bg-white/10 transition"
              >
                <RotateCw className="w-[16px] h-[16px] sm:w-[18px] sm:h-[18px]" />
              </button>
              <span className="text-[11px] sm:text-[13px] text-white/90 tabular-nums whitespace-nowrap ml-0.5 sm:ml-1 pr-1">
                {formatMMSS(elapsedSec)} <span className="text-white/50">/</span>{" "}
                {formatMMSS(lessonDuration)}
              </span>
            </div>

            <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (dubEnabled) {
                    onNotify("Original voice is muted while AI Voice-Over is ON.");
                    return;
                  }
                  setManualOriginalMute((m) => !m);
                }}
                aria-label={effectiveOriginalMuted ? "Unmute original video audio" : "Mute original video audio"}
                aria-pressed={effectiveOriginalMuted}
                title={dubEnabled ? "Original muted for AI dubbing" : "Mute original audio"}
                className={`min-h-[44px] min-w-[32px] sm:min-w-[38px] flex items-center justify-center rounded-lg transition ${
                  effectiveOriginalMuted
                    ? "text-[#B4CE6B] bg-white/10"
                    : "text-white/80 hover:bg-white/10"
                }`}
              >
                {effectiveOriginalMuted ? (
                  <VolumeX className="w-[16px] h-[16px] sm:w-[18px] sm:h-[18px]" />
                ) : (
                  <Volume2 className="w-[16px] h-[16px] sm:w-[18px] sm:h-[18px]" />
                )}
              </button>
              <button
                type="button"
                onClick={onToggleCaptions}
                aria-label="Toggle rolling captions"
                aria-pressed={showCaptions}
                className={`min-h-[44px] min-w-[32px] sm:min-w-[38px] flex items-center justify-center rounded-lg transition ${
                  showCaptions
                    ? "text-[#B4CE6B] bg-white/10"
                    : "text-white/65 hover:bg-white/10"
                }`}
              >
                <Subtitles className="w-[16px] h-[16px] sm:w-[18px] sm:h-[18px]" />
              </button>
              <button
                type="button"
                onClick={handleCycleSpeed}
                aria-label="Change playback speed"
                className="min-h-[44px] px-1.5 sm:px-2 rounded-lg hover:bg-white/10 text-[11px] sm:text-[13px] font-semibold tabular-nums transition"
              >
                {playbackRate}x
              </button>
              <button
                type="button"
                onClick={handleToggleFullscreen}
                aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                className="min-h-[44px] min-w-[32px] sm:min-w-[38px] flex items-center justify-center rounded-lg hover:bg-white/10 transition"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-[16px] h-[16px] sm:w-[18px] sm:h-[18px]" />
                ) : (
                  <Maximize2 className="w-[16px] h-[16px] sm:w-[18px] sm:h-[18px]" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* AI Translated Voice-Over & Chapter Transcript Sync */}
      <section
        aria-label="Translated AI Voice-Over controls"
        className="bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] rounded-2xl p-3 sm:p-3.5 space-y-2.5 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleDub}
              aria-pressed={dubEnabled}
              className={`min-h-[42px] px-3.5 sm:px-4 rounded-full text-xs sm:text-[13px] font-bold inline-flex items-center gap-1.5 transition active:scale-[0.98] whitespace-nowrap ${
                dubEnabled
                  ? "bg-[#4E5E2A] hover:bg-[#3F4C22] dark:bg-[#8FA553] dark:hover:bg-[#7f9447] text-white dark:text-[#141612]"
                  : "bg-[#EEF0E5] hover:bg-[#E8EDD9] dark:bg-[#252A20] text-[#3F4C22] dark:text-[#8FA553]"
              }`}
            >
              {dubEnabled ? (
                <VolumeX className="w-4 h-4 shrink-0" />
              ) : (
                <Languages className="w-4 h-4 shrink-0" />
              )}
              <span>{dubEnabled ? "Dub ON" : "Translate Dub"}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {dubEnabled && (
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#E8EDD9] dark:bg-[#252A20] text-[#3F4C22] dark:text-[#8FA553] inline-flex items-center gap-1 whitespace-nowrap">
                {dubTranslating || dubSynthesizing ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    {dubTranslating ? "Translating…" : "Voicing…"}
                  </>
                ) : dubSpeaking ? (
                  <>
                    <Volume2 className="w-3 h-3" />
                    Dubbing
                  </>
                ) : (
                  "Muted orig."
                )}
              </span>
            )}

            <button
              type="button"
              disabled={dubTranslating || dubSynthesizing}
              onClick={async () => {
                const cues = translatedCues && translatedCues.length > 0
                  ? translatedCues
                  : await ensureLessonTranslated(dubLanguage);
                if (!cues || cues.length === 0) return;
                const idx = activeCueIndex >= 0 ? activeCueIndex : 0;
                const target = cues[idx] || cues[0];
                const cueDur = Math.max(4, target.endSec - target.startSec);
                void playDubCue(idx, target.text, cueDur);
              }}
              className="min-h-[38px] px-3 rounded-full border border-[#E5E4DC] dark:border-[#2E3328] bg-[#F7F6F0] dark:bg-[#141612] hover:bg-[#EEF0E5] dark:hover:bg-[#252A20] text-xs font-semibold text-[#1E2019] dark:text-[#F2F2EC] inline-flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
            >
              <Play className="w-3 h-3" fill="currentColor" />
              Preview
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 items-start">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold leading-none text-[#626656] dark:text-[#A5AA98]">
              Language
            </span>
            <select
              aria-label="Voice-over target language"
              value={dubLanguage}
              onChange={(e) => {
                const nextLang = e.target.value as DubLanguageCode;
                stopDubAudio();
                lastPlayedCueKeyRef.current = null;
                onChangeDubLanguage(nextLang);
              }}
              className="w-full h-[42px] rounded-xl bg-[#F7F6F0] dark:bg-[#141612] border border-[#E5E4DC] dark:border-[#2E3328] px-2.5 text-xs sm:text-sm font-medium text-[#1E2019] dark:text-[#F2F2EC]"
            >
              {DUB_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold leading-none text-[#626656] dark:text-[#A5AA98]">
              Voice Character
            </span>
            <select
              aria-label="Voice-over AI voice"
              value={dubVoice}
              onChange={(e) => {
                const nextVoice = e.target.value as DubVoiceCharacter;
                stopDubAudio();
                lastPlayedCueKeyRef.current = null;
                onChangeDubVoice(nextVoice);
              }}
              className="w-full h-[42px] rounded-xl bg-[#F7F6F0] dark:bg-[#141612] border border-[#E5E4DC] dark:border-[#2E3328] px-2.5 text-xs sm:text-sm font-medium text-[#1E2019] dark:text-[#F2F2EC]"
            >
              {DUB_VOICES.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#626656] dark:text-[#A5AA98]">
          <p className="leading-snug">
            {dubVoice === "auto"
              ? `Chapter match: ${resolvedVoicePersona.characterLabel} · ${activeDubLangMeta.englishName}`
              : `Voice: ${resolvedVoicePersona.characterLabel} · ${activeDubLangMeta.englishName}`}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={dubBilingualCaptions}
                onChange={onToggleDubBilingual}
                className="w-3.5 h-3.5 accent-[#4E5E2A]"
              />
              Original line
            </label>
          </div>
        </div>

        {/* Synced Chapter Transcript Toggle & Editor */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 border-t border-[#E5E4DC]/80 dark:border-[#2E3328]">
          <button
            type="button"
            onClick={() => setTranscriptOpen((v) => !v)}
            className="text-xs font-semibold text-[#4E5E2A] dark:text-[#8FA553] hover:underline inline-flex items-center gap-1.5 min-h-[34px]"
          >
            <Subtitles className="w-3.5 h-3.5" />
            {transcriptOpen ? "Hide chapter transcript" : `Chapter transcript (${sourceCues.length} lines)`}
          </button>
          <button
            type="button"
            onClick={() => {
              setTranscriptOpen(true);
              setEditingTranscript((v) => !v);
            }}
            className="text-[11px] font-semibold text-[#626656] dark:text-[#A5AA98] hover:text-[#1E2019] dark:hover:text-[#F2F2EC] inline-flex items-center gap-1 min-h-[34px]"
          >
            <Pencil className="w-3 h-3" />
            {editingTranscript ? "Cancel edit" : lesson.transcript ? "Edit transcript" : "Paste transcript"}
          </button>
        </div>

        {transcriptOpen && (
          <div className="space-y-2">
            {editingTranscript ? (
              <div className="space-y-2">
                <textarea
                  rows={5}
                  value={transcriptDraft}
                  onChange={(e) => setTranscriptDraft(e.target.value)}
                  placeholder={"Paste chapter transcript (optional timestamps):\n[00:00] Welcome to this chapter...\n[00:35] Key idea explained..."}
                  className="w-full rounded-xl bg-[#F7F6F0] dark:bg-[#141612] border border-[#E5E4DC] dark:border-[#2E3328] p-2.5 text-xs text-[#1E2019] dark:text-[#F2F2EC] leading-relaxed"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSaveTranscript(lesson.id, transcriptDraft.trim());
                      setEditingTranscript(false);
                      lastPlayedCueKeyRef.current = null;
                      if (dubEnabled) void ensureLessonTranslated(dubLanguage, true);
                    }}
                    className="min-h-[38px] px-4 rounded-full bg-[#4E5E2A] dark:bg-[#8FA553] text-white dark:text-[#141612] text-xs font-bold"
                  >
                    Save &amp; Sync Dub
                  </button>
                </div>
              </div>
            ) : (
              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                {(dubEnabled && translatedCues && translatedCues.length > 0
                  ? translatedCues
                  : sourceCues.map((c) => ({ ...c, originalText: c.text }))
                ).map((cue, idx) => {
                  const isActive = idx === activeCueIndex;
                  return (
                    <button
                      key={`${idx}-${cue.startSec}`}
                      type="button"
                      onClick={() => {
                        seekToGlobal(cue.startSec);
                        if (dubEnabled) {
                          void playDubCue(idx, cue.text, Math.max(4, cue.endSec - cue.startSec));
                        }
                      }}
                      className={`w-full text-left rounded-xl px-2.5 py-2 border transition ${
                        isActive
                          ? "bg-[#E8EDD9] dark:bg-[#252A20] border-[#4E5E2A]/40 dark:border-[#8FA553]/45"
                          : "bg-[#F7F6F0]/70 dark:bg-[#141612] border-transparent hover:border-[#E5E4DC] dark:hover:border-[#2E3328]"
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <span className="text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10 text-[#3F4C22] dark:text-[#8FA553] shrink-0 mt-0.5">
                          {formatMMSSPadded(cue.startSec)}
                        </span>
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-xs font-medium text-[#1E2019] dark:text-[#F2F2EC] leading-snug">
                            {cue.text}
                          </p>
                          {dubEnabled &&
                            dubBilingualCaptions &&
                            cue.originalText &&
                            cue.originalText !== cue.text && (
                              <p className="text-[11px] text-[#626656] dark:text-[#A5AA98] leading-snug">
                                {cue.originalText}
                              </p>
                            )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {dubFallbackNotice && (
          <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 rounded-xl px-3 py-1.5">
            {dubFallbackNotice}
          </p>
        )}

        {dubError && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 px-3 py-2 text-[11px] text-red-700 dark:text-red-300">
            <span className="truncate">{dubError}</span>
            <button
              type="button"
              onClick={() => void ensureLessonTranslated(dubLanguage)}
              className="font-bold underline shrink-0"
            >
              Retry
            </button>
          </div>
        )}
      </section>

      {/* Completion Row */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onToggleComplete(lesson.id)}
          className={`min-h-[46px] px-5 rounded-full text-[15px] font-semibold inline-flex items-center gap-2 transition active:scale-[0.98] ${
            lesson.completed
              ? "bg-[#E8EDD9] dark:bg-[#252A20] text-[#3F4C22] dark:text-[#8FA553] border border-[#4E5E2A]/35"
              : "bg-[#4E5E2A] hover:bg-[#3F4C22] dark:bg-[#8FA553] dark:hover:bg-[#7f9447] text-white dark:text-[#141612] shadow-sm"
          }`}
        >
          <Check className="w-[18px] h-[18px]" strokeWidth={2.5} />
          {lesson.completed ? "Completed ✓" : "Mark as completed"}
        </button>

        <div className="flex items-center gap-2.5">
          <span className="text-[14px] font-medium text-[#626656] dark:text-[#A5AA98]">
            Autoplay
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={autoplay}
            aria-label="Toggle autoplay next lesson"
            onClick={onToggleAutoplay}
            className={`relative w-12 h-7 rounded-full transition-colors ${
              autoplay
                ? "bg-[#4E5E2A] dark:bg-[#8FA553]"
                : "bg-[#D5D6CC] dark:bg-[#34392E]"
            }`}
          >
            <span
              className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                autoplay ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </div>

      {/* Lesson Info Card + Creator Card */}
      <section className="space-y-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            {lesson.optionalReview && (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#EEF0E5] dark:bg-[#252A20] text-[#4E5E2A] dark:text-[#8FA553]">
                Optional Review
              </span>
            )}
            {lesson.weakModuleFlag && (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                Priority Focus
              </span>
            )}
            <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#EEF0E5] dark:bg-[#252A20] text-[#626656] dark:text-[#A5AA98]">
              {course.sourceLabel}
            </span>
          </div>
          <h1 className="text-[24px] sm:text-[28px] leading-[1.18] font-bold tracking-tight text-[#1E2019] dark:text-[#F2F2EC]">
            {lesson.title}
          </h1>
          <p className="mt-2 text-[14px] sm:text-[15px] leading-relaxed text-[#626656] dark:text-[#A5AA98]">
            <span className="font-semibold text-[#1E2019] dark:text-[#F2F2EC]">
              {lesson.durationLabel}
            </span>{" "}
            · {lesson.summary}
          </p>
        </div>

        {/* Creator Card */}
        <div className="bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] rounded-2xl p-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-11 h-11 rounded-full bg-[#E8EDD9] dark:bg-[#252A20] text-[#3F4C22] dark:text-[#8FA553] font-bold text-sm flex items-center justify-center shrink-0">
              {getChannelInitials(course.creatorName)}
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-bold text-[#1E2019] dark:text-[#F2F2EC] truncate">
                {course.creatorName}
              </p>
              <p className="text-xs text-[#626656] dark:text-[#A5AA98] truncate">
                {course.subscriberLabel}
              </p>
            </div>
          </div>

          {safeExternalWatchUrl ? (
            <a
              href={safeExternalWatchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-3.5 rounded-full border border-[#E5E4DC] dark:border-[#2E3328] bg-[#F7F6F0] dark:bg-[#141612] text-xs sm:text-sm font-semibold text-[#1E2019] dark:text-[#F2F2EC] hover:bg-[#EEF0E5] dark:hover:bg-[#252A20] inline-flex items-center gap-1 shrink-0 whitespace-nowrap transition"
            >
              YouTube
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          ) : (
            <button
              type="button"
              onClick={() => onAskTutor(`Tell me key takeaways about "${lesson.title}"`)}
              className="min-h-[40px] px-3.5 rounded-full border border-[#E5E4DC] dark:border-[#2E3328] bg-[#EEF0E5] dark:bg-[#252A20] text-xs sm:text-sm font-semibold text-[#3F4C22] dark:text-[#8FA553] inline-flex items-center gap-1 shrink-0 whitespace-nowrap transition"
            >
              Ask Tutor
              <Sparkles className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </section>

      {/* Dual Quick-Action Cards: Quiz & Lessons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onOpenQuiz}
          className="min-h-[76px] bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] hover:border-[#4E5E2A]/40 rounded-2xl p-3.5 flex items-center gap-3 text-left transition active:scale-[0.98]"
        >
          <span className="w-10 h-10 rounded-xl bg-[#E8EDD9] dark:bg-[#252A20] text-[#4E5E2A] dark:text-[#8FA553] flex items-center justify-center shrink-0">
            <HelpCircle className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[15px] font-bold text-[#1E2019] dark:text-[#F2F2EC]">Quiz</p>
            <p className="text-xs text-[#626656] dark:text-[#A5AA98] truncate">
              {lesson.quizQuestions.length} Qs
              {typeof lesson.bestQuizScore === "number"
                ? ` · Best ${lesson.bestQuizScore}%`
                : ""}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => syllabusRef.current?.scrollIntoView({ behavior: "smooth" })}
          className="min-h-[76px] bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] hover:border-[#4E5E2A]/40 rounded-2xl p-3.5 flex items-center gap-3 text-left transition active:scale-[0.98]"
        >
          <span className="w-10 h-10 rounded-xl bg-[#EEF0E5] dark:bg-[#252A20] text-[#4E5E2A] dark:text-[#8FA553] flex items-center justify-center shrink-0">
            <ListChecks className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[15px] font-bold text-[#1E2019] dark:text-[#F2F2EC]">
              Lessons
            </p>
            <p className="text-xs text-[#626656] dark:text-[#A5AA98] truncate">
              Day {lesson.dayNumber} and the rest
            </p>
          </div>
        </button>
      </div>

      {/* Tabbed Study Panel */}
      <section className="bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] rounded-3xl overflow-hidden shadow-sm">
        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Study workspace tabs"
          className="grid grid-cols-3 border-b border-[#E5E4DC] dark:border-[#2E3328] bg-[#F7F6F0]/60 dark:bg-[#141612]/40 p-1.5 gap-1"
        >
          {(
            [
              { id: "notes", label: "My notes", icon: NotebookPen, badge: lessonNotes.length },
              { id: "study", label: "Study notes", icon: Sparkles, badge: 0 },
              { id: "practice", label: "Practice", icon: Brain, badge: dueCountForLesson },
            ] as const
          ).map(({ id, label, icon: Icon, badge }) => {
            const active = studyTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStudyTab(id)}
                className={`min-h-[44px] px-2 rounded-2xl text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition whitespace-nowrap ${
                  active
                    ? "bg-white dark:bg-[#1D201A] text-[#4E5E2A] dark:text-[#8FA553] shadow-sm border border-[#E5E4DC] dark:border-[#2E3328]"
                    : "text-[#626656] dark:text-[#A5AA98] hover:text-[#1E2019] dark:hover:text-[#F2F2EC]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
                {badge > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#E8EDD9] dark:bg-[#252A20] text-[#3F4C22] dark:text-[#8FA553] text-[10px] font-bold tabular-nums">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Tab 1: My notes */}
        {studyTab === "notes" && (
          <div className="p-4 space-y-4">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8EDD9] dark:bg-[#252A20] text-[#3F4C22] dark:text-[#8FA553] text-xs font-semibold tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  {formatMMSSPadded(displayLockedTime)} · at the video&apos;s time
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setLockedTimestamp(Math.floor(currentGlobalSec));
                    notesTextareaRef.current?.focus();
                  }}
                  className="text-xs font-semibold text-[#4E5E2A] dark:text-[#8FA553] underline underline-offset-2 min-h-[36px] px-1"
                >
                  Use the video&apos;s time now
                </button>
              </div>

              <textarea
                ref={notesTextareaRef}
                value={noteDraft}
                onChange={(e) => handleNoteInput(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                    e.preventDefault();
                    handleSubmitNote();
                  }
                }}
                rows={3}
                placeholder="What clicked at this moment? The time is taken when you start typing."
                className="w-full rounded-2xl border border-[#E5E4DC] dark:border-[#2E3328] bg-[#F7F6F0] dark:bg-[#141612] px-3.5 py-3 text-sm text-[#1E2019] dark:text-[#F2F2EC] placeholder:text-[#626656]/75 focus:outline-none focus:ring-2 focus:ring-[#4E5E2A]/35 resize-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[#626656] dark:text-[#A5AA98]">
                  Ctrl/Cmd + Enter to add
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startDictation("note")}
                    aria-label={isDictatingNote ? "Stop voice dictation" : "Voice dictate note"}
                    className={`min-h-[44px] px-3.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                      isDictatingNote
                        ? "bg-red-50 border-red-300 text-red-700 dark:bg-red-950/50 dark:border-red-700 dark:text-red-300"
                        : "bg-[#EEF0E5] border-[#E5E4DC] text-[#3F4C22] dark:bg-[#252A20] dark:border-[#2E3328] dark:text-[#8FA553]"
                    }`}
                  >
                    {isDictatingNote ? (
                      <MicOff className="w-4 h-4" />
                    ) : (
                      <Mic className="w-4 h-4" />
                    )}
                    {isDictatingNote ? "Listening…" : "Dictate"}
                  </button>
                  <button
                    type="button"
                    disabled={!noteDraft.trim()}
                    onClick={handleSubmitNote}
                    className="min-h-[44px] px-5 rounded-full bg-[#4E5E2A] hover:bg-[#3F4C22] dark:bg-[#8FA553] dark:hover:bg-[#7f9447] text-white dark:text-[#141612] text-sm font-semibold disabled:opacity-45 transition"
                  >
                    Add note
                  </button>
                </div>
              </div>
            </div>

            {lessonNotes.length === 0 ? (
              <div className="rounded-2xl bg-[#EEF0E5]/70 dark:bg-[#252A20]/50 border border-dashed border-[#D5D6CC] dark:border-[#34392E] px-4 py-6 text-center">
                <p className="text-sm font-medium text-[#626656] dark:text-[#A5AA98]">
                  No notes yet — add one above
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {lessonNotes.map((note) => (
                  <li
                    key={note.id}
                    className="rounded-2xl bg-[#F7F6F0] dark:bg-[#141612] border border-[#E5E4DC] dark:border-[#2E3328] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => seekToGlobal(note.timestampSec)}
                        className="min-h-[34px] px-3 rounded-full bg-[#4E5E2A] hover:bg-[#3F4C22] dark:bg-[#8FA553] text-white dark:text-[#141612] text-xs font-bold tabular-nums inline-flex items-center gap-1 transition"
                      >
                        <Play className="w-3 h-3" fill="currentColor" />
                        {formatMMSSPadded(note.timestampSec)}
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => speakText(note.text, "en")}
                          aria-label="Read note aloud"
                          className="w-9 h-9 rounded-full hover:bg-[#EEF0E5] dark:hover:bg-[#252A20] flex items-center justify-center text-[#626656] dark:text-[#A5AA98]"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(note.id);
                            setEditingNoteText(note.text);
                          }}
                          aria-label="Edit note"
                          className="w-9 h-9 rounded-full hover:bg-[#EEF0E5] dark:hover:bg-[#252A20] flex items-center justify-center text-[#626656] dark:text-[#A5AA98]"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteNote(note.id)}
                          aria-label="Delete note"
                          className="w-9 h-9 rounded-full hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center text-[#626656] hover:text-red-600 dark:text-[#A5AA98]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {editingNoteId === note.id ? (
                      <div className="space-y-2">
                        <textarea
                          value={editingNoteText}
                          onChange={(e) => setEditingNoteText(e.target.value)}
                          rows={2}
                          className="w-full rounded-xl border border-[#E5E4DC] dark:border-[#2E3328] bg-white dark:bg-[#1D201A] p-2.5 text-sm text-[#1E2019] dark:text-[#F2F2EC]"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingNoteId(null)}
                            className="min-h-[38px] px-3 rounded-full text-xs font-semibold bg-[#EEF0E5] dark:bg-[#252A20] text-[#1E2019] dark:text-[#F2F2EC]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (editingNoteText.trim()) {
                                onUpdateNote(note.id, editingNoteText.trim());
                              }
                              setEditingNoteId(null);
                            }}
                            className="min-h-[38px] px-4 rounded-full text-xs font-semibold bg-[#4E5E2A] text-white"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm leading-relaxed text-[#1E2019] dark:text-[#F2F2EC]">
                        {note.text}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Tab 2: Study notes */}
        {studyTab === "study" && (
          <div className="p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-full bg-[#EEF0E5] dark:bg-[#252A20] p-1 gap-1">
                {(["en", "te", "hi"] as StudyLanguage[]).map((lng) => (
                  <button
                    key={lng}
                    type="button"
                    onClick={() => {
                      setStudyLang(lng);
                      stopSpeech();
                    }}
                    className={`min-h-[36px] px-3.5 rounded-full text-xs font-semibold transition ${
                      studyLang === lng
                        ? "bg-[#4E5E2A] dark:bg-[#8FA553] text-white dark:text-[#141612] shadow-sm"
                        : "text-[#626656] dark:text-[#A5AA98] hover:text-[#1E2019] dark:hover:text-[#F2F2EC]"
                    }`}
                  >
                    {LANG_META[lng].label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                {speechStatus === "idle" ? (
                  <button
                    type="button"
                    onClick={handleReadStudyNotes}
                    className="min-h-[40px] px-3.5 rounded-full bg-[#E8EDD9] dark:bg-[#252A20] text-[#3F4C22] dark:text-[#8FA553] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Volume2 className="w-4 h-4" />
                    Read Aloud
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={togglePauseSpeech}
                      className="min-h-[40px] px-3 rounded-full bg-[#4E5E2A] text-white text-xs font-semibold inline-flex items-center gap-1"
                    >
                      {speechStatus === "speaking" ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          Pause
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          Resume
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={stopSpeech}
                      aria-label="Stop reading aloud"
                      className="min-h-[40px] min-w-[40px] rounded-full bg-[#EEF0E5] dark:bg-[#252A20] text-[#1E2019] dark:text-[#F2F2EC] flex items-center justify-center"
                    >
                      <Square className="w-3.5 h-3.5" fill="currentColor" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() =>
                    onAskTutor(
                      `Explain "${lesson.title}" simply in ${LANG_META[studyLang].label} using the study notes.`
                    )
                  }
                  className="min-h-[40px] px-3.5 rounded-full border border-[#4E5E2A]/35 dark:border-[#8FA553]/40 text-[#4E5E2A] dark:text-[#8FA553] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#E8EDD9]/60 dark:hover:bg-[#252A20] transition"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Ask Tutor about this
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl bg-[#F7F6F0] dark:bg-[#141612] border border-[#E5E4DC] dark:border-[#2E3328] p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#4E5E2A] dark:text-[#8FA553] mb-1.5">
                  Core Concept Summary
                </h3>
                <p className="text-sm leading-relaxed text-[#1E2019] dark:text-[#F2F2EC]">
                  {activeStudyBlock.summary}
                </p>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#4E5E2A] dark:text-[#8FA553] mb-2">
                  Key Bullet Takeaways
                </h3>
                <ul className="space-y-2">
                  {activeStudyBlock.takeaways.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-sm leading-relaxed text-[#1E2019] dark:text-[#F2F2EC]"
                    >
                      <span className="mt-1.5 w-2 h-2 rounded-full bg-[#4E5E2A] dark:bg-[#8FA553] shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {(activeStudyBlock.glossary?.length || lesson.glossary.length) > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#4E5E2A] dark:text-[#8FA553] mb-2">
                    Important Terms &amp; Glossary
                  </h3>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {(activeStudyBlock.glossary?.length
                      ? activeStudyBlock.glossary
                      : lesson.glossary
                    ).map((g, i) => (
                      <div
                        key={i}
                        className="rounded-2xl bg-[#EEF0E5]/70 dark:bg-[#252A20]/70 border border-[#E5E4DC] dark:border-[#2E3328] p-3"
                      >
                        <p className="text-xs font-bold text-[#3F4C22] dark:text-[#8FA553]">
                          {g.term}
                        </p>
                        <p className="text-xs text-[#1E2019] dark:text-[#F2F2EC] mt-1 leading-relaxed">
                          {g.definition}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-2xl bg-[#E8EDD9] dark:bg-[#252A20] border border-[#4E5E2A]/20 p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#3F4C22] dark:text-[#8FA553] mb-1">
                  Actionable Application
                </h3>
                <p className="text-sm font-medium text-[#1E2019] dark:text-[#F2F2EC] leading-relaxed">
                  {activeStudyBlock.actionable}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Practice (FSRS Flashcards + Feynman Teach It Back) */}
        {studyTab === "practice" && (
          <div className="p-4 space-y-6">
            {/* Chapter Flashcards */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#4E5E2A] dark:text-[#8FA553]" />
                  <h3 className="text-sm font-bold text-[#1E2019] dark:text-[#F2F2EC]">
                    Chapter Flashcards
                  </h3>
                </div>
                <span className="text-xs font-semibold text-[#626656] dark:text-[#A5AA98] tabular-nums">
                  {lesson.flashcards.length > 0
                    ? `${Math.min(flashcardIndex + 1, lesson.flashcards.length)} / ${lesson.flashcards.length} · ${dueCountForLesson} due`
                    : "0 cards"}
                </span>
              </div>

              {currentFlashcard ? (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setFlashcardFlipped((f) => !f)}
                    className="w-full min-h-[140px] rounded-2xl bg-[#F7F6F0] dark:bg-[#141612] border border-[#E5E4DC] dark:border-[#2E3328] p-5 flex flex-col items-center justify-center text-center transition hover:border-[#4E5E2A]/45"
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#4E5E2A] dark:text-[#8FA553] mb-2">
                      {flashcardFlipped ? "Answer (tap to flip)" : "Prompt (tap to reveal)"}
                    </span>
                    <p className="text-[15px] sm:text-base font-semibold text-[#1E2019] dark:text-[#F2F2EC] leading-relaxed">
                      {flashcardFlipped ? currentFlashcard.back : currentFlashcard.front}
                    </p>
                    <span className="mt-3 text-[11px] text-[#626656] dark:text-[#A5AA98]">
                      Interval: {currentFlashcard.intervalDays}d · Next review:{" "}
                      {currentFlashcard.nextReviewDate}
                    </span>
                  </button>

                  <div className="grid grid-cols-4 gap-2">
                    {(
                      [
                        {
                          grade: "again" as FSRSGrade,
                          label: "Again",
                          cls: "bg-red-50 border-red-200 text-red-700 dark:bg-red-950/40 dark:border-red-800 dark:text-red-300",
                        },
                        {
                          grade: "hard" as FSRSGrade,
                          label: "Hard",
                          cls: "bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300",
                        },
                        {
                          grade: "good" as FSRSGrade,
                          label: "Good",
                          cls: "bg-[#E8EDD9] border-[#4E5E2A]/30 text-[#3F4C22] dark:bg-[#252A20] dark:border-[#8FA553]/40 dark:text-[#8FA553]",
                        },
                        {
                          grade: "easy" as FSRSGrade,
                          label: "Easy",
                          cls: "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300",
                        },
                      ]
                    ).map(({ grade, label, cls }) => (
                      <button
                        key={grade}
                        type="button"
                        onClick={() => {
                          onGradeFlashcard(lesson.id, currentFlashcard.id, grade);
                          setFlashcardFlipped(false);
                          setFlashcardIndex((i) =>
                            lesson.flashcards.length > 0 ? (i + 1) % lesson.flashcards.length : 0
                          );
                        }}
                        className={`min-h-[44px] rounded-xl border text-xs font-bold transition active:scale-95 ${cls}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[#626656] dark:text-[#A5AA98]">
                  No flashcards for this chapter yet.
                </p>
              )}
            </div>

            <hr className="border-[#E5E4DC] dark:border-[#2E3328]" />

            {/* Feynman Teach It Back */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Brain className="w-4 h-4 text-[#4E5E2A] dark:text-[#8FA553]" />
                <h3 className="text-sm font-bold text-[#1E2019] dark:text-[#F2F2EC]">
                  Feynman &ldquo;Teach It Back&rdquo;
                </h3>
              </div>

              <div className="rounded-2xl bg-[#EEF0E5]/70 dark:bg-[#252A20]/60 border border-[#E5E4DC] dark:border-[#2E3328] p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#4E5E2A] dark:text-[#8FA553] mb-1">
                  Prompt
                </p>
                <p className="text-sm text-[#1E2019] dark:text-[#F2F2EC] leading-relaxed">
                  {lesson.feynmanPrompt}
                </p>
              </div>

              <textarea
                value={feynmanText}
                onChange={(e) => setFeynmanText(e.target.value)}
                rows={3}
                placeholder="Explain this concept simply in your own words as if teaching a friend..."
                className="w-full rounded-2xl border border-[#E5E4DC] dark:border-[#2E3328] bg-[#F7F6F0] dark:bg-[#141612] px-3.5 py-3 text-sm text-[#1E2019] dark:text-[#F2F2EC] focus:outline-none focus:ring-2 focus:ring-[#4E5E2A]/35 resize-none"
              />

              {feynmanError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  {feynmanError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => startDictation("feynman")}
                  className={`min-h-[44px] px-4 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 ${
                    isDictatingFeynman
                      ? "bg-red-50 border-red-300 text-red-700"
                      : "bg-[#EEF0E5] border-[#E5E4DC] text-[#3F4C22] dark:bg-[#252A20] dark:border-[#2E3328] dark:text-[#8FA553]"
                  }`}
                >
                  {isDictatingFeynman ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  {isDictatingFeynman ? "Listening…" : "Speak it"}
                </button>
                <button
                  type="button"
                  disabled={feynmanBusy}
                  onClick={handleGradeFeynman}
                  className="min-h-[44px] px-5 rounded-full bg-[#4E5E2A] hover:bg-[#3F4C22] dark:bg-[#8FA553] text-white dark:text-[#141612] text-sm font-semibold disabled:opacity-50 inline-flex items-center gap-2 transition"
                >
                  <Sparkles className="w-4 h-4" />
                  {feynmanBusy ? "Grading…" : "Grade Explanation"}
                </button>
              </div>

              {latestFeynman && (
                <div className="rounded-2xl bg-[#F7F6F0] dark:bg-[#141612] border border-[#E5E4DC] dark:border-[#2E3328] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#626656] dark:text-[#A5AA98]">
                      Latest Evaluation
                    </span>
                    <span className="px-3 py-1 rounded-full bg-[#4E5E2A] dark:bg-[#8FA553] text-white dark:text-[#141612] text-sm font-bold tabular-nums">
                      {latestFeynman.score} / 100
                    </span>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-xl bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] p-3">
                      <p className="font-bold text-[#4E5E2A] dark:text-[#8FA553] mb-1">Accuracy</p>
                      <p className="text-[#1E2019] dark:text-[#F2F2EC] leading-relaxed">
                        {latestFeynman.accuracy}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] p-3">
                      <p className="font-bold text-[#4E5E2A] dark:text-[#8FA553] mb-1">Clarity</p>
                      <p className="text-[#1E2019] dark:text-[#F2F2EC] leading-relaxed">
                        {latestFeynman.clarity}
                      </p>
                    </div>
                  </div>
                  {latestFeynman.missingConcepts.length > 0 && (
                    <div>
                      <p className="text-xs font-bold text-[#1E2019] dark:text-[#F2F2EC] mb-1">
                        Missing concepts
                      </p>
                      <ul className="list-disc list-inside text-xs text-[#626656] dark:text-[#A5AA98] space-y-0.5">
                        {latestFeynman.missingConcepts.map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {latestFeynman.tips.length > 0 && (
                    <div>
                      <p className="text-xs font-bold text-[#1E2019] dark:text-[#F2F2EC] mb-1">
                        Coach tips
                      </p>
                      <ul className="list-disc list-inside text-xs text-[#626656] dark:text-[#A5AA98] space-y-0.5">
                        {latestFeynman.tips.map((t, i) => (
                          <li key={i}>{t}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Day-Binned Lessons Syllabus */}
      <section
        ref={syllabusRef}
        id="lessons-syllabus"
        className="bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] rounded-3xl p-4 sm:p-5 space-y-4 shadow-sm"
      >
        <div className="space-y-2">
          <h2 className="text-base sm:text-lg font-bold text-[#1E2019] dark:text-[#F2F2EC] leading-snug">
            {course.courseTitle}
          </h2>
          <div className="flex items-center justify-between text-xs font-semibold text-[#626656] dark:text-[#A5AA98] tabular-nums">
            <span>
              Lesson {lesson.order} of {courseProgress.total} · {courseProgress.completed} done
            </span>
            <span>{courseProgress.percent}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#EEF0E5] dark:bg-[#252A20] overflow-hidden">
            <div
              className="h-full bg-[#4E5E2A] dark:bg-[#8FA553] rounded-full transition-all duration-300"
              style={{ width: `${courseProgress.percent}%` }}
            />
          </div>
        </div>

        {/* Day Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {dayNumbers.map((day) => {
            const active = selectedDay === day;
            const hasCurrent = lesson.dayNumber === day;
            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`min-h-[40px] px-4 rounded-full text-xs sm:text-[13px] font-semibold whitespace-nowrap inline-flex items-center gap-1.5 shrink-0 transition ${
                  active
                    ? "bg-[#4E5E2A] dark:bg-[#8FA553] text-white dark:text-[#141612]"
                    : "bg-[#EEF0E5] dark:bg-[#252A20] text-[#626656] dark:text-[#A5AA98] hover:text-[#1E2019] dark:hover:text-[#F2F2EC]"
                }`}
              >
                Day {day}
                {hasCurrent && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      active ? "bg-white dark:bg-[#141612]" : "bg-[#4E5E2A] dark:bg-[#8FA553]"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Numbered Lesson Rows */}
        <div className="space-y-2">
          {dayLessons.map((item) => {
            const isActive = item.id === lesson.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectLesson(item.id)}
                className={`w-full min-h-[72px] p-2.5 rounded-2xl border flex items-center gap-3 text-left transition ${
                  isActive
                    ? "bg-[#E8EDD9] dark:bg-[#252A20] border-[#4E5E2A]/35 dark:border-[#8FA553]/40"
                    : "bg-[#F7F6F0]/65 dark:bg-[#141612]/50 border-transparent hover:border-[#E5E4DC] dark:hover:border-[#2E3328]"
                }`}
              >
                <span className="w-6 text-xs font-bold text-[#626656] dark:text-[#A5AA98] tabular-nums text-center shrink-0">
                  {item.order}
                </span>

                <div className="relative w-24 h-14 rounded-xl overflow-hidden bg-[#181A14] shrink-0">
                  <img
                    src={item.thumbnailUrl || course.thumbnailUrl}
                    alt=""
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-white text-[10px] font-semibold tabular-nums">
                    {item.durationLabel}
                  </span>
                </div>

                <div className="flex-1 min-w-0">
                  <p
                    className={`text-[13px] sm:text-sm leading-snug line-clamp-2 ${
                      isActive
                        ? "font-bold text-[#3F4C22] dark:text-[#E8EDD9]"
                        : "font-semibold text-[#1E2019] dark:text-[#F2F2EC]"
                    }`}
                  >
                    {item.title}
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    {typeof item.bestQuizScore === "number" && (
                      <span className="text-[11px] text-[#626656] dark:text-[#A5AA98]">
                        Quiz {item.bestQuizScore}%
                      </span>
                    )}
                    {item.weakModuleFlag && (
                      <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                        Focus
                      </span>
                    )}
                    {item.optionalReview && (
                      <span className="text-[10px] font-semibold text-[#4E5E2A] dark:text-[#8FA553]">
                        Optional
                      </span>
                    )}
                  </div>
                </div>

                <span className="shrink-0 pr-1">
                  {item.completed ? (
                    <CheckCircle2 className="w-5 h-5 text-[#4E5E2A] dark:text-[#8FA553]" />
                  ) : isActive ? (
                    <span className="w-7 h-7 rounded-full bg-[#4E5E2A] dark:bg-[#8FA553] text-white dark:text-[#141612] flex items-center justify-center">
                      <Play className="w-3.5 h-3.5 ml-0.5" fill="currentColor" />
                    </span>
                  ) : (
                    <span className="w-5 h-5 rounded-full border-2 border-[#D5D6CC] dark:border-[#34392E] block" />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
